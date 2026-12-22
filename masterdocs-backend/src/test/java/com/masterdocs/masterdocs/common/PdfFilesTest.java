package com.masterdocs.masterdocs.common;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PdfFilesTest {

    @Test
    void parsesMixedRanges() {
        List<int[]> ranges = PdfFiles.parseRanges("1-3, 5, 7-9", 10);

        assertEquals(3, ranges.size());
        assertArrayEqualsAt(ranges, 0, 1, 3);
        assertArrayEqualsAt(ranges, 1, 5, 5);
        assertArrayEqualsAt(ranges, 2, 7, 9);
    }

    /** The crash this replaced: 0 passed the upper-bound check and hit getPage(-1). */
    @Test
    void rejectsPageZero() {
        ApiException e = assertThrows(ApiException.class, () -> PdfFiles.parseRanges("0-5", 10));

        assertEquals("INVALID_PAGE_RANGE", e.getCode());
        assertTrue(e.getMessage().contains("numbered from 1"), e.getMessage());
    }

    @Test
    void rejectsReversedRange() {
        ApiException e = assertThrows(ApiException.class, () -> PdfFiles.parseRanges("5-3", 10));

        assertEquals("INVALID_PAGE_RANGE", e.getCode());
    }

    @Test
    void rejectsRangeBeyondDocument() {
        ApiException e = assertThrows(ApiException.class, () -> PdfFiles.parseRanges("1-50", 10));

        assertAll(
                () -> assertEquals("PAGE_OUT_OF_RANGE", e.getCode()),
                () -> assertTrue(e.getMessage().contains("only 10"), e.getMessage()));
    }

    @Test
    void rejectsNonNumericRange() {
        assertEquals("INVALID_PAGE_RANGE",
                assertThrows(ApiException.class, () -> PdfFiles.parseRanges("abc", 10)).getCode());
    }

    @Test
    void rejectsBlankRange() {
        assertEquals("RANGES_REQUIRED",
                assertThrows(ApiException.class, () -> PdfFiles.parseRanges("  ", 10)).getCode());
    }

    @Test
    void parsePageListPreservesCallerOrder() {
        assertEquals(List.of(5, 1, 3), PdfFiles.parsePageList("5, 1, 3", 10));
    }

    @Test
    void parseDistinctPageListDropsDuplicatesKeepingFirstPosition() {
        assertEquals(List.of(3, 1), PdfFiles.parseDistinctPageList("3, 1, 3", 10));
    }

    @Test
    void whitelistsImageFormats() {
        assertAll(
                () -> assertEquals("png", PdfFiles.requireImageFormat("PNG")),
                () -> assertEquals("jpg", PdfFiles.requireImageFormat("jpeg")),
                () -> assertEquals("png", PdfFiles.requireImageFormat(null)),
                () -> assertEquals("UNSUPPORTED_FORMAT",
                        assertThrows(ApiException.class,
                                () -> PdfFiles.requireImageFormat("../../etc/passwd")).getCode()));
    }

    @Test
    void sanitizeFilenameStripsPathsAndTraversal() {
        assertAll(
                () -> assertEquals("passwd", PdfFiles.sanitizeFilename("../../etc/passwd")),
                () -> assertEquals("report.pdf", PdfFiles.sanitizeFilename("C:\\docs\\report.pdf")),
                () -> assertEquals("file", PdfFiles.sanitizeFilename("")),
                () -> assertEquals("file", PdfFiles.sanitizeFilename(null)));
    }

    /** Used to NPE on getOriginalFilename().toLowerCase() in the merge service. */
    @Test
    void describeToleratesMissingFilename() {
        MockMultipartFile noName = new MockMultipartFile("file", null, "application/pdf",
                new byte[]{1});

        assertEquals("The uploaded file", PdfFiles.describe(noName));
    }

    @Test
    void requirePdfRejectsNonPdfContent() {
        MockMultipartFile jpeg = new MockMultipartFile("file", "photo.jpg", "image/jpeg",
                new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0});

        assertEquals("NOT_A_PDF",
                assertThrows(ApiException.class, () -> PdfFiles.requirePdf(jpeg, "file")).getCode());
    }

    @Test
    void requirePdfRejectsEmptyUpload() {
        MockMultipartFile empty = new MockMultipartFile("file", "empty.pdf", "application/pdf",
                new byte[0]);

        assertEquals("FILE_REQUIRED",
                assertThrows(ApiException.class, () -> PdfFiles.requirePdf(empty, "file")).getCode());
    }

    @Test
    void enforcesPageBudget() {
        assertEquals("TOO_MANY_PAGES",
                assertThrows(ApiException.class,
                        () -> PdfFiles.requirePageBudget(PdfFiles.MAX_PAGES + 1)).getCode());
    }

    private void assertArrayEqualsAt(List<int[]> ranges, int index, int start, int end) {
        assertAll(
                () -> assertEquals(start, ranges.get(index)[0]),
                () -> assertEquals(end, ranges.get(index)[1]));
    }
}
