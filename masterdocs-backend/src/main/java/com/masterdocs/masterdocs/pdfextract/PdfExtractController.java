package com.masterdocs.masterdocs.pdfextract;

import com.masterdocs.masterdocs.common.Downloads;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/pdfextract")
public class PdfExtractController {

    private final PdfExtractService pdfExtractService;

    public PdfExtractController(PdfExtractService pdfExtractService) {
        this.pdfExtractService = pdfExtractService;
    }

    @PostMapping("/text")
    public ResponseEntity<byte[]> extractText(@RequestParam("file") MultipartFile file)
            throws IOException {
        PdfExtractService.Extraction extraction = pdfExtractService.extract(file);
        return Downloads.withSizes(Downloads.text(extraction.joined(), "extracted.txt"),
                file.getSize(), note(extraction));
    }

    @PostMapping("/docx")
    public ResponseEntity<byte[]> extractDocx(@RequestParam("file") MultipartFile file)
            throws IOException {
        PdfExtractService.Extraction extraction = pdfExtractService.extract(file);
        byte[] docx = pdfExtractService.toDocx(extraction);
        return Downloads.withSizes(Downloads.docx(docx, "extracted.docx"),
                file.getSize(), note(extraction));
    }

    /**
     * Preview without downloading, so the UI can show the text and warn about a
     * scanned document before the user commits to a file.
     */
    @PostMapping("/preview")
    public ResponseEntity<Map<String, Object>> preview(@RequestParam("file") MultipartFile file)
            throws IOException {
        PdfExtractService.Extraction extraction = pdfExtractService.extract(file);
        List<String> pages = extraction.pages();
        return ResponseEntity.ok(Map.of(
                "pageCount", pages.size(),
                "characterCount", extraction.characterCount(),
                "likelyScanned", extraction.likelyScanned(),
                "pages", pages));
    }

    private String note(PdfExtractService.Extraction extraction) {
        return extraction.likelyScanned()
                ? "No embedded text found — this looks like a scan. Run OCR instead."
                : null;
    }
}
