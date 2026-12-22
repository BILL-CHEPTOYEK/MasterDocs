package com.masterdocs.masterdocs.pdfstamp;

import com.masterdocs.masterdocs.common.Downloads;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@RestController
@RequestMapping("/api/pdfstamp")
public class PdfStampController {

    private final PdfStampService pdfStampService;

    public PdfStampController(PdfStampService pdfStampService) {
        this.pdfStampService = pdfStampService;
    }

    @PostMapping("/watermark")
    public ResponseEntity<byte[]> watermark(
            @RequestParam("file") MultipartFile file,
            @RequestParam("text") String text,
            @RequestParam(value = "opacity", defaultValue = "0.3") float opacity,
            @RequestParam(value = "fontSize", defaultValue = "48") float fontSize,
            @RequestParam(value = "rotation", defaultValue = "45") float rotation)
            throws IOException {

        byte[] pdf = pdfStampService.watermark(file, text, opacity, fontSize, rotation);
        return Downloads.withSizes(Downloads.pdf(pdf, "watermarked.pdf"), file.getSize(), null);
    }

    /**
     * @param format supports {n} (page number) and {total} (page count),
     *               e.g. "Page {n} of {total}"
     */
    @PostMapping("/page-numbers")
    public ResponseEntity<byte[]> pageNumbers(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "format", defaultValue = "{n}") String format,
            @RequestParam(value = "position", defaultValue = "bottom-center") String position,
            @RequestParam(value = "startAt", defaultValue = "1") int startAt,
            @RequestParam(value = "fontSize", defaultValue = "11") float fontSize)
            throws IOException {

        byte[] pdf = pdfStampService.addPageNumbers(file, format, position, startAt, fontSize);
        return Downloads.withSizes(Downloads.pdf(pdf, "numbered.pdf"), file.getSize(), null);
    }
}
