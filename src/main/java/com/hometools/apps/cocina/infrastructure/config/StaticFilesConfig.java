package com.hometools.apps.cocina.infrastructure.config;

import java.time.Duration;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Caché de la interfaz. Los archivos que genera Angular llevan un hash en el nombre: si cambia el contenido, cambia el
 * nombre, así que el navegador puede guardarlos para siempre. El resto (index.html, icono) se pide en cada visita
 * (spring.web.resources.cache, en application.yml). Sin esto, Spring Security los marca como «no-store» y la app
 * entera se descarga cada vez que se abre.
 */
@Configuration
class StaticFilesConfig implements WebMvcConfigurer {

    private static final String STATIC = "classpath:/static/";
    private static final CacheControl FOREVER =
            CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable();

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/*.js", "/*.css")
                .addResourceLocations(STATIC)
                .setCacheControl(FOREVER);
        registry.addResourceHandler("/media/**")
                .addResourceLocations(STATIC + "media/")
                .setCacheControl(FOREVER);
    }
}
