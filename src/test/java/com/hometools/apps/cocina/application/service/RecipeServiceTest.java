package com.hometools.apps.cocina.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.hometools.apps.cocina.Recipes;
import com.hometools.apps.cocina.application.exception.IncludedRecipeException;
import com.hometools.apps.cocina.application.exception.RecipeNotFoundException;
import com.hometools.apps.cocina.application.exception.StaleVersionException;
import com.hometools.apps.cocina.domain.model.DomainValidationException;
import com.hometools.apps.cocina.domain.model.Recipe;
import com.hometools.apps.cocina.domain.model.RecipeId;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;

class RecipeServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-27T21:00:00Z");
    private static final String ANA = "auth0|ana";
    private static final String LUIS = "auth0|luis";
    private static final Recipe PAELLA = Recipe.included(RecipeId.newId(), Recipes.named("Paella"));

    private final InMemoryRecipeRepository repository = new InMemoryRecipeRepository();
    private final RecipeService service =
            new RecipeService(repository, () -> List.of(PAELLA), Clock.fixed(NOW, ZoneOffset.UTC));

    @Test
    void everyoneSeesTheIncludedRecipesAndOnlyTheirOwn() {
        Recipe anas = service.create(Recipes.named("Ñoquis"), ANA);
        service.create(Recipes.named("Zarangollo"), LUIS);

        assertThat(service.list(ANA)).extracting(r -> r.details().name()).containsExactly("Ñoquis", "Paella");
        assertThat(service.findMatches("noquis", List.of(), 5, LUIS)).isEmpty();
        assertThatThrownBy(() -> service.get(anas.id(), LUIS)).isInstanceOf(RecipeNotFoundException.class);
        assertThatThrownBy(() -> service.update(anas.id(), Recipes.named("Robada"), null, LUIS))
                .isInstanceOf(RecipeNotFoundException.class);
        assertThatThrownBy(() -> service.delete(anas.id(), LUIS)).isInstanceOf(RecipeNotFoundException.class);
        assertThatThrownBy(() -> service.save(anas.id(), LUIS)).isInstanceOf(RecipeNotFoundException.class);
    }

    @Test
    void nobodyChangesTheIncludedRecipes() {
        assertThatThrownBy(() -> service.update(PAELLA.id(), Recipes.named("Otra"), null, ANA))
                .isInstanceOf(IncludedRecipeException.class);
        assertThatThrownBy(() -> service.delete(PAELLA.id(), ANA)).isInstanceOf(IncludedRecipeException.class);
    }

    @Test
    void updatesOnlyTheVersionThatWasOpen() {
        Recipe recipe = service.create(Recipes.named("Sopa"), ANA);

        assertThatThrownBy(() -> service.update(recipe.id(), Recipes.named("Caldo"), 7L, ANA))
                .isInstanceOf(StaleVersionException.class);
        assertThat(service.update(recipe.id(), Recipes.named("Caldo"), 0L, ANA)
                        .details()
                        .name())
                .isEqualTo("Caldo");
    }

    @Test
    void eachPersonSavesTheirFavourites() {
        service.save(PAELLA.id(), ANA);
        service.save(PAELLA.id(), ANA);

        assertThat(service.saved(ANA)).containsExactly(PAELLA.id());
        assertThat(service.saved(LUIS)).isEmpty();

        service.unsave(PAELLA.id(), ANA);
        assertThat(service.saved(ANA)).isEmpty();
    }

    @Test
    void limitsHowManyRecipesAPersonKeeps() {
        for (int i = 0; i < RecipeService.MAX_OWN; i++) {
            service.create(Recipes.named("Receta " + i), ANA);
        }

        assertThatThrownBy(() -> service.create(Recipes.named("Una más"), ANA))
                .isInstanceOf(DomainValidationException.class);
        assertThatThrownBy(() -> service.findMatches("sopa", List.of(), 21, ANA))
                .isInstanceOf(DomainValidationException.class);
    }
}
