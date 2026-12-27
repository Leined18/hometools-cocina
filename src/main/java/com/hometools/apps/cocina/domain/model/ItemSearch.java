package com.hometools.apps.cocina.domain.model;

/**
 * Criterios de búsqueda en el catálogo.
 *
 * @param text           texto libre que se busca en nombre, notas y categoría (opcional)
 * @param category categoría exacta, sin distinguir mayúsculas (opcional)
 * @param page           página empezando en 0
 * @param size           tamaño de página, entre 1 y {@link #MAX_SIZE}
 */
public record ItemSearch(String text, String category, int page, int size) {

    public static final int DEFAULT_SIZE = 20;
    public static final int MAX_SIZE = 100;

    public ItemSearch {
        text = blankToNull(text);
        category = blankToNull(category);
        if (page < 0) {
            throw new DomainValidationException("page", "La página no puede ser negativa");
        }
        if (size < 1 || size > MAX_SIZE) {
            throw new DomainValidationException("size", "El tamaño de página debe estar entre 1 y " + MAX_SIZE);
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
