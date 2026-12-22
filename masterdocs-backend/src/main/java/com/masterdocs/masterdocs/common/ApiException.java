package com.masterdocs.masterdocs.common;

import org.springframework.http.HttpStatus;

/**
 * Carries a machine-readable code and an HTTP status alongside a message the
 * user is allowed to see. Anything thrown as an ApiException is rendered by
 * {@link GlobalExceptionHandler} verbatim; anything else is reported as a
 * generic 500 so internal details never leak.
 */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final String code;

    public ApiException(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getCode() {
        return code;
    }

    public static ApiException badRequest(String code, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, message);
    }

    public static ApiException unprocessable(String code, String message) {
        return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, code, message);
    }

    public static ApiException payloadTooLarge(String code, String message) {
        return new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, code, message);
    }
}
