package com.masterdocs.masterdocs.common;

import java.time.Instant;

/**
 * The single error shape every /api endpoint returns. Previously controllers
 * answered with an empty body, so neither the UI nor the logs could tell a bad
 * upload apart from a server fault.
 */
public record ApiError(
        int status,
        String code,
        String message,
        String path,
        Instant timestamp) {

    public static ApiError of(int status, String code, String message, String path) {
        return new ApiError(status, code, message, path, Instant.now());
    }
}
