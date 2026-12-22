package com.masterdocs.masterdocs.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Fixed-window per-client request cap for /api/**.
 *
 * Deliberately dependency-free (no Bucket4j) and in-memory: the service runs as
 * a single instance, and the goal is only to stop one caller from monopolising
 * an expensive, CPU-and-heap-bound endpoint. Preflight requests are never
 * counted, or a rejected OPTIONS would surface as a CORS failure.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(RateLimitFilter.class);

    private static final long WINDOW_MILLIS = 60_000L;

    /** Entries are only cleaned when the map grows, so bound it. */
    private static final int MAX_TRACKED_CLIENTS = 10_000;

    private final int maxRequestsPerWindow;
    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    public RateLimitFilter(@Value("${masterdocs.rate-limit.requests-per-minute:60}") int limit) {
        this.maxRequestsPerWindow = limit;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/")
                || "OPTIONS".equalsIgnoreCase(request.getMethod());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String client = clientKey(request);
        Window window = windows.compute(client, (key, existing) -> {
            long now = System.currentTimeMillis();
            if (existing == null || now - existing.startedAt >= WINDOW_MILLIS) {
                return new Window(now);
            }
            return existing;
        });

        int used = window.count.incrementAndGet();
        if (used > maxRequestsPerWindow) {
            long retryAfterSeconds =
                    Math.max(1, (WINDOW_MILLIS - (System.currentTimeMillis() - window.startedAt)) / 1000);
            log.info("Rate limit hit for {} on {}", client, request.getRequestURI());
            writeTooManyRequests(request, response, retryAfterSeconds);
            return;
        }

        response.setHeader("X-RateLimit-Limit", String.valueOf(maxRequestsPerWindow));
        response.setHeader("X-RateLimit-Remaining",
                String.valueOf(Math.max(0, maxRequestsPerWindow - used)));

        if (windows.size() > MAX_TRACKED_CLIENTS) {
            evictExpired();
        }
        chain.doFilter(request, response);
    }

    /**
     * Render terminates TLS at a proxy, so the socket address is the same for
     * every visitor. Fall back to it only when no forwarded header is present.
     */
    private String clientKey(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            int comma = forwarded.indexOf(',');
            String first = (comma > 0 ? forwarded.substring(0, comma) : forwarded).trim();
            if (!first.isEmpty()) {
                return first;
            }
        }
        String remote = request.getRemoteAddr();
        return remote == null ? "unknown" : remote;
    }

    private void evictExpired() {
        long cutoff = System.currentTimeMillis() - WINDOW_MILLIS;
        windows.entrySet().removeIf(entry -> entry.getValue().startedAt < cutoff);
    }

    private void writeTooManyRequests(HttpServletRequest request, HttpServletResponse response,
                                      long retryAfterSeconds) throws IOException {
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfterSeconds));
        // Written by hand: a servlet filter runs outside @RestControllerAdvice,
        // but the body must still match the ApiError contract.
        response.getWriter().write(String.format(
                "{\"status\":429,\"code\":\"RATE_LIMITED\",\"message\":"
                        + "\"Too many requests. Try again in %d seconds.\","
                        + "\"path\":\"%s\",\"timestamp\":\"%s\"}",
                retryAfterSeconds, request.getRequestURI(), Instant.now()));
    }

    private static final class Window {
        private final long startedAt;
        private final AtomicInteger count = new AtomicInteger();

        private Window(long startedAt) {
            this.startedAt = startedAt;
        }
    }
}
