package com.masterdocs.masterdocs.imagetopdf;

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
@RequestMapping("/api/imagetopdf")
public class ImageToPdfController {

    private final ImageToPdfService imageToPdfService;

    public ImageToPdfController(ImageToPdfService imageToPdfService) {
        this.imageToPdfService = imageToPdfService;
    }

    @PostMapping("/convert")
    public ResponseEntity<byte[]> convertToPdf(
            @RequestParam("files") List<MultipartFile> files,
            @RequestParam(value = "pageSize", defaultValue = "fit") String pageSize,
            @RequestParam(value = "landscape", defaultValue = "false") boolean landscape,
            @RequestParam(value = "margin", defaultValue = "0") float margin) throws IOException {

        long originalSize = files == null ? 0
                : files.stream().mapToLong(MultipartFile::getSize).sum();
        byte[] pdf = imageToPdfService.convertToPdf(files, pageSize, landscape, margin);
        return Downloads.withSizes(Downloads.pdf(pdf, "images_to_pdf.pdf"), originalSize, null);
    }
}
