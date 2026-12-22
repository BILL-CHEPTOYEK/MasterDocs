package com.masterdocs.masterdocs.common;

import org.apache.pdfbox.io.MemoryUsageSetting;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.encryption.InvalidPasswordException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Shared upload validation, document loading and page-expression parsing.
 *
 * Every endpoint funnels through here so the rules are identical everywhere:
 * previously each tool re-implemented (or skipped) its own checks, which is how
 * {@code ranges=0-5} reached {@code getPage(-1)} and how a JPEG posted to the
 * compress endpoint came back as an opaque 500.
 */
public final class PdfFiles {

    /**
     * Pages PDFBox will hold open for one request. A valid 20 MB PDF can declare
     * tens of thousands of pages; rendering or splitting those exhausts the heap
     * and takes the whole process down, not just the offending request.
     */
    public static final int MAX_PAGES = 2_000;

    /** Upper bound on files written into a generated ZIP. */
    public static final int MAX_OUTPUT_FILES = 500;

    /** Beyond this, PDFBox spills its object store to temp files instead of heap. */
    private static final long MAX_HEAP_PER_DOC = 32L * 1024 * 1024;

    /** PDFBox itself scans a prefix for the header, so tolerate leading junk. */
    private static final int HEADER_SCAN_BYTES = 1024;

    private static final Set<String> IMAGE_FORMATS = Set.of("png", "jpg", "jpeg");

    private PdfFiles() {
    }

    // ---------------------------------------------------------------- uploads

