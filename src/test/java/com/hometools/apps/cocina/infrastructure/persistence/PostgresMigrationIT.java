package com.hometools.apps.cocina.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.hometools.apps.cocina.Recipes;
import com.hometools.apps.cocina.domain.model.Recipe;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Import;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * Las migraciones y las consultas contra un PostgreSQL real. Se salta si no hay Docker.
 * La imagen sale del espejo público de AWS porque Docker Hub falla en los runners de GitHub.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(RecipeRepositoryAdapter.class)
@Testcontainers(disabledWithoutDocker = true)
class PostgresMigrationIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres =
            new PostgreSQLContainer(DockerImageName.parse("public.ecr.aws/docker/library/postgres:16-alpine")
                    .asCompatibleSubstituteFor("postgres"));

    @Autowired
    private RecipeRepositoryAdapter adapter;

    @Test
    void migratesAndKeepsRecipesOnPostgres() {
        Recipe saved =
                adapter.save(Recipe.create(Recipes.named("Lentejas"), Instant.parse("2026-12-27T10:00:00Z"), "ana"));
        adapter.markSaved("ana", saved.id());

        assertThat(adapter.findByOwner("ana"))
                .singleElement()
                .satisfies(recipe -> assertThat(recipe.details()).isEqualTo(Recipes.named("Lentejas")));
        assertThat(adapter.findSaved("ana")).containsExactly(saved.id());
        adapter.delete(saved.id());
        assertThat(adapter.findSaved("ana")).isEmpty();
    }
}
