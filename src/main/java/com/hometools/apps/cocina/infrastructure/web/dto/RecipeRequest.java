package com.hometools.apps.cocina.infrastructure.web.dto;

import com.hometools.apps.cocina.domain.model.Ingredient;
import com.hometools.apps.cocina.domain.model.Meal;
import com.hometools.apps.cocina.domain.model.MeasureUnit;
import com.hometools.apps.cocina.domain.model.RecipeDetails;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

@Schema(description = "Datos de una receta para crearla o modificarla")
public record RecipeRequest(
        @Schema(example = "Lentejas de la abuela") @NotBlank @Size(max = RecipeDetails.NAME_MAX)
        String name,

        @NotNull Meal meal,

        @Schema(description = "Tiempo total", example = "45") @NotNull
        Integer minutes,

        @Schema(description = "Para cuántas personas", example = "4") @NotNull
        Integer servings,

        @Size(max = RecipeDetails.NOTES_MAX) String notes,

        @NotNull @Size(max = RecipeDetails.LIST_MAX) List<@NotNull IngredientDto> ingredients,

        @Schema(description = "En orden") @NotNull @Size(max = RecipeDetails.LIST_MAX)
        List<@NotNull String> steps) {

    public record IngredientDto(
            @Schema(example = "Lentejas") String name,

            @Schema(description = "Para todas las raciones. Sin ella, es al gusto", example = "300")
            Integer quantity,

            MeasureUnit unit) {}

    public RecipeDetails toDetails() {
        return new RecipeDetails(
                name,
                meal,
                minutes,
                servings,
                notes,
                ingredients.stream()
                        .map(i -> new Ingredient(i.name(), i.quantity(), i.unit()))
                        .toList(),
                steps);
    }
}
