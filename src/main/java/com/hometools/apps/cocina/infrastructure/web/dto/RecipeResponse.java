package com.hometools.apps.cocina.infrastructure.web.dto;

import com.hometools.apps.cocina.domain.model.Ingredient;
import com.hometools.apps.cocina.domain.model.Meal;
import com.hometools.apps.cocina.domain.model.Recipe;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import java.util.UUID;

/** Una receta. No dice de quién es: solo si es de quien pregunta. */
public record RecipeResponse(
        UUID id,
        String name,
        Meal meal,
        int minutes,
        int servings,
        String notes,
        List<Ingredient> ingredients,
        List<String> steps,

        @Schema(description = "La has creado tú y puedes cambiarla")
        boolean mine,

        @Schema(description = "La has guardado") boolean saved,
        long version) {

    public static RecipeResponse from(Recipe recipe, boolean saved) {
        var d = recipe.details();
        return new RecipeResponse(
                recipe.id().value(),
                d.name(),
                d.meal(),
                d.minutes(),
                d.servings(),
                d.notes(),
                d.ingredients(),
                d.steps(),
                !recipe.isIncluded(),
                saved,
                recipe.version());
    }
}
