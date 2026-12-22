package com.masterdocs.masterdocs.pdfcompress;

import com.masterdocs.masterdocs.common.Downloads;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@RestController
@RequestMapping("/api/pdfcompress")
public class PdfCompressController {

    private final PdfCompressService pdfCompressService;

    public PdfCompressController(PdfCompressService pdfCompressService) {
        this.pdfCompressService = pdfCompressService;
    }

    /**
     * @param mode {@code auto} (default) recompresses images and keeps text
     *             selectable; {@code rasterize} flattens pages to bitmaps.
     */
    @PostMapping("/compress")
    public ResponseEntity<byte[]> compressPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "quality", defaultValue = "0.7") float quality,
            @RequestParam(value = "mode", defaultValue = "auto") String mode) throws IOException {

        PdfCompressService.Result result = pdfCompressService.compress(file, quality, mode);
        return Downloads.withSizes(Downloads.pdf(result.body(), "compressed.pdf"),
                result.originalSize(), result.note());
    }
}
