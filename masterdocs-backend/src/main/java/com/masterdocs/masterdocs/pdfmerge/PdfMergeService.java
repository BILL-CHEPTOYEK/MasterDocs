package com.masterdocs.masterdocs.pdfmerge;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.common.PdfFiles;
import org.apache.pdfbox.io.MemoryUsageSetting;
import org.apache.pdfbox.multipdf.PDFMergerUtility;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;

@Service
public class PdfMergeService {

    public byte[] mergePdfs(List<MultipartFile> files) throws IOException {
        if (files == null || files.isEmpty()) {
            throw ApiException.badRequest("FILES_REQUIRED", "No PDF files were provided.");
        }

        // Validated before any parsing starts, so a bad file in position 5 fails
        // fast instead of after four documents have been merged. The header
        // check also replaces the old filename-extension test, which threw an
        // NPE whenever getOriginalFilename() returned null.
        int totalPages = 0;
        for (MultipartFile file : files) {
            PdfFiles.requirePdf(file, "files");
            totalPages += countPages(file);
        }
        PdfFiles.requirePageBudget(totalPages);

        PDFMergerUtility merger = new PDFMergerUtility();
        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        merger.setDestinationStream(outputStream);
        for (MultipartFile file : files) {
            merger.addSource(file.getInputStream());
        }
        merger.mergeDocuments(MemoryUsageSetting.setupMixed(32L * 1024 * 1024));
        return outputStream.toByteArray();
    }

    private int countPages(MultipartFile file) {
        PDDocument document = PdfFiles.load(file);
        try {
            return document.getNumberOfPages();
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }
}
