package com.hometools.apps.cocina.infrastructure.book;

import static org.assertj.core.api.Assertions.assertThat;

import com.hometools.apps.cocina.domain.model.Meal;
import com.hometools.apps.cocina.domain.model.Recipe;
import java.util.List;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;

class JsonRecipeBookTest {

    private final List<Recipe> recipes = new JsonRecipeBook().recipes();

    /** El menú del día necesita dónde elegir en cada comida. */
    @Test
    void hasEnoughRecipesForEveryMeal() {
        var byMeal =
                recipes.stream().collect(Collectors.groupingBy(r -> r.details().meal(), Collectors.counting()));

        assertThat(byMeal).containsOnlyKeys(Meal.values());
        assertThat(byMeal.get(Meal.BREAKFAST)).isGreaterThanOrEqualTo(7);
        assertThat(byMeal.get(Meal.LUNCH)).isGreaterThanOrEqualTo(7);
        assertThat(byMeal.get(Meal.DINNER)).isGreaterThanOrEqualTo(7);
    }

    @Test
    void neverRepeatsAnIngredientNorAName() {
        assertThat(recipes).extracting(r -> r.details().name()).doesNotHaveDuplicates();
        assertThat(recipes)
                .allSatisfy(r -> assertThat(r.details().ingredients())
                        .extracting(i -> i.name())
                        .doesNotHaveDuplicates());
    }
}
