package com.masterdocs.masterdocs.pdfsplit;

import com.masterdocs.masterdocs.common.PdfFiles;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@Service
public class PdfSplitService {

    /**
     * Split a PDF into one document per range, returned as a ZIP.
     *
     * Ranges are parsed and bounds-checked by {@link PdfFiles#parseRanges}; the
     * previous inline parser only compared against the upper bound, so a lower
     * bound of 0 reached {@code getPage(-1)} and crashed the request.
     */
    public byte[] splitByRanges(MultipartFile file, String rangeExpression) throws IOException {
        PdfFiles.requirePdf(file, "file");
        PDDocument document = PdfFiles.load(file);
        try {
            List<int[]> ranges = PdfFiles.parseRanges(rangeExpression, document.getNumberOfPages());
            PdfFiles.requireOutputBudget(ranges.size());

            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            try (ZipOutputStream zos = new ZipOutputStream(baos)) {
                for (int i = 0; i < ranges.size(); i++) {
                    int[] range = ranges.get(i);
                    byte[] part = extract(document, range[0], range[1]);
                    String name = String.format("split_%d_pages_%d-%d.pdf", i + 1, range[0], range[1]);
                    writeEntry(zos, name, part);
                }
            }
            return baos.toByteArray();
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }

    /** Split into one PDF per page, returned as a ZIP. */
    public byte[] splitEveryPage(MultipartFile file) throws IOException {
        PdfFiles.requirePdf(file, "file");
        PDDocument document = PdfFiles.load(file);
        try {
            int totalPages = document.getNumberOfPages();
            PdfFiles.requireOutputBudget(totalPages);

            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            try (ZipOutputStream zos = new ZipOutputStream(baos)) {
                for (int page = 1; page <= totalPages; page++) {
                    writeEntry(zos, String.format("page_%d.pdf", page),
                            extract(document, page, page));
                }
            }
            return baos.toByteArray();
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }

    /** Extract the listed pages, in the order given, into a single PDF. */
    public byte[] extractPages(MultipartFile file, String pageExpression) throws IOException {
        PdfFiles.requirePdf(file, "file");
        PDDocument document = PdfFiles.load(file);
        try {
            List<Integer> pages = PdfFiles.parsePageList(pageExpression,
                    document.getNumberOfPages());

            try (PDDocument extracted = new PDDocument();
                 ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
                for (Integer page : pages) {
                    extracted.importPage(document.getPage(page - 1));
                }
                extracted.save(baos);
                return baos.toByteArray();
            }
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }

    public int getPageCount(MultipartFile file) throws IOException {
        PdfFiles.requirePdf(file, "file");
        PDDocument document = PdfFiles.load(file);
        try {
            return document.getNumberOfPages();
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }

    /**
     * Copies pages into a fresh document with {@code importPage}, which performs
     * a deep clone of the page and its resources. {@code addPage} only stored a
     * reference into the source document's object graph, which produces bloated
     * output and can break annotations that point at pages left behind.
     */
    private byte[] extract(PDDocument source, int startPage, int endPage) throws IOException {
        try (PDDocument part = new PDDocument();
             ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            for (int page = startPage; page <= endPage; page++) {
                part.importPage(source.getPage(page - 1));
            }
            part.save(baos);
            return baos.toByteArray();
        }
    }

    private void writeEntry(ZipOutputStream zos, String name, byte[] body) throws IOException {
        zos.putNextEntry(new ZipEntry(PdfFiles.sanitizeFilename(name)));
        zos.write(body);
        zos.closeEntry();
    }
}
