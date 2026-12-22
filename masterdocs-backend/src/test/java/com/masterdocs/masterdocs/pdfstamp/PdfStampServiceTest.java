package com.masterdocs.masterdocs.pdfstamp;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.testsupport.TestPdfs;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PdfStampServiceTest {

    private PdfStampService service;
    private byte[] threePagePdf;

    @BeforeEach
    void setUp() throws IOException {
        service = new PdfStampService();
        threePagePdf = TestPdfs.textPdf(3, "stamp");
    }

    @Test
    void watermarkKeepsPagesAndOriginalText() throws IOException {
        byte[] stamped = service.watermark(upload(), "CONFIDENTIAL", 0.3f, 48f, 45f);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(stamped))) {
            assertEquals(3, document.getNumberOfPages());
            String text = new PDFTextStripper().getText(document);
            assertTrue(text.contains("Page 1 - stamp"), "original text must survive");
            // Rotated glyphs sit at different y-positions, so the stripper breaks
            // the watermark across lines ("CONFID/ENTIA/L"). Compare unspaced.
            assertTrue(unspaced(text).contains("CONFIDENTIAL"),
                    "watermark text should be present, got: " + text);
        }
    }

    @Test
    void watermarkRejectsBlankText() {
        assertEquals("TEXT_REQUIRED",
                assertThrows(ApiException.class,
                        () -> service.watermark(upload(), "   ", 0.3f, 48f, 45f)).getCode());
    }

    @Test
    void watermarkRejectsOverlongText() {
        String tooLong = "x".repeat(500);

        assertEquals("TEXT_TOO_LONG",
                assertThrows(ApiException.class,
                        () -> service.watermark(upload(), tooLong, 0.3f, 48f, 45f)).getCode());
    }

    /**
     * The standard-14 fonts cannot encode emoji; dropping them beats failing the
     * request, but text that is nothing but emoji has to be reported.
     */
    @Test
    void watermarkRejectsTextWithNoDrawableCharacters() {
        assertEquals("TEXT_NOT_SUPPORTED",
                assertThrows(ApiException.class,
                        () -> service.watermark(upload(), "😀😂",
                                0.3f, 48f, 45f)).getCode());
    }

    @Test
    void watermarkStripsUndrawableCharactersButKeepsTheRest() throws IOException {
        byte[] stamped = service.watermark(upload(), "DRAFT 😀", 0.3f, 48f, 45f);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(stamped))) {
            assertTrue(unspaced(new PDFTextStripper().getText(document)).contains("DRAFT"));
        }
    }

    @Test
    void addsPageNumbersWithTemplate() throws IOException {
        byte[] numbered = service.addPageNumbers(upload(), "Page {n} of {total}",
                "bottom-center", 1, 11f);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(numbered))) {
            String text = new PDFTextStripper().getText(document);
            assertTrue(text.contains("Page 1 of 3"), text);
            assertTrue(text.contains("Page 3 of 3"), text);
        }
    }

    @Test
    void honoursStartAtOffset() throws IOException {
        byte[] numbered = service.addPageNumbers(upload(), "{n}", "bottom-right", 7, 11f);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(numbered))) {
            String text = new PDFTextStripper().getText(document);
            assertTrue(text.contains("7"), text);
            assertTrue(text.contains("9"), text);
        }
    }

    @Test
    void rejectsUnknownPosition() {
        assertEquals("UNSUPPORTED_POSITION",
                assertThrows(ApiException.class,
                        () -> service.addPageNumbers(upload(), "{n}", "middle-ish", 1, 11f))
                        .getCode());
    }

    @Test
    void acceptsEverySupportedPosition() throws IOException {
        for (String position : new String[]{"top-left", "top-center", "top-right",
                "bottom-left", "bottom-center", "bottom-right"}) {
            byte[] numbered = service.addPageNumbers(upload(), "{n}", position, 1, 11f);
            try (PDDocument document = PDDocument.load(new ByteArrayInputStream(numbered))) {
                assertEquals(3, document.getNumberOfPages(), "failed for " + position);
            }
        }
    }

    private MockMultipartFile upload() {
        return TestPdfs.pdfUpload("three.pdf", threePagePdf);
    }

    private static String unspaced(String text) {
        return text.replaceAll("\\s+", "");
    }
}
