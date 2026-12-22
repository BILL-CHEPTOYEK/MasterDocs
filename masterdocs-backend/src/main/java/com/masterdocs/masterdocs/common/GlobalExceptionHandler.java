package com.masterdocs.masterdocs.common;

import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

import java.io.IOException;

/**
 * Turns every failure into the {@link ApiError} shape and logs it.
 *
 * Before this existed, controllers caught IOException, discarded the message and
 * returned an empty 500 — and anything that was not an IOException (the merge
 * service's own IllegalArgumentException, a page index out of bounds) escaped as
 * an unlogged 500. Client mistakes and server faults are now distinguishable
 * both on the wire and in the logs.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ApiError> handleApiException(ApiException e, HttpServletRequest request) {
        log.info("{} {} -> {} {}", request.getMethod(), request.getRequestURI(),
                e.getStatus().value(), e.getCode());
        return respond(e.getStatus(), e.getCode(), e.getMessage(), request);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ApiError> handleTooLarge(MaxUploadSizeExceededException e,
                                                   HttpServletRequest request) {
        log.info("{} {} -> upload exceeded the configured multipart limit",
                request.getMethod(), request.getRequestURI());
        return respond(HttpStatus.PAYLOAD_TOO_LARGE, "FILE_TOO_LARGE",
                "That upload is larger than the 20 MB limit.", request);
    }

    @ExceptionHandler({MissingServletRequestParameterException.class,
            MissingServletRequestPartException.class})
    public ResponseEntity<ApiError> handleMissingParameter(Exception e,
                                                          HttpServletRequest request) {
        return respond(HttpStatus.BAD_REQUEST, "MISSING_PARAMETER", e.getMessage(), request);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiError> handleIllegalArgument(IllegalArgumentException e,
                                                          HttpServletRequest request) {
        log.info("{} {} -> rejected: {}", request.getMethod(), request.getRequestURI(),
                e.getMessage());
        return respond(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", e.getMessage(), request);
    }

    @ExceptionHandler(IOException.class)
    public ResponseEntity<ApiError> handleIo(IOException e, HttpServletRequest request) {
        log.error("{} {} -> I/O failure while processing the document",
                request.getMethod(), request.getRequestURI(), e);
        return respond(HttpStatus.UNPROCESSABLE_ENTITY, "DOCUMENT_UNREADABLE",
                "The document could not be processed. It may be corrupt or unsupported.",
                request);
    }

    @ExceptionHandler(OutOfMemoryError.class)
    public ResponseEntity<ApiError> handleOom(OutOfMemoryError e, HttpServletRequest request) {
        log.error("{} {} -> out of memory", request.getMethod(), request.getRequestURI(), e);
        return respond(HttpStatus.PAYLOAD_TOO_LARGE, "DOCUMENT_TOO_COMPLEX",
                "This document needs more memory than a single request is allowed.", request);
    }

    /** Last resort: log the detail, tell the caller nothing it could exploit. */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleUnexpected(Exception e, HttpServletRequest request) {
        log.error("{} {} -> unhandled {}", request.getMethod(), request.getRequestURI(),
                e.getClass().getSimpleName(), e);
        return respond(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR",
                "Something went wrong on our side. Please try again.", request);
    }

    private ResponseEntity<ApiError> respond(HttpStatus status, String code, String message,
                                             HttpServletRequest request) {
        return ResponseEntity.status(status)
                .body(ApiError.of(status.value(), code, message, request.getRequestURI()));
    }
}
