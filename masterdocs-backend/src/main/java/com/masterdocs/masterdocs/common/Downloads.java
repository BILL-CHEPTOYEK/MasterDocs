package com.masterdocs.masterdocs.common;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

import java.nio.charset.StandardCharsets;

/**
 * Builds the attachment responses every tool returns.
 *
 * Controllers used {@code setContentDispositionFormData}, which emits a
 * {@code form-data} disposition intended for multipart request parts rather than
 * the {@code attachment} disposition a download needs.
 */
public final class Downloads {

    public static final MediaType DOCX = MediaType.parseMediaType(
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document");

    /** Size metadata so clients can show a real before/after comparison. */
    public static final String ORIGINAL_SIZE = "X-Original-Size";
    public static final String RESULT_SIZE = "X-Result-Size";
    public static final String RESULT_NOTE = "X-Result-Note";

    private Downloads() {
    }

    public static ResponseEntity<byte[]> pdf(byte[] body, String filename) {
        return attachment(body, filename, MediaType.APPLICATION_PDF);
    }

    public static ResponseEntity<byte[]> zip(byte[] body, String filename) {
        return attachment(body, filename, MediaType.parseMediaType("application/zip"));
    }

    public static ResponseEntity<byte[]> text(String body, String filename) {
        return attachment(body.getBytes(StandardCharsets.UTF_8), filename,
                new MediaType(MediaType.TEXT_PLAIN, StandardCharsets.UTF_8));
    }

    public static ResponseEntity<byte[]> docx(byte[] body, String filename) {
        return attachment(body, filename, DOCX);
    }

    public static ResponseEntity<byte[]> attachment(byte[] body, String filename,
                                                    MediaType contentType) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(contentType);
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename(PdfFiles.sanitizeFilename(filename), StandardCharsets.UTF_8)
                .build());
        headers.setContentLength(body.length);
        headers.add(RESULT_SIZE, String.valueOf(body.length));
        return new ResponseEntity<>(body, headers, org.springframework.http.HttpStatus.OK);
    }

    /** Adds before/after metadata to an already-built attachment response. */
    public static ResponseEntity<byte[]> withSizes(ResponseEntity<byte[]> response,
                                                   long originalSize, String note) {
        HttpHeaders headers = new HttpHeaders();
        headers.addAll(response.getHeaders());
        headers.add(ORIGINAL_SIZE, String.valueOf(originalSize));
        if (note != null && !note.isBlank()) {
            headers.add(RESULT_NOTE, note);
        }
        return new ResponseEntity<>(response.getBody(), headers, org.springframework.http.HttpStatus.OK);
    }
}
