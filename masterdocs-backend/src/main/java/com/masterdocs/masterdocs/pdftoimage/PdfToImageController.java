package com.masterdocs.masterdocs.pdftoimage;

import com.masterdocs.masterdocs.common.Downloads;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@RestController
@RequestMapping("/api/pdftoimage")
public class PdfToImageController {

    private final PdfToImageService pdfToImageService;

    public PdfToImageController(PdfToImageService pdfToImageService) {
        this.pdfToImageService = pdfToImageService;
    }

    @PostMapping("/convert")
    public ResponseEntity<byte[]> convertToImages(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "format", defaultValue = "png") String format,
            @RequestParam(value = "dpi", defaultValue = "150") int dpi) throws IOException {

        byte[] zip = pdfToImageService.convertToImages(file, format, dpi);
        return Downloads.withSizes(Downloads.zip(zip, "pdf_images.zip"), file.getSize(), null);
    }
}
