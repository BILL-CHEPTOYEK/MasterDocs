package com.masterdocs.masterdocs.pdforganize;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.common.PdfFiles;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Page-level editing: rotate, delete and reorder.
 *
 * All three operate on the live document and re-save it, so text, links,
 * bookmarks and form fields survive — nothing is rasterised.
 */
@Service
public class PdfOrganizeService {

    /**
     * Rotate pages by a multiple of 90 degrees, relative to their current angle.
     *
     * @param pageExpression pages to rotate, or blank/"all" for every page
     */
    public byte[] rotate(MultipartFile file, String pageExpression, int degrees)
            throws IOException {
        PdfFiles.requirePdf(file, "file");
        int normalized = normalizeDegrees(degrees);

        PDDocument document = PdfFiles.load(file);
        try {
            List<Integer> pages = resolvePages(pageExpression, document.getNumberOfPages());
            for (Integer pageNumber : pages) {
                PDPage page = document.getPage(pageNumber - 1);
                // Relative to the existing rotation, so rotating a page that was
                // already sideways does what the user sees, not what the file says.
                page.setRotation((page.getRotation() + normalized) % 360);
            }
            return save(document);
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }

    /** Remove the listed pages. Refuses to empty the document. */
    public byte[] deletePages(MultipartFile file, String pageExpression) throws IOException {
        PdfFiles.requirePdf(file, "file");

        PDDocument document = PdfFiles.load(file);
        try {
            int totalPages = document.getNumberOfPages();
            Set<Integer> doomed = new HashSet<>(
                    PdfFiles.parseDistinctPageList(pageExpression, totalPages));

            if (doomed.size() >= totalPages) {
                throw ApiException.badRequest("WOULD_DELETE_EVERY_PAGE",
                        "That would delete every page. A PDF must keep at least one.");
            }

            // Descending, so each removal cannot shift the index of the next.
            List<Integer> ordered = new ArrayList<>(doomed);
            ordered.sort((a, b) -> Integer.compare(b, a));
            for (Integer pageNumber : ordered) {
                document.removePage(pageNumber - 1);
            }
            return save(document);
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }

    /**
     * Rebuild the document in the given page order.
     *
     * @param orderExpression every page exactly once, e.g. "3,1,2"
     */
    public byte[] reorderPages(MultipartFile file, String orderExpression) throws IOException {
        PdfFiles.requirePdf(file, "file");

        PDDocument document = PdfFiles.load(file);
        try {
            int totalPages = document.getNumberOfPages();
            List<Integer> order = PdfFiles.parsePageList(orderExpression, totalPages);

            Set<Integer> distinct = new HashSet<>(order);
            if (distinct.size() != order.size()) {
                throw ApiException.badRequest("DUPLICATE_PAGE_IN_ORDER",
                        "The new order lists the same page more than once.");
            }
            if (order.size() != totalPages) {
                throw ApiException.badRequest("INCOMPLETE_PAGE_ORDER",
                        "The new order must list all " + totalPages + " pages; got "
                                + order.size() + ".");
            }

            try (PDDocument reordered = new PDDocument();
                 ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
                for (Integer pageNumber : order) {
                    reordered.importPage(document.getPage(pageNumber - 1));
                }
                reordered.save(baos);
                return baos.toByteArray();
            }
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }

    private List<Integer> resolvePages(String expression, int totalPages) {
        if (expression == null || expression.isBlank() || "all".equalsIgnoreCase(expression.trim())) {
            List<Integer> all = new ArrayList<>(totalPages);
            for (int page = 1; page <= totalPages; page++) {
                all.add(page);
            }
            return all;
        }
        return PdfFiles.parseDistinctPageList(expression, totalPages);
    }

    private int normalizeDegrees(int degrees) {
        if (degrees % 90 != 0) {
            throw ApiException.badRequest("INVALID_ROTATION",
                    "Rotation must be a multiple of 90 degrees; got " + degrees + ".");
        }
        int normalized = degrees % 360;
        return normalized < 0 ? normalized + 360 : normalized;
    }

    private byte[] save(PDDocument document) throws IOException {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            document.save(baos);
            return baos.toByteArray();
        }
    }
}
