package com.hometools.apps.cocina.infrastructure.web;

import com.hometools.apps.cocina.domain.model.DomainValidationException;

/** ETag = versión del elemento entre comillas, p. ej. {@code "3"}. */
final class ETags {

    private ETags() {}

    static String of(long version) {
        return "\"" + version + "\"";
    }

    /** @return la versión, o {@code null} si no se envió If-Match o vale {@code *} */
    static Long parseVersion(String ifMatch) {
        if (ifMatch == null || ifMatch.isBlank() || ifMatch.strip().equals("*")) {
            return null;
        }
        String value = ifMatch.strip();
        if (value.startsWith("W/")) {
            value = value.substring(2);
        }
        value = value.replace("\"", "");
        try {
            return Long.parseLong(value);
        } catch (NumberFormatException e) {
            throw new DomainValidationException("If-Match", "La cabecera If-Match no es válida");
        }
    }
}
