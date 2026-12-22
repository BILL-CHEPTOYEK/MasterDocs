package com.masterdocs.masterdocs.pdfsplit;

import com.masterdocs.masterdocs.common.Downloads;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;

@RestController
@RequestMapping("/api/pdfsplit")
public class PdfSplitController {

    private final PdfSplitService pdfSplitService;

    public PdfSplitController(PdfSplitService pdfSplitService) {
        this.pdfSplitService = pdfSplitService;
    }

    @PostMapping("/split-by-ranges")
    public ResponseEntity<byte[]> splitByRanges(@RequestParam("file") MultipartFile file,
                                                @RequestParam("ranges") String ranges)
            throws IOException {
        byte[] zip = pdfSplitService.splitByRanges(file, ranges);
        return Downloads.withSizes(Downloads.zip(zip, "split_pdfs.zip"), file.getSize(), null);
    }

    @PostMapping("/split-every-page")
    public ResponseEntity<byte[]> splitEveryPage(@RequestParam("file") MultipartFile file)
            throws IOException {
        byte[] zip = pdfSplitService.splitEveryPage(file);
        return Downloads.withSizes(Downloads.zip(zip, "split_pages.zip"), file.getSize(), null);
    }

    @PostMapping("/extract-pages")
    public ResponseEntity<byte[]> extractPages(@RequestParam("file") MultipartFile file,
                                               @RequestParam("pages") String pages)
            throws IOException {
        byte[] pdf = pdfSplitService.extractPages(file, pages);
        return Downloads.withSizes(Downloads.pdf(pdf, "extracted_pages.pdf"),
                file.getSize(), null);
    }

    /**
     * Returns a bare integer for backwards compatibility with the existing
     * client, plus the same value under a key for new callers.
     */
    @PostMapping("/page-count")
    public ResponseEntity<Integer> getPageCount(@RequestParam("file") MultipartFile file)
            throws IOException {
        return ResponseEntity.ok(pdfSplitService.getPageCount(file));
    }

    @PostMapping("/info")
    public ResponseEntity<Map<String, Object>> getInfo(@RequestParam("file") MultipartFile file)
            throws IOException {
        int pageCount = pdfSplitService.getPageCount(file);
        return ResponseEntity.ok(Map.of(
                "pageCount", pageCount,
                "sizeBytes", file.getSize(),
                "maxPages", com.masterdocs.masterdocs.common.PdfFiles.MAX_PAGES));
    }
}
