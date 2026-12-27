package com.hometools.apps.cocina.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

class RecipeDetailsTest {

    private static final List<Ingredient> SALT = List.of(new Ingredient(" Sal ", null, MeasureUnit.GRAM));

    @Test
    void cleansTheTexts() {
        RecipeDetails details = details("  Sopa ", 10, SALT, List.of(" Hierve el agua. "));

        assertThat(details.name()).isEqualTo("Sopa");
        assertThat(details.notes()).isNull();
        assertThat(details.steps()).containsExactly("Hierve el agua.");
        // Al gusto: sin cantidad no hay medida.
        assertThat(details.ingredients()).containsExactly(new Ingredient("Sal", null, null));
    }

    @Test
    void anAmountWithoutUnitIsCountedInPieces() {
        assertThat(new Ingredient("Huevo", 2, null).unit()).isEqualTo(MeasureUnit.UNIT);
    }

    @Test
    void rejectsWhatCannotBeCooked() {
        assertField("name", () -> details(" ", 10, SALT, List.of("Paso")));
        assertField("minutes", () -> details("Sopa", 0, SALT, List.of("Paso")));
        assertField("ingredients", () -> details("Sopa", 10, List.of(), List.of("Paso")));
        assertField("steps", () -> details("Sopa", 10, SALT, List.of()));
        assertField("steps", () -> details("Sopa", 10, SALT, List.of(" ")));
        assertField("steps", () -> details("Sopa", 10, SALT, Collections.nCopies(41, "Paso")));
        assertField("ingredients", () -> new Ingredient("Huevo", 0, MeasureUnit.UNIT));
        assertField("ingredients", () -> new Ingredient(" ", 1, MeasureUnit.UNIT));
    }

    private static void assertField(String field, org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call)
                .isInstanceOfSatisfying(
                        DomainValidationException.class,
                        e -> assertThat(e.field()).isEqualTo(field));
    }

    private static RecipeDetails details(String name, int minutes, List<Ingredient> ingredients, List<String> steps) {
        return new RecipeDetails(name, Meal.DINNER, minutes, 2, " ", ingredients, steps);
    }
}
