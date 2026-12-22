package com.masterdocs.masterdocs.pdfsplit;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.testsupport.TestPdfs;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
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

class PdfSplitServiceTest {

    private PdfSplitService service;
    private byte[] tenPagePdf;

    @BeforeEach
    void setUp() throws IOException {
        service = new PdfSplitService();
        tenPagePdf = TestPdfs.textPdf(10, "split");
    }

    @Test
    void reportsPageCount() throws IOException {
        assertEquals(10, service.getPageCount(upload()));
    }

    @Test
    void splitsByRangesIntoOneEntryPerRange() throws IOException {
        byte[] zip = service.splitByRanges(upload(), "1-3, 5, 7-9");

        List<String> names = zipEntryNames(zip);
        assertEquals(List.of(
                "split_1_pages_1-3.pdf",
                "split_2_pages_5-5.pdf",
                "split_3_pages_7-9.pdf"), names);
    }

    @Test
    void splitEveryPageProducesOneFilePerPage() throws IOException {
        byte[] zip = service.splitEveryPage(upload());

        assertEquals(10, zipEntryNames(zip).size());
    }

    /**
     * Regression: a lower bound of 0 previously reached {@code getPage(-1)} and
     * surfaced as an unlogged 500.
     */
    @Test
    void rejectsZeroLowerBoundInsteadOfCrashing() {
        ApiException e = assertThrows(ApiException.class,
                () -> service.splitByRanges(upload(), "0-5"));

        assertEquals("INVALID_PAGE_RANGE", e.getCode());
    }

    @Test
    void rejectsRangeBeyondDocument() {
        assertEquals("PAGE_OUT_OF_RANGE",
                assertThrows(ApiException.class,
                        () -> service.splitByRanges(upload(), "9-12")).getCode());
    }

    @Test
    void rejectsNonPdfUpload() {
        MockMultipartFile notPdf = new MockMultipartFile("file", "a.pdf", "application/pdf",
                "hello world".getBytes());

        assertEquals("NOT_A_PDF",
                assertThrows(ApiException.class, () -> service.getPageCount(notPdf)).getCode());
    }

    @Test
    void extractsPagesInTheOrderRequested() throws IOException {
        byte[] pdf = service.extractPages(upload(), "5, 1, 3");

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(pdf))) {
            assertEquals(3, document.getNumberOfPages());
            assertEquals(List.of("Page 5 - split", "Page 1 - split", "Page 3 - split"),
                    pageTexts(document));
        }
    }

    @Test
    void splitPartsKeepTheirTextSelectable() throws IOException {
        byte[] zip = service.splitByRanges(upload(), "4-5");
        byte[] part = firstZipEntry(zip);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(part))) {
            assertEquals(2, document.getNumberOfPages());
            assertTrue(new PDFTextStripper().getText(document).contains("Page 4 - split"));
        }
    }

    private MockMultipartFile upload() {
        return TestPdfs.pdfUpload("ten.pdf", tenPagePdf);
    }

    private List<String> pageTexts(PDDocument document) throws IOException {
        List<String> texts = new ArrayList<>();
        PDFTextStripper stripper = new PDFTextStripper();
        for (int page = 1; page <= document.getNumberOfPages(); page++) {
            stripper.setStartPage(page);
            stripper.setEndPage(page);
            texts.add(stripper.getText(document).strip());
        }
        return texts;
    }

    private List<String> zipEntryNames(byte[] zip) throws IOException {
        List<String> names = new ArrayList<>();
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(zip))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                names.add(entry.getName());
            }
        }
        return names;
    }

    private byte[] firstZipEntry(byte[] zip) throws IOException {
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(zip))) {
            if (zis.getNextEntry() == null) {
                throw new AssertionError("ZIP was empty");
            }
            return zis.readAllBytes();
        }
    }
}
