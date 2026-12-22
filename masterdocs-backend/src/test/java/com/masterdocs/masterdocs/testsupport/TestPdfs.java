package com.masterdocs.masterdocs.testsupport;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.springframework.mock.web.MockMultipartFile;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Random;

/** Fixture builders so tests exercise real PDFs rather than mocks. */
public final class TestPdfs {

    private TestPdfs() {
    }

    /** A text-only PDF with one line per page reading "Page N - {label}". */
    public static byte[] textPdf(int pageCount, String label) throws IOException {
        try (PDDocument document = new PDDocument();
             ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            for (int i = 1; i <= pageCount; i++) {
                PDPage page = new PDPage(PDRectangle.A4);
                document.addPage(page);
                try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                    content.beginText();
                    content.setFont(PDType1Font.HELVETICA, 14);
                    content.newLineAtOffset(72, 720);
                    content.showText("Page " + i + " - " + label);
                    content.endText();
                }
            }
            document.save(baos);
            return baos.toByteArray();
        }
    }

    /**
     * A PDF carrying one large photographic image per page.
     *
     * The image has to behave like a photo or the test asserts the wrong thing:
     * a flat colour costs nothing under Flate, while uniform random noise is
     * JPEG's worst case and legitimately re-encodes larger. Smooth content with
     * low-amplitude grain is what real photos look like to both codecs — Flate
     * cannot predict the grain, and JPEG quantises it away.
     */
    public static byte[] imageHeavyPdf(int pageCount) throws IOException {
        BufferedImage photo = photoLikeImage(1600, 1200);
        try (PDDocument document = new PDDocument();
             ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            for (int i = 0; i < pageCount; i++) {
                PDPage page = new PDPage(PDRectangle.A4);
                document.addPage(page);
                PDImageXObject image = LosslessFactory.createFromImage(document, photo);
                try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                    content.drawImage(image, 0, 0,
                            PDRectangle.A4.getWidth(), PDRectangle.A4.getHeight());
                }
            }
            document.save(baos);
            return baos.toByteArray();
        }
    }

    private static BufferedImage photoLikeImage(int width, int height) {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Random random = new Random(42);
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                double base = 128 + 100 * Math.sin(x / 90.0) * Math.cos(y / 70.0);
                int r = channel(base, random);
                int g = channel(base * 0.75 + 40, random);
                int b = channel(255 - base, random);
                image.setRGB(x, y, (r << 16) | (g << 8) | b);
            }
        }
        return image;
    }

    private static int channel(double value, Random random) {
        int withGrain = (int) Math.round(value) + random.nextInt(17) - 8;
        return Math.min(255, Math.max(0, withGrain));
    }

    public static BufferedImage smallImage(int width, int height) {
        return photoLikeImage(width, height);
    }

    public static byte[] pngBytes(int width, int height) throws IOException {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        javax.imageio.ImageIO.write(photoLikeImage(width, height), "png", baos);
        return baos.toByteArray();
    }

    public static MockMultipartFile pdfUpload(String name, byte[] body) {
        return new MockMultipartFile("file", name, "application/pdf", body);
    }

    public static MockMultipartFile pdfUpload(String field, String name, byte[] body) {
        return new MockMultipartFile(field, name, "application/pdf", body);
    }

    public static MockMultipartFile imageUpload(String field, String name, byte[] body) {
        return new MockMultipartFile(field, name, "image/png", body);
    }
}
