package com.masterdocs.masterdocs.pdforganize;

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

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PdfOrganizeServiceTest {

    private PdfOrganizeService service;
    private byte[] fivePagePdf;

    @BeforeEach
    void setUp() throws IOException {
        service = new PdfOrganizeService();
        fivePagePdf = TestPdfs.textPdf(5, "organize");
    }

    @Test
    void rotatesEveryPageByDefault() throws IOException {
        byte[] rotated = service.rotate(upload(), "all", 90);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(rotated))) {
            for (int i = 0; i < document.getNumberOfPages(); i++) {
                assertEquals(90, document.getPage(i).getRotation());
            }
        }
    }

    @Test
    void rotatesOnlyTheRequestedPages() throws IOException {
        byte[] rotated = service.rotate(upload(), "2,4", 180);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(rotated))) {
            assertEquals(0, document.getPage(0).getRotation());
            assertEquals(180, document.getPage(1).getRotation());
            assertEquals(0, document.getPage(2).getRotation());
            assertEquals(180, document.getPage(3).getRotation());
        }
    }

    @Test
    void rotationIsRelativeToCurrentAngle() throws IOException {
        byte[] once = service.rotate(upload(), "1", 90);
        byte[] twice = service.rotate(TestPdfs.pdfUpload("once.pdf", once), "1", 90);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(twice))) {
            assertEquals(180, document.getPage(0).getRotation());
        }
    }

    @Test
    void normalisesNegativeRotation() throws IOException {
        byte[] rotated = service.rotate(upload(), "1", -90);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(rotated))) {
            assertEquals(270, document.getPage(0).getRotation());
        }
    }

    @Test
    void rejectsRotationThatIsNotAMultipleOf90() {
        assertEquals("INVALID_ROTATION",
                assertThrows(ApiException.class, () -> service.rotate(upload(), "all", 45))
                        .getCode());
    }

    @Test
    void deletesRequestedPages() throws IOException {
        byte[] trimmed = service.deletePages(upload(), "2,4");

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(trimmed))) {
            assertEquals(3, document.getNumberOfPages());
            assertEquals(List.of("Page 1 - organize", "Page 3 - organize", "Page 5 - organize"),
                    pageTexts(document));
        }
    }

    @Test
    void refusesToDeleteEveryPage() {
        assertEquals("WOULD_DELETE_EVERY_PAGE",
                assertThrows(ApiException.class,
                        () -> service.deletePages(upload(), "1,2,3,4,5")).getCode());
    }

    @Test
    void reordersPages() throws IOException {
        byte[] reordered = service.reorderPages(upload(), "5,4,3,2,1");

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(reordered))) {
            assertEquals(List.of(
                    "Page 5 - organize", "Page 4 - organize", "Page 3 - organize",
                    "Page 2 - organize", "Page 1 - organize"), pageTexts(document));
        }
    }

    @Test
    void rejectsIncompleteOrder() {
        assertEquals("INCOMPLETE_PAGE_ORDER",
                assertThrows(ApiException.class, () -> service.reorderPages(upload(), "1,2"))
                        .getCode());
    }

    @Test
    void rejectsDuplicateInOrder() {
        assertEquals("DUPLICATE_PAGE_IN_ORDER",
                assertThrows(ApiException.class,
                        () -> service.reorderPages(upload(), "1,1,2,3,4")).getCode());
    }

    private MockMultipartFile upload() {
        return TestPdfs.pdfUpload("five.pdf", fivePagePdf);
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
}
