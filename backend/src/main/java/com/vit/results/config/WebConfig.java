package com.vit.results.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Web MVC configuration. The single job here is CORS for the Vite dev server.
 *
 * <p>A {@code WebMvcConfigurer} is used rather than {@code @CrossOrigin} (which would scatter the
 * origin list across every controller) or a {@code CorsFilter} bean (only required when the filter
 * must run ahead of a Spring Security chain, and there is no security chain in this application).
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final String[] allowedOrigins;

    /**
     * @param allowedOrigins comma-separated list from {@code app.cors.allowed-origins}; Spring
     *                       splits it into the array for us.
     */
    public WebConfig(@Value("${app.cors.allowed-origins}") String[] allowedOrigins) {
        this.allowedOrigins = allowedOrigins.clone();
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins(allowedOrigins)
                // CorsConfiguration.DEFAULT_PERMIT_METHODS is only GET, HEAD and POST. Leaving
                // this call out lets every GET through while silently failing the preflight for
                // PUT and DELETE, which the browser reports as an opaque CORS error.
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                // POST /api/results returns the new id in Location; unexposed response headers
                // are invisible to fetch() on a cross-origin call.
                .exposedHeaders("Location")
                // No cookies or Authorization header are used, and allowCredentials(true) would
                // forbid the wildcard allowedHeaders above.
                .allowCredentials(false)
                .maxAge(3600);
    }
}
