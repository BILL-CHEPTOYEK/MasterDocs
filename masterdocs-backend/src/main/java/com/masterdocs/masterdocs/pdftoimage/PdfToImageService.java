package com.masterdocs.masterdocs.pdftoimage;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.common.PdfFiles;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@Service
public class PdfToImageService {

    /**
     * Render each page to an image and return them as a ZIP.
     *
     * @param format png or jpg — whitelisted, because it reaches both ImageIO
     *               and the generated ZIP entry names
     * @param dpi    clamped to 72..300
     */
    public byte[] convertToImages(MultipartFile file, String format, int dpi) throws IOException {
        PdfFiles.requirePdf(file, "file");
        String safeFormat = PdfFiles.requireImageFormat(format);
        int safeDpi = Math.min(300, Math.max(72, dpi));

        PDDocument document = PdfFiles.load(file);
        try {
            int totalPages = document.getNumberOfPages();
            PdfFiles.requireOutputBudget(totalPages);

            PDFRenderer renderer = new PDFRenderer(document);
            ByteArrayOutputStream baos = new ByteArrayOutputStream();

            try (ZipOutputStream zos = new ZipOutputStream(baos)) {
                for (int i = 0; i < totalPages; i++) {
                    BufferedImage image = renderer.renderImageWithDPI(i, safeDpi, ImageType.RGB);

                    ByteArrayOutputStream imageBytes = new ByteArrayOutputStream();
                    // The return value matters: ImageIO reports an unavailable
                    // writer by returning false, which previously produced a ZIP
                    // full of empty entries served as 200 OK.
                    if (!ImageIO.write(image, safeFormat, imageBytes)) {
                        throw ApiException.unprocessable("ENCODER_UNAVAILABLE",
                                "No encoder is available for format '" + safeFormat + "'.");
                    }

                    zos.putNextEntry(new ZipEntry(String.format("page_%d.%s", i + 1, safeFormat)));
                    zos.write(imageBytes.toByteArray());
                    zos.closeEntry();
                }
            }
            return baos.toByteArray();
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }
}
