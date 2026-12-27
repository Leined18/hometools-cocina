package com.hometools.apps.cocina.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.hometools.apps.cocina.Recipes;
import com.hometools.apps.cocina.application.exception.StaleVersionException;
import com.hometools.apps.cocina.domain.model.Recipe;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

/** Prueba el adaptador contra las migraciones reales de Flyway (H2 en modo PostgreSQL). */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("h2")
@Import(RecipeRepositoryAdapter.class)
class RecipeRepositoryAdapterTest {

    private static final Instant T0 = Instant.parse("2026-12-27T10:00:00Z");

    @Autowired
    private RecipeRepositoryAdapter adapter;

    @Test
    void savesAndReadsBackEveryField() {
        Recipe saved = adapter.save(recipe("ana", "Lentejas"));

        Recipe read = adapter.findById(saved.id()).orElseThrow();

        assertThat(read.details()).isEqualTo(Recipes.named("Lentejas"));
        assertThat(read.owner()).isEqualTo("ana");
        assertThat(read.createdAt()).isEqualTo(T0);
    }

    @Test
    void separatesOwners() {
        adapter.save(recipe("ana", "Sopa"));
        adapter.save(recipe("ana", "Caldo"));
        adapter.save(recipe("luis", "Arroz"));

        assertThat(adapter.findByOwner("ana"))
                .extracting(r -> r.details().name())
                .containsExactly("Caldo", "Sopa");
        assertThat(adapter.countByOwner("luis")).isEqualTo(1);
    }

    @Test
    void rejectsStaleWrites() {
        Recipe saved = adapter.save(recipe("ana", "Sopa"));
        Recipe stale = adapter.findById(saved.id()).orElseThrow();
        Recipe fresh = adapter.findById(saved.id()).orElseThrow();
        fresh.update(Recipes.named("Sopa de ajo"), T0.plusSeconds(60));
        assertThat(adapter.save(fresh).version()).isEqualTo(saved.version() + 1);

        stale.update(Recipes.named("Pisada"), T0.plusSeconds(90));
        assertThatThrownBy(() -> adapter.save(stale)).isInstanceOf(StaleVersionException.class);
    }

    @Test
    void deletingARecipeAlsoForgetsWhoSavedIt() {
        Recipe saved = adapter.save(recipe("ana", "Sopa"));
        adapter.markSaved("ana", saved.id());
        adapter.markSaved("ana", saved.id());
        assertThat(adapter.findSaved("ana")).containsExactly(saved.id());

        adapter.delete(saved.id());

        assertThat(adapter.findById(saved.id())).isEmpty();
        assertThat(adapter.findSaved("ana")).isEmpty();
        // Quitar lo que no está no es un error.
        adapter.unmarkSaved("ana", saved.id());
    }

    private static Recipe recipe(String owner, String name) {
        return Recipe.create(Recipes.named(name), T0, owner);
    }
}
