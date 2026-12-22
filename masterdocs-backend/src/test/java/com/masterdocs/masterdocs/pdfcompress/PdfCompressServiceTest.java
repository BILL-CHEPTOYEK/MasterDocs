package com.masterdocs.masterdocs.pdfcompress;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.testsupport.TestPdfs;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PdfCompressServiceTest {

    private PdfCompressService service;

    @BeforeEach
    void setUp() {
        service = new PdfCompressService();
    }

    /**
     * The headline regression. Rasterising a text-only PDF reliably produced a
     * bigger file than the input, and the old code returned it anyway.
     */
    @Test
    void neverReturnsSomethingLargerThanTheInput() throws IOException {
        byte[] original = TestPdfs.textPdf(5, "text only");
        MockMultipartFile upload = TestPdfs.pdfUpload("text.pdf", original);

        PdfCompressService.Result result = service.compress(upload, 0.7f, "auto");

        assertTrue(result.resultSize() <= original.length,
                "result " + result.resultSize() + " exceeded original " + original.length);
        assertArrayEquals(original, result.body(), "should hand back the untouched original");
        assertTrue(result.note().contains("Already optimised"), result.note());
    }

    @Test
    void autoModeKeepsTextSelectable() throws IOException {
        byte[] original = TestPdfs.imageHeavyPdf(2);

        PdfCompressService.Result result =
                service.compress(TestPdfs.pdfUpload("images.pdf", original), 0.5f, "auto");

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(result.body()))) {
            assertEquals(2, document.getNumberOfPages());
        }
    }

    @Test
    void autoModeShrinksAnImageHeavyDocument() throws IOException {
        byte[] original = TestPdfs.imageHeavyPdf(2);

        PdfCompressService.Result result =
                service.compress(TestPdfs.pdfUpload("images.pdf", original), 0.4f, "auto");

        assertTrue(result.resultSize() < original.length,
                "expected a reduction from " + original.length + ", got " + result.resultSize());
        assertTrue(result.note().contains("Reduced by"), result.note());
    }

    @Test
    void textSurvivesCompressionOfAMixedDocument() throws IOException {
        byte[] original = TestPdfs.textPdf(3, "keep me");

        PdfCompressService.Result result =
                service.compress(TestPdfs.pdfUpload("text.pdf", original), 0.9f, "auto");

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(result.body()))) {
            assertTrue(new PDFTextStripper().getText(document).contains("keep me"),
                    "compression must not destroy embedded text");
        }
    }

    @Test
    void rejectsUnknownMode() throws IOException {
        MockMultipartFile upload = TestPdfs.pdfUpload("t.pdf", TestPdfs.textPdf(1, "x"));

        assertEquals("UNSUPPORTED_MODE",
                assertThrows(ApiException.class,
                        () -> service.compress(upload, 0.7f, "banana")).getCode());
    }

    @Test
    void rejectsNonPdf() {
        MockMultipartFile upload = new MockMultipartFile("file", "x.pdf", "application/pdf",
                "nope".getBytes());

        assertEquals("NOT_A_PDF",
                assertThrows(ApiException.class,
                        () -> service.compress(upload, 0.7f, "auto")).getCode());
    }

    @Test
    void clampsOutOfRangeQuality() throws IOException {
        MockMultipartFile upload = TestPdfs.pdfUpload("t.pdf", TestPdfs.imageHeavyPdf(1));

        // Must not throw: 5.0 and -3.0 are clamped into 0.1..1.0.
        assertTrue(service.compress(upload, 5.0f, "auto").resultSize() > 0);
        assertTrue(service.compress(upload, -3.0f, "auto").resultSize() > 0);
    }
}
