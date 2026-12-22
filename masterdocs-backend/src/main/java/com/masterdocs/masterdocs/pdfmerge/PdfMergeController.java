package com.masterdocs.masterdocs.pdfmerge;

import com.masterdocs.masterdocs.common.Downloads;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/pdfmerge")
public class PdfMergeController {

    private final PdfMergeService pdfMergeService;

    public PdfMergeController(PdfMergeService pdfMergeService) {
        this.pdfMergeService = pdfMergeService;
    }

    @PostMapping("/merge")
    public ResponseEntity<byte[]> mergePdfs(@RequestParam("files") List<MultipartFile> files)
            throws IOException {
        long originalSize = files == null ? 0
                : files.stream().mapToLong(MultipartFile::getSize).sum();
        byte[] mergedPdf = pdfMergeService.mergePdfs(files);
        return Downloads.withSizes(Downloads.pdf(mergedPdf, "merged.pdf"), originalSize, null);
    }
}
