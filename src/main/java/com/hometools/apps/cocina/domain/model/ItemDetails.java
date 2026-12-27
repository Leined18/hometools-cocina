package com.hometools.apps.cocina.domain.model;

/**
 * Datos editables de un elemento, ya normalizados y validados.
 * Los textos vacíos se guardan como {@code null}.
 */
public record ItemDetails(String name, String category, String notes, String description, String source) {

    public static final int NAME_MAX = 255;
    public static final int CATEGORY_MAX = 255;
    public static final int NOTES_MAX = 512;
    public static final int DESCRIPTION_MAX = 2048;
    public static final int SOURCE_MAX = 255;

    public ItemDetails {
        name = Text.normalize(name);
        if (name == null) {
            throw new DomainValidationException("name", "El nombre es obligatorio");
        }
        name = Text.checkLength("name", name, NAME_MAX);
        category = Text.checkLength("category", Text.normalize(category), CATEGORY_MAX);
        notes = Text.checkLength("notes", Text.normalize(notes), NOTES_MAX);
        description = Text.checkLength("description", Text.normalize(description), DESCRIPTION_MAX);
        source = Text.checkLength("source", Text.normalize(source), SOURCE_MAX);
    }
}
