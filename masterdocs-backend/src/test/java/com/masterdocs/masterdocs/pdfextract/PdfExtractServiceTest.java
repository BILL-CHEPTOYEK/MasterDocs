package com.masterdocs.masterdocs.pdfextract;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.testsupport.TestPdfs;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PdfExtractServiceTest {

    private PdfExtractService service;

    @BeforeEach
    void setUp() {
        service = new PdfExtractService();
    }

    @Test
    void extractsOneEntryPerPage() throws IOException {
        PdfExtractService.Extraction extraction = service.extract(
                TestPdfs.pdfUpload("t.pdf", TestPdfs.textPdf(4, "extract")));

        assertEquals(4, extraction.pages().size());
        assertEquals("Page 1 - extract", extraction.pages().get(0));
        assertEquals("Page 4 - extract", extraction.pages().get(3));
        assertFalse(extraction.likelyScanned());
    }

    @Test
    void flagsImageOnlyDocumentAsLikelyScanned() throws IOException {
        PdfExtractService.Extraction extraction = service.extract(
                TestPdfs.pdfUpload("scan.pdf", TestPdfs.imageHeavyPdf(2)));

        assertTrue(extraction.likelyScanned(),
                "a document with no embedded text should be flagged for OCR");
    }

    @Test
    void rejectsNonPdf() {
        MockMultipartFile upload = new MockMultipartFile("file", "x.pdf", "application/pdf",
                "plain text".getBytes());

        assertEquals("NOT_A_PDF",
                assertThrows(ApiException.class, () -> service.extract(upload)).getCode());
    }

    @Test
    void docxIsAValidPackageContainingTheText() throws IOException {
        PdfExtractService.Extraction extraction = service.extract(
                TestPdfs.pdfUpload("t.pdf", TestPdfs.textPdf(2, "docx")));

        byte[] docx = service.toDocx(extraction);

        List<String> entries = new ArrayList<>();
        String documentXml = null;
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(docx))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                entries.add(entry.getName());
                if ("word/document.xml".equals(entry.getName())) {
                    documentXml = new String(zis.readAllBytes(), StandardCharsets.UTF_8);
                }
            }
        }

        assertTrue(entries.contains("[Content_Types].xml"), entries.toString());
        assertTrue(entries.contains("_rels/.rels"), entries.toString());
        assertTrue(entries.contains("word/document.xml"), entries.toString());
        assertTrue(documentXml != null && documentXml.contains("Page 1 - docx"), documentXml);
        assertTrue(documentXml.contains("w:type=\"page\""), "pages should be separated by breaks");
    }

    @Test
    void docxEscapesXmlMetacharacters() throws IOException {
        byte[] docx = service.toDocx(
                new PdfExtractService.Extraction(List.of("a < b & c > d \"quoted\""), false));

        String documentXml = readEntry(docx, "word/document.xml");
        assertTrue(documentXml.contains("a &lt; b &amp; c &gt; d"), documentXml);
        assertFalse(documentXml.contains("a < b"), "raw metacharacters would corrupt the package");
    }

    private String readEntry(byte[] zip, String name) throws IOException {
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(zip))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if (name.equals(entry.getName())) {
                    return new String(zis.readAllBytes(), StandardCharsets.UTF_8);
                }
            }
        }
        throw new AssertionError("no entry " + name);
    }
}
