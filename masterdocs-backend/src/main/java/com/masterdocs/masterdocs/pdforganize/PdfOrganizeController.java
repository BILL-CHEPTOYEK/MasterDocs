package com.masterdocs.masterdocs.pdforganize;

import com.masterdocs.masterdocs.common.Downloads;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@RestController
@RequestMapping("/api/pdforganize")
public class PdfOrganizeController {

    private final PdfOrganizeService pdfOrganizeService;

    public PdfOrganizeController(PdfOrganizeService pdfOrganizeService) {
        this.pdfOrganizeService = pdfOrganizeService;
    }

    @PostMapping("/rotate")
    public ResponseEntity<byte[]> rotate(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "pages", defaultValue = "all") String pages,
            @RequestParam(value = "degrees", defaultValue = "90") int degrees) throws IOException {

        byte[] pdf = pdfOrganizeService.rotate(file, pages, degrees);
        return Downloads.withSizes(Downloads.pdf(pdf, "rotated.pdf"), file.getSize(), null);
    }

    @PostMapping("/delete-pages")
    public ResponseEntity<byte[]> deletePages(@RequestParam("file") MultipartFile file,
                                              @RequestParam("pages") String pages)
            throws IOException {
        byte[] pdf = pdfOrganizeService.deletePages(file, pages);
        return Downloads.withSizes(Downloads.pdf(pdf, "pages_removed.pdf"), file.getSize(), null);
    }

    @PostMapping("/reorder-pages")
    public ResponseEntity<byte[]> reorderPages(@RequestParam("file") MultipartFile file,
                                               @RequestParam("order") String order)
            throws IOException {
        byte[] pdf = pdfOrganizeService.reorderPages(file, order);
        return Downloads.withSizes(Downloads.pdf(pdf, "reordered.pdf"), file.getSize(), null);
    }
}
