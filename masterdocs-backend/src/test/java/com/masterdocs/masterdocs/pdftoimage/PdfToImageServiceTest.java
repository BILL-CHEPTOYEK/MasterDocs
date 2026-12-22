package com.masterdocs.masterdocs.pdftoimage;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.testsupport.TestPdfs;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PdfToImageServiceTest {

    private PdfToImageService service;
    private byte[] threePagePdf;

    @BeforeEach
    void setUp() throws IOException {
        service = new PdfToImageService();
        threePagePdf = TestPdfs.textPdf(3, "render");
    }

    @Test
    void rendersOnePngPerPage() throws IOException {
        byte[] zip = service.convertToImages(upload(), "png", 150);

        assertEquals(List.of("page_1.png", "page_2.png", "page_3.png"), entryNames(zip));
    }

    @Test
    void normalisesJpegAlias() throws IOException {
        byte[] zip = service.convertToImages(upload(), "jpeg", 150);

        assertEquals(List.of("page_1.jpg", "page_2.jpg", "page_3.jpg"), entryNames(zip));
    }

    /**
     * Regression: an unsupported format used to reach ImageIO, whose false
     * return was ignored, producing a ZIP of empty entries served as 200 OK.
     */
    @Test
    void rejectsUnsupportedFormatInsteadOfEmittingEmptyEntries() {
        assertEquals("UNSUPPORTED_FORMAT",
                assertThrows(ApiException.class,
                        () -> service.convertToImages(upload(), "tiff", 150)).getCode());
    }

    /** The format string also lands in a ZIP entry name. */
    @Test
    void rejectsTraversalInFormat() {
        assertEquals("UNSUPPORTED_FORMAT",
                assertThrows(ApiException.class,
                        () -> service.convertToImages(upload(), "../../evil", 150)).getCode());
    }

    @Test
    void writesNonEmptyImages() throws IOException {
        byte[] zip = service.convertToImages(upload(), "png", 72);

        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(zip))) {
            assertTrue(zis.getNextEntry() != null);
            assertTrue(zis.readAllBytes().length > 100, "rendered page should not be empty");
        }
    }

    @Test
    void clampsDpiWithoutFailing() throws IOException {
        assertEquals(3, entryNames(service.convertToImages(upload(), "png", 5000)).size());
        assertEquals(3, entryNames(service.convertToImages(upload(), "png", -10)).size());
    }

    private MockMultipartFile upload() {
        return TestPdfs.pdfUpload("three.pdf", threePagePdf);
    }

    private List<String> entryNames(byte[] zip) throws IOException {
        List<String> names = new ArrayList<>();
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(zip))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                names.add(entry.getName());
            }
        }
        return names;
    }
}
