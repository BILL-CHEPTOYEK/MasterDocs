package com.masterdocs.masterdocs.controllers;

import com.masterdocs.masterdocs.common.PdfFiles;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
public class HomeController {

    /** Kept as plain text: the keep-alive workflow pings this path. */
    @GetMapping("/")
    public String home() {
        return "MasterDocs backend is running!";
    }

    /**
     * Machine-readable health and capability report. The UI reads the limits
     * from here rather than hardcoding them, so a server-side change to the page
     * or size cap shows up in the client's validation messages automatically.
     */
    @GetMapping("/api/health")
    public Map<String, Object> health() {
        return Map.of(
                "status", "ok",
                "maxPages", PdfFiles.MAX_PAGES,
                "maxOutputFiles", PdfFiles.MAX_OUTPUT_FILES,
                "maxUploadBytes", 20L * 1024 * 1024,
                "tools", List.of(
                        "merge", "split", "compress", "pdf-to-image", "image-to-pdf",
                        "organize", "protect", "watermark", "page-numbers", "extract"));
    }
}
