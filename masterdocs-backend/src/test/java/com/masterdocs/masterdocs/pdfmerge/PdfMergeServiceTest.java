package com.masterdocs.masterdocs.pdfmerge;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.testsupport.TestPdfs;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PdfMergeServiceTest {

    private PdfMergeService service;

    @BeforeEach
    void setUp() {
        service = new PdfMergeService();
    }

    @Test
    void mergesPageCountsTogether() throws IOException {
        byte[] merged = service.mergePdfs(List.of(
                TestPdfs.pdfUpload("files", "a.pdf", TestPdfs.textPdf(3, "a")),
                TestPdfs.pdfUpload("files", "b.pdf", TestPdfs.textPdf(2, "b"))));

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(merged))) {
            assertEquals(5, document.getNumberOfPages());
        }
    }

    @Test
    void rejectsEmptyFileList() {
        assertEquals("FILES_REQUIRED",
                assertThrows(ApiException.class, () -> service.mergePdfs(List.of())).getCode());
    }

    @Test
    void rejectsNullFileList() {
        assertEquals("FILES_REQUIRED",
                assertThrows(ApiException.class, () -> service.mergePdfs(null)).getCode());
    }

    /**
     * Previously this threw IllegalArgumentException from the service, which the
     * controller did not catch, so a bad upload became a 500.
     */
    @Test
    void rejectsNonPdfAsClientError() throws IOException {
        List<MockMultipartFile> files = List.of(
                TestPdfs.pdfUpload("files", "good.pdf", TestPdfs.textPdf(1, "good")),
                new MockMultipartFile("files", "bad.pdf", "application/pdf",
                        "not a pdf".getBytes()));

        assertEquals("NOT_A_PDF",
                assertThrows(ApiException.class, () -> service.mergePdfs(List.copyOf(files)))
                        .getCode());
    }

    /** getOriginalFilename() returning null used to NPE before the header check. */
    @Test
    void acceptsUploadWithNoFilename() throws IOException {
        byte[] merged = service.mergePdfs(List.of(
                new MockMultipartFile("files", null, "application/pdf",
                        TestPdfs.textPdf(2, "nameless"))));

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(merged))) {
            assertEquals(2, document.getNumberOfPages());
        }
    }
}
