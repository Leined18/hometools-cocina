package com.hometools.apps.cocina.domain.model;

import static org.assertj.core.api.Assertions.assertThat;

import com.hometools.apps.cocina.Recipes;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class RecipeMatchTest {

    private static final Recipe STEW = Recipe.create(Recipes.named("Potaje de vigilia"), Instant.EPOCH, "ana");

    @Test
    void findsByNameAndIngredientIgnoringPlurals() {
        assertThat(RecipeMatch.of(STEW, SearchQuery.of("potajes con LENTEJA", List.of())))
                .hasValueSatisfying(match -> assertThat(match.score()).isEqualTo(1.0));
    }

    @Test
    void countsOnlyWhatMatches() {
        assertThat(RecipeMatch.of(STEW, SearchQuery.of("lentejas chorizo", List.of())))
                .hasValueSatisfying(match -> assertThat(match.score()).isEqualTo(0.5));
        assertThat(RecipeMatch.of(STEW, SearchQuery.of("chorizo", List.of()))).isEmpty();
        assertThat(RecipeMatch.of(STEW, SearchQuery.of("  ", List.of()))).isEmpty();
    }
}
