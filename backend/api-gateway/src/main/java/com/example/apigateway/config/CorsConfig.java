package com.example.apigateway.config;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

import java.util.Arrays;
import java.util.List;

@Configuration
public class CorsConfig {

    private static final String DEFAULT_ALLOWED_ORIGINS =
            "http://localhost:5171,http://localhost:5172,http://localhost:5173,"
            + "http://127.0.0.1:5171,http://127.0.0.1:5172,http://127.0.0.1:5173";

    private final String allowedOriginsRaw;

    public CorsConfig() {
        this(DEFAULT_ALLOWED_ORIGINS);
    }

    @Autowired
    public CorsConfig(@Value("${cors.allowed-origins:" + DEFAULT_ALLOWED_ORIGINS + "}") String allowedOriginsRaw) {
        this.allowedOriginsRaw = (allowedOriginsRaw == null || allowedOriginsRaw.isBlank())
                ? DEFAULT_ALLOWED_ORIGINS
                : allowedOriginsRaw;
    }

    @Bean
    public CorsFilter corsFilter() {
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        CorsConfiguration config = new CorsConfiguration();

        List<String> origins = Arrays.stream(allowedOriginsRaw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty() && !"*".equals(s))
                .toList();

        config.setAllowedOriginPatterns(origins);
        config.setAllowedHeaders(Arrays.asList("Origin", "Content-Type", "Accept", "Authorization", "X-Requested-With"));
        config.setExposedHeaders(Arrays.asList("Authorization", "Content-Disposition"));
        config.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"));
        config.setAllowCredentials(true);

        source.registerCorsConfiguration("/**", config);

        return new CorsFilter(source);
    }
}
