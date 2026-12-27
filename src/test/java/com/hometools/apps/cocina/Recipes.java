package com.hometools.apps.cocina;

import com.hometools.apps.cocina.domain.model.Ingredient;
import com.hometools.apps.cocina.domain.model.Meal;
import com.hometools.apps.cocina.domain.model.MeasureUnit;
import com.hometools.apps.cocina.domain.model.RecipeDetails;
import java.util.List;

/** Recetas de ejemplo para las pruebas. */
public final class Recipes {

    private Recipes() {}

    public static RecipeDetails named(String name) {
        return new RecipeDetails(
                name,
                Meal.LUNCH,
                30,
                4,
                "Mejor de un día para otro",
                List.of(new Ingredient("Lentejas", 300, MeasureUnit.GRAM), new Ingredient("Sal", null, null)),
                List.of("Cuece las lentejas.", "Prueba de sal."));
    }
}
