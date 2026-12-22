package com.masterdocs.masterdocs.imagetopdf;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.common.PdfFiles;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;
import java.util.Locale;

@Service
public class ImageToPdfService {

    public enum PageSize {
        /** One page per image, sized exactly to that image. */
        FIT,
        A4,
        LETTER
    }

    /**
     * @param pageSize  FIT (default), A4 or LETTER
     * @param landscape swap width/height for the fixed sizes
     * @param margin    points of white space around the image on fixed sizes
     */
    public byte[] convertToPdf(List<MultipartFile> files, String pageSize, boolean landscape,
                               float margin) throws IOException {
        if (files == null || files.isEmpty()) {
            throw ApiException.badRequest("FILES_REQUIRED", "No image files were provided.");
        }
        PdfFiles.requireOutputBudget(files.size());
        PageSize size = parsePageSize(pageSize);
        float safeMargin = Math.max(0f, Math.min(144f, margin));

        for (MultipartFile file : files) {
            PdfFiles.requireImage(file, "files");
        }

        try (PDDocument document = new PDDocument();
             ByteArrayOutputStream baos = new ByteArrayOutputStream()) {

            for (MultipartFile file : files) {
                PDImageXObject image = createImage(document, file);
                PDRectangle box = pageBox(size, landscape, image);
                PDPage page = new PDPage(box);
                document.addPage(page);

                float availableWidth = box.getWidth() - 2 * safeMargin;
                float availableHeight = box.getHeight() - 2 * safeMargin;
                if (size == PageSize.FIT) {
                    availableWidth = box.getWidth();
                    availableHeight = box.getHeight();
                }

                float scale = Math.min(availableWidth / image.getWidth(),
                        availableHeight / image.getHeight());
                if (scale > 1f && size == PageSize.FIT) {
                    scale = 1f;
                }

                float drawWidth = image.getWidth() * scale;
                float drawHeight = image.getHeight() * scale;
                float x = (box.getWidth() - drawWidth) / 2f;
                float y = (box.getHeight() - drawHeight) / 2f;

                try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                    content.drawImage(image, x, y, drawWidth, drawHeight);
                }
            }

            document.save(baos);
            return baos.toByteArray();
        }
    }

    private PDImageXObject createImage(PDDocument document, MultipartFile file) throws IOException {
        try {
            // createFromByteArray handles JPEG/PNG natively and falls back to
            // ImageIO for the rest, so WEBP/TIFF/BMP work wherever the JRE has a
            // reader rather than being rejected up front.
            return PDImageXObject.createFromByteArray(document, file.getBytes(),
                    PdfFiles.sanitizeFilename(file.getOriginalFilename()));
        } catch (IOException | IllegalArgumentException e) {
            throw ApiException.unprocessable("UNSUPPORTED_IMAGE",
                    PdfFiles.describe(file) + " could not be read as an image.");
        }
    }

    private PDRectangle pageBox(PageSize size, boolean landscape, PDImageXObject image) {
        PDRectangle base = switch (size) {
            case FIT -> new PDRectangle(image.getWidth(), image.getHeight());
            case A4 -> PDRectangle.A4;
            case LETTER -> PDRectangle.LETTER;
        };
        if (size == PageSize.FIT || !landscape) {
            return base;
        }
        return new PDRectangle(base.getHeight(), base.getWidth());
    }

    private PageSize parsePageSize(String pageSize) {
        if (pageSize == null || pageSize.isBlank()) {
            return PageSize.FIT;
        }
        return switch (pageSize.trim().toLowerCase(Locale.ROOT)) {
            case "fit", "auto", "original" -> PageSize.FIT;
            case "a4" -> PageSize.A4;
            case "letter" -> PageSize.LETTER;
            default -> throw ApiException.badRequest("UNSUPPORTED_PAGE_SIZE",
                    "Unknown page size '" + pageSize + "'. Use fit, a4 or letter.");
        };
    }
}
