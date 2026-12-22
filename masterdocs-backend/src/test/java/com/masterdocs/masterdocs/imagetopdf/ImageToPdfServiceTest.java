package com.masterdocs.masterdocs.imagetopdf;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.testsupport.TestPdfs;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ImageToPdfServiceTest {

    private ImageToPdfService service;

    @BeforeEach
    void setUp() {
        service = new ImageToPdfService();
    }

    @Test
    void createsOnePagePerImage() throws IOException {
        byte[] pdf = service.convertToPdf(List.of(png("a.png"), png("b.png")), "fit", false, 0f);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(pdf))) {
            assertEquals(2, document.getNumberOfPages());
        }
    }

    @Test
    void fitSizesThePageToTheImage() throws IOException {
        byte[] pdf = service.convertToPdf(List.of(png("a.png")), "fit", false, 0f);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(pdf))) {
            PDRectangle box = document.getPage(0).getMediaBox();
            assertEquals(400f, box.getWidth(), 1f);
            assertEquals(300f, box.getHeight(), 1f);
        }
    }

    @Test
    void a4ProducesA4Pages() throws IOException {
        byte[] pdf = service.convertToPdf(List.of(png("a.png")), "a4", false, 18f);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(pdf))) {
            PDRectangle box = document.getPage(0).getMediaBox();
            assertEquals(PDRectangle.A4.getWidth(), box.getWidth(), 1f);
            assertEquals(PDRectangle.A4.getHeight(), box.getHeight(), 1f);
        }
    }

    @Test
    void landscapeSwapsFixedPageDimensions() throws IOException {
        byte[] pdf = service.convertToPdf(List.of(png("a.png")), "a4", true, 0f);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(pdf))) {
            PDRectangle box = document.getPage(0).getMediaBox();
            assertTrue(box.getWidth() > box.getHeight(), "landscape should be wider than tall");
        }
    }

    @Test
    void rejectsEmptyList() {
        assertEquals("FILES_REQUIRED",
                assertThrows(ApiException.class,
                        () -> service.convertToPdf(List.of(), "fit", false, 0f)).getCode());
    }

    @Test
    void rejectsNonImageUpload() {
        MockMultipartFile notAnImage = new MockMultipartFile("files", "a.pdf", "application/pdf",
                new byte[]{1, 2, 3});

        assertEquals("NOT_AN_IMAGE",
                assertThrows(ApiException.class,
                        () -> service.convertToPdf(List.of(notAnImage), "fit", false, 0f))
                        .getCode());
    }

    @Test
    void rejectsUnknownPageSize() {
        assertEquals("UNSUPPORTED_PAGE_SIZE",
                assertThrows(ApiException.class,
                        () -> service.convertToPdf(List.of(png("a.png")), "a3", false, 0f))
                        .getCode());
    }

    @Test
    void rejectsCorruptImageAsClientError() {
        MockMultipartFile broken = new MockMultipartFile("files", "broken.png", "image/png",
                "not really a png".getBytes());

        assertEquals("UNSUPPORTED_IMAGE",
                assertThrows(ApiException.class,
                        () -> service.convertToPdf(List.of(broken), "fit", false, 0f)).getCode());
    }

    private MockMultipartFile png(String name) throws IOException {
        return TestPdfs.imageUpload("files", name, TestPdfs.pngBytes(400, 300));
    }
}
