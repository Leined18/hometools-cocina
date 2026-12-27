package com.hometools.apps.cocina.domain.model;

/** Reglas comunes para los textos que llegan de fuera. */
final class Text {

    private Text() {}

    /** Quita espacios en los extremos; un texto vacío pasa a {@code null}. */
    static String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.strip();
        return trimmed.isEmpty() ? null : trimmed;
    }

    static String checkLength(String field, String value, int max) {
        if (value != null && value.length() > max) {
            throw new DomainValidationException(field, "Admite como máximo " + max + " caracteres");
        }
        return value;
    }
}
