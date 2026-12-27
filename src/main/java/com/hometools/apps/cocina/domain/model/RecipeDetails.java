package com.hometools.apps.cocina.domain.model;

import java.util.List;

/** Lo que dice una receta, ya normalizado y validado. */
public record RecipeDetails(
        String name,
        Meal meal,
        int minutes,
        int servings,
        String notes,
        List<Ingredient> ingredients,
        List<String> steps) {

    public static final int NAME_MAX = 120;
    public static final int NOTES_MAX = 500;
    public static final int STEP_MAX = 500;
    public static final int LIST_MAX = 40;
    public static final int MINUTES_MAX = 1440;
    public static final int SERVINGS_MAX = 50;

    public RecipeDetails {
        name = Text.checkLength("name", Text.normalize(name), NAME_MAX);
        if (name == null) {
            throw new DomainValidationException("name", "El nombre es obligatorio");
        }
        if (meal == null) {
            throw new DomainValidationException("meal", "Elige para qué momento del día es");
        }
        checkRange("minutes", minutes, MINUTES_MAX);
        checkRange("servings", servings, SERVINGS_MAX);
        notes = Text.checkLength("notes", Text.normalize(notes), NOTES_MAX);
        ingredients = List.copyOf(checkList("ingredients", ingredients, "Añade al menos un ingrediente"));
        steps = checkList("steps", steps, "Añade al menos un paso").stream()
                .map(RecipeDetails::step)
                .toList();
    }

    private static String step(String value) {
        String step = Text.checkLength("steps", Text.normalize(value), STEP_MAX);
        if (step == null) {
            throw new DomainValidationException("steps", "No dejes pasos vacíos");
        }
        return step;
    }

    private static void checkRange(String field, int value, int max) {
        if (value < 1 || value > max) {
            throw new DomainValidationException(field, "Debe estar entre 1 y " + max);
        }
    }

    private static <T> List<T> checkList(String field, List<T> values, String empty) {
        if (values == null || values.isEmpty()) {
            throw new DomainValidationException(field, empty);
        }
        if (values.size() > LIST_MAX) {
            throw new DomainValidationException(field, "Admite como máximo " + LIST_MAX);
        }
        return values;
    }
}
