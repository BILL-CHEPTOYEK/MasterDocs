package com.masterdocs.masterdocs.pdfstamp;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.common.PdfFiles;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.graphics.state.PDExtendedGraphicsState;
import org.apache.pdfbox.util.Matrix;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Locale;

/**
 * Draws text onto existing pages: watermarks and page numbers.
 *
 * Both append to the page's content stream rather than rebuilding the page, so
 * the underlying text and vectors stay intact.
 */
@Service
public class PdfStampService {

    private static final int MAX_TEXT_LENGTH = 120;

    public enum Position {
        TOP_LEFT, TOP_CENTER, TOP_RIGHT, BOTTOM_LEFT, BOTTOM_CENTER, BOTTOM_RIGHT
    }

    /**
     * Stamp diagonal (or arbitrarily rotated) text across every page.
     *
     * @param opacity  0.05..1.0
     * @param fontSize points; clamped to 8..200
     * @param rotation degrees, counter-clockwise
     */
    public byte[] watermark(MultipartFile file, String text, float opacity, float fontSize,
                            float rotation) throws IOException {
        PdfFiles.requirePdf(file, "file");
        String safeText = requireStampableText(text);
        float safeOpacity = clamp(opacity, 0.05f, 1.0f, 0.3f);
        float safeFontSize = clamp(fontSize, 8f, 200f, 48f);

        PDDocument document = PdfFiles.load(file);
        try {
            PDFont font = PDType1Font.HELVETICA_BOLD;
            float textWidth = font.getStringWidth(safeText) / 1000f * safeFontSize;

            PDExtendedGraphicsState transparency = new PDExtendedGraphicsState();
            transparency.setNonStrokingAlphaConstant(safeOpacity);

            for (PDPage page : document.getPages()) {
                PDRectangle box = visibleBox(page);
                try (PDPageContentStream content = new PDPageContentStream(document, page,
                        PDPageContentStream.AppendMode.APPEND, true, true)) {

                    content.setGraphicsStateParameters(transparency);
                    content.setNonStrokingColor(new Color(130, 130, 130));
                    content.beginText();
                    content.setFont(font, safeFontSize);
                    // Rotate about the page centre, then back the text up by half
                    // its own width so the centre of the string lands there too.
                    double radians = Math.toRadians(rotation);
                    Matrix matrix = Matrix.getRotateInstance(radians,
                            box.getLowerLeftX() + box.getWidth() / 2f,
                            box.getLowerLeftY() + box.getHeight() / 2f);
                    matrix.concatenate(Matrix.getTranslateInstance(-textWidth / 2f,
                            -safeFontSize / 3f));
                    content.setTextMatrix(matrix);
                    content.showText(safeText);
                    content.endText();
                }
            }
            return save(document);
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }

    /**
     * Add page numbers.
     *
     * @param template supports {n} for the page number and {total} for the count
     * @param startAt  the number printed on the first page
     */
    public byte[] addPageNumbers(MultipartFile file, String template, String position,
                                 int startAt, float fontSize) throws IOException {
        PdfFiles.requirePdf(file, "file");
        String safeTemplate = (template == null || template.isBlank()) ? "{n}" : template.trim();
        if (safeTemplate.length() > MAX_TEXT_LENGTH) {
            throw ApiException.badRequest("TEXT_TOO_LONG",
                    "Keep the page number format under " + MAX_TEXT_LENGTH + " characters.");
        }
        Position where = parsePosition(position);
        float safeFontSize = clamp(fontSize, 6f, 72f, 11f);
        int firstNumber = startAt < 0 ? 1 : startAt;

        PDDocument document = PdfFiles.load(file);
        try {
            PDFont font = PDType1Font.HELVETICA;
            int totalPages = document.getNumberOfPages();
            float margin = 36f;

            for (int i = 0; i < totalPages; i++) {
                PDPage page = document.getPage(i);
                String label = sanitize(safeTemplate
                        .replace("{n}", String.valueOf(firstNumber + i))
                        .replace("{total}", String.valueOf(totalPages)));
                if (label.isEmpty()) {
                    continue;
                }

                PDRectangle box = visibleBox(page);
                float textWidth = font.getStringWidth(label) / 1000f * safeFontSize;
                float x = switch (where) {
                    case TOP_LEFT, BOTTOM_LEFT -> box.getLowerLeftX() + margin;
                    case TOP_CENTER, BOTTOM_CENTER ->
                            box.getLowerLeftX() + (box.getWidth() - textWidth) / 2f;
                    case TOP_RIGHT, BOTTOM_RIGHT ->
                            box.getUpperRightX() - margin - textWidth;
                };
                float y = switch (where) {
                    case TOP_LEFT, TOP_CENTER, TOP_RIGHT ->
                            box.getUpperRightY() - margin;
                    case BOTTOM_LEFT, BOTTOM_CENTER, BOTTOM_RIGHT ->
                            box.getLowerLeftY() + margin - safeFontSize;
                };

                try (PDPageContentStream content = new PDPageContentStream(document, page,
                        PDPageContentStream.AppendMode.APPEND, true, true)) {
                    content.beginText();
                    content.setFont(font, safeFontSize);
                    content.setNonStrokingColor(Color.DARK_GRAY);
                    content.newLineAtOffset(x, y);
                    content.showText(label);
                    content.endText();
                }
            }
            return save(document);
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }

    /** The crop box is what a reader displays; the media box can be larger. */
    private PDRectangle visibleBox(PDPage page) {
        PDRectangle crop = page.getCropBox();
        return crop != null ? crop : page.getMediaBox();
    }

    private String requireStampableText(String text) {
        if (text == null || text.isBlank()) {
            throw ApiException.badRequest("TEXT_REQUIRED", "Enter the watermark text.");
        }
        if (text.length() > MAX_TEXT_LENGTH) {
            throw ApiException.badRequest("TEXT_TOO_LONG",
                    "Keep the watermark under " + MAX_TEXT_LENGTH + " characters.");
        }
        String sanitized = sanitize(text);
        if (sanitized.isBlank()) {
            throw ApiException.badRequest("TEXT_NOT_SUPPORTED",
                    "That text uses characters the built-in fonts cannot draw.");
        }
        return sanitized;
    }

    /**
     * The standard-14 fonts use WinAnsi encoding, and {@code showText} throws on
     * anything outside it. Dropping those characters is better than failing the
     * whole request over one emoji.
     */
    private String sanitize(String text) {
        StringBuilder out = new StringBuilder(text.length());
        for (char c : text.toCharArray()) {
            if (c == '\n' || c == '\r' || c == '\t') {
                out.append(' ');
            } else if (c >= 32 && c <= 126) {
                out.append(c);
            } else if (c >= 160 && c <= 255) {
                out.append(c);
            }
        }
        return out.toString().trim();
    }

    private float clamp(float value, float min, float max, float fallback) {
        if (Float.isNaN(value)) {
            return fallback;
        }
        return Math.min(max, Math.max(min, value));
    }

    private Position parsePosition(String position) {
        if (position == null || position.isBlank()) {
            return Position.BOTTOM_CENTER;
        }
        try {
            return Position.valueOf(position.trim().toUpperCase(Locale.ROOT).replace('-', '_'));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("UNSUPPORTED_POSITION",
                    "Unknown position '" + position + "'. Use e.g. bottom-center or top-right.");
        }
    }

    private byte[] save(PDDocument document) throws IOException {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            document.save(baos);
            return baos.toByteArray();
        }
    }
}