    public static void requirePresent(MultipartFile file, String field) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("FILE_REQUIRED",
                    "No file was uploaded for '" + field + "'.");
        }
    }

    /**
     * Rejects non-PDF uploads up front. Filename extension alone is not enough
     * (and {@code getOriginalFilename()} may be null, which used to NPE in the
     * merge service), so the header bytes decide.
     */
    public static void requirePdf(MultipartFile file, String field) {
        requirePresent(file, field);
        if (!looksLikePdf(file)) {
            throw ApiException.badRequest("NOT_A_PDF",
                    describe(file) + " is not a PDF file.");
        }
    }

    public static void requireImage(MultipartFile file, String field) {
        requirePresent(file, field);
        String contentType = file.getContentType();
        if (contentType == null || !contentType.toLowerCase(Locale.ROOT).startsWith("image/")) {
            throw ApiException.badRequest("NOT_AN_IMAGE",
                    describe(file) + " is not an image file.");
        }
    }

    /** Never null, never blank — safe for error messages and ZIP entry names. */
    public static String describe(MultipartFile file) {
        String name = file == null ? null : file.getOriginalFilename();
        if (name == null || name.isBlank()) {
            return "The uploaded file";
        }
        return "'" + sanitizeFilename(name) + "'";
    }

    /**
     * Strips directories and traversal segments. Caller-supplied names end up in
     * ZIP entries, where {@code ../} would let a crafted upload write outside the
     * extraction directory.
     */
    public static String sanitizeFilename(String name) {
        if (name == null || name.isBlank()) {
            return "file";
        }
        String base = name.replace('\\', '/');
        int slash = base.lastIndexOf('/');
        if (slash >= 0) {
            base = base.substring(slash + 1);
        }
        base = base.replaceAll("[^A-Za-z0-9._-]", "_");
        while (base.startsWith(".")) {
            base = base.substring(1);
        }
        return base.isBlank() ? "file" : base;
    }

    private static boolean looksLikePdf(MultipartFile file) {
        try (InputStream in = file.getInputStream()) {
            byte[] prefix = in.readNBytes(HEADER_SCAN_BYTES);
            return new String(prefix, StandardCharsets.ISO_8859_1).contains("%PDF-");
        } catch (IOException e) {
            throw ApiException.badRequest("UNREADABLE_UPLOAD",
                    describe(file) + " could not be read.");
        }
    }

    /** Whitelists the raster format; it reaches both ImageIO and a ZIP entry name. */
    public static String requireImageFormat(String format) {
        String normalized = format == null ? "png" : format.trim().toLowerCase(Locale.ROOT);
        if (!IMAGE_FORMATS.contains(normalized)) {
            throw ApiException.badRequest("UNSUPPORTED_FORMAT",
                    "Unsupported image format '" + format + "'. Use png or jpg.");
        }
        return normalized.equals("jpeg") ? "jpg" : normalized;
    }

    // --------------------------------------------------------------- loading

    public static PDDocument load(MultipartFile file) {
        return load(file, "");
    }

    /**
     * Loads with a spill-to-disk memory policy and converts PDFBox's parse
     * failures into client errors — a broken upload is a 4xx, not a 500.
     */
    public static PDDocument load(MultipartFile file, String password) {
        PDDocument document;
        try (InputStream in = file.getInputStream()) {
            document = PDDocument.load(in, password == null ? "" : password,
                    MemoryUsageSetting.setupMixed(MAX_HEAP_PER_DOC));
        } catch (InvalidPasswordException e) {
            throw new ApiException(org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY,
                    "PASSWORD_REQUIRED",
                    describe(file) + " is password protected. Supply the correct password.");
        } catch (IOException e) {
            throw ApiException.unprocessable("CORRUPT_PDF",
                    describe(file) + " could not be opened. It may be corrupt.");
        }

        try {
            requirePageBudget(document.getNumberOfPages());
        } catch (RuntimeException e) {
            closeQuietly(document);
            throw e;
        }
        return document;
    }

    public static void closeQuietly(PDDocument document) {
        if (document == null) {
            return;
        }
        try {
            document.close();
        } catch (IOException ignored) {
            // Nothing useful to do while unwinding from another failure.
        }
    }

    public static void requirePageBudget(int pageCount) {
        if (pageCount > MAX_PAGES) {
            throw ApiException.payloadTooLarge("TOO_MANY_PAGES",
                    "This document has " + pageCount + " pages; the limit is " + MAX_PAGES + ".");
        }
    }

    public static void requireOutputBudget(int fileCount) {
        if (fileCount > MAX_OUTPUT_FILES) {
            throw ApiException.payloadTooLarge("TOO_MANY_OUTPUT_FILES",
                    "That would produce " + fileCount + " files; the limit is "
                            + MAX_OUTPUT_FILES + " per request.");
        }
    }

    // --------------------------------------------------------------- parsing

    /**
     * Parses {@code "1-3, 5, 7-9"} into inclusive 1-based ranges, validated
     * against the document. Rejects page 0, reversed ranges and out-of-bounds
     * ends rather than letting them reach PDFBox.
     */
    public static List<int[]> parseRanges(String expression, int totalPages) {
        if (expression == null || expression.isBlank()) {
            throw ApiException.badRequest("RANGES_REQUIRED",
                    "Provide at least one page range, for example 1-3, 5, 7-9.");
        }

        List<int[]> ranges = new ArrayList<>();
        for (String token : expression.split(",")) {
            String range = token.trim();
            if (range.isEmpty()) {
                continue;
            }

            int start;
            int end;
            int dash = range.indexOf('-');
            if (dash > 0) {
                start = parsePageNumber(range.substring(0, dash), range);
                end = parsePageNumber(range.substring(dash + 1), range);
            } else {
                start = parsePageNumber(range, range);
                end = start;
            }

            if (end < start) {
                throw ApiException.badRequest("INVALID_PAGE_RANGE",
                        "Range '" + range + "' ends before it starts.");
            }
            requireWithinDocument(start, totalPages, range);
            requireWithinDocument(end, totalPages, range);
            ranges.add(new int[]{start, end});
        }

        if (ranges.isEmpty()) {
            throw ApiException.badRequest("RANGES_REQUIRED",
                    "Provide at least one page range, for example 1-3, 5, 7-9.");
        }
        return ranges;
    }

    /** Parses {@code "1,3,5"} into 1-based page numbers, preserving caller order. */
    public static List<Integer> parsePageList(String expression, int totalPages) {
        if (expression == null || expression.isBlank()) {
            throw ApiException.badRequest("PAGES_REQUIRED",
                    "Provide at least one page number, for example 1, 3, 5.");
        }

        List<Integer> pages = new ArrayList<>();
        for (String token : expression.split(",")) {
            String value = token.trim();
            if (value.isEmpty()) {
                continue;
            }
            int page = parsePageNumber(value, value);
            requireWithinDocument(page, totalPages, value);
            pages.add(page);
        }

        if (pages.isEmpty()) {
            throw ApiException.badRequest("PAGES_REQUIRED",
                    "Provide at least one page number, for example 1, 3, 5.");
        }
        return pages;
    }

    /** Like {@link #parsePageList} but collapses duplicates, keeping first order. */
    public static List<Integer> parseDistinctPageList(String expression, int totalPages) {
        return new ArrayList<>(new LinkedHashSet<>(parsePageList(expression, totalPages)));
    }

    private static int parsePageNumber(String value, String token) {
        int page;
        try {
            page = Integer.parseInt(value.trim());
        } catch (NumberFormatException e) {
            throw ApiException.badRequest("INVALID_PAGE_RANGE",
                    "'" + token + "' is not a valid page reference.");
        }
        if (page < 1) {
            throw ApiException.badRequest("INVALID_PAGE_RANGE",
                    "Pages are numbered from 1, so '" + token + "' is not valid.");
        }
        return page;
    }

    private static void requireWithinDocument(int page, int totalPages, String token) {
        if (page > totalPages) {
            throw ApiException.badRequest("PAGE_OUT_OF_RANGE",
                    "'" + token + "' refers to page " + page
                            + " but the document has only " + totalPages + ".");
        }
    }
}
