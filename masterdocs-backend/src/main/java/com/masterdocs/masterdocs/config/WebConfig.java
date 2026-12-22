package com.masterdocs.masterdocs.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins(
                    "http://localhost:5173",
                    "https://docs.cheptoyek.com",
                    "https://masterdocs.onrender.com",
                    "https://masterdocs-1.onrender.com",
                    "https://masterdocs-2.onrender.com"
                )
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                // allowedHeaders covers the request; a cross-origin caller cannot
                // read any response header that is not named here. The UI falls
                // back to blob.size when these are absent, so this is additive.
                .exposedHeaders(
                    "Content-Disposition",
                    "X-Original-Size",
                    "X-Result-Size",
                    "X-Result-Note",
                    "X-RateLimit-Limit",
                    "X-RateLimit-Remaining"
                )
                .allowCredentials(true);
    }
}
