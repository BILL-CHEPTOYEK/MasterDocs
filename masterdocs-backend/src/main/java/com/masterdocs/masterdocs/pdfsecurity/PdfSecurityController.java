package com.masterdocs.masterdocs.pdfsecurity;

import com.masterdocs.masterdocs.common.Downloads;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@RestController
@RequestMapping("/api/pdfsecurity")
public class PdfSecurityController {

    private final PdfSecurityService pdfSecurityService;

    public PdfSecurityController(PdfSecurityService pdfSecurityService) {
        this.pdfSecurityService = pdfSecurityService;
    }

    @PostMapping("/protect")
    public ResponseEntity<byte[]> protect(
            @RequestParam("file") MultipartFile file,
            @RequestParam("password") String password,
            @RequestParam(value = "ownerPassword", required = false) String ownerPassword,
            @RequestParam(value = "allowPrinting", defaultValue = "true") boolean allowPrinting,
            @RequestParam(value = "allowCopying", defaultValue = "false") boolean allowCopying)
            throws IOException {

        byte[] pdf = pdfSecurityService.protect(file, password, ownerPassword,
                allowPrinting, allowCopying);
        return Downloads.withSizes(Downloads.pdf(pdf, "protected.pdf"), file.getSize(), null);
    }

    @PostMapping("/unlock")
    public ResponseEntity<byte[]> unlock(@RequestParam("file") MultipartFile file,
                                        @RequestParam("password") String password)
            throws IOException {
        byte[] pdf = pdfSecurityService.unlock(file, password);
        return Downloads.withSizes(Downloads.pdf(pdf, "unlocked.pdf"), file.getSize(), null);
    }
}
