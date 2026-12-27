package com.hometools.apps.cocina.infrastructure.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Quién es este módulo y quién puede usarlo (module.yml).
 *
 * @param readers roles que pueden ver el contenido; {@code *} es cualquier persona con cuenta
 * @param editors roles que pueden crear, modificar y borrar
 */
@ConfigurationProperties("hometools.module")
public record ModuleProperties(
        String id,
        String name,
        String description,
        String category,
        String icon,
        String family,
        List<String> readers,
        List<String> editors) {

    boolean openToAnyAccount() {
        return readers.contains("*");
    }
}
