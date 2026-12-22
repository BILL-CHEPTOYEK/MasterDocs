package com.masterdocs.masterdocs.pdfextract;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.common.PdfFiles;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

@Service
public class PdfExtractService {

    /**
     * A page with almost no extractable text is almost certainly a scan. The UI
     * uses this to point the user at OCR instead of handing back a blank file.
     */
    private static final int SCANNED_PAGE_TEXT_THRESHOLD = 16;

    public record Extraction(List<String> pages, boolean likelyScanned) {

        public String joined() {
            return String.join("\n\n", pages);
        }

        public int characterCount() {
            return pages.stream().mapToInt(String::length).sum();
        }
    }

    public Extraction extract(MultipartFile file) throws IOException {
        PdfFiles.requirePdf(file, "file");

        PDDocument document = PdfFiles.load(file);
        try {
            if (document.isEncrypted()
                    && !document.getCurrentAccessPermission().canExtractContent()) {
                throw ApiException.unprocessable("EXTRACTION_NOT_PERMITTED",
                        "This PDF's permissions do not allow text extraction.");
            }

            PDFTextStripper stripper = new PDFTextStripper();
            // Without this, text comes out in content-stream order, which for
            // multi-column layouts interleaves the columns line by line.
            stripper.setSortByPosition(true);
            stripper.setLineSeparator("\n");

            int totalPages = document.getNumberOfPages();
            List<String> pages = new ArrayList<>(totalPages);
            int pagesWithText = 0;

            for (int page = 1; page <= totalPages; page++) {
                stripper.setStartPage(page);
                stripper.setEndPage(page);
                String text = stripper.getText(document).strip();
                pages.add(text);
                if (text.length() >= SCANNED_PAGE_TEXT_THRESHOLD) {
                    pagesWithText++;
                }
            }

            boolean likelyScanned = totalPages > 0 && pagesWithText == 0;
            return new Extraction(pages, likelyScanned);
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }

    public byte[] toDocx(Extraction extraction) throws IOException {
        return DocxWriter.write(extraction.pages());
    }
}
