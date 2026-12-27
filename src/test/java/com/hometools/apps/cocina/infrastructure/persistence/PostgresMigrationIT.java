package com.hometools.apps.cocina.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.hometools.apps.cocina.domain.model.Item;
import com.hometools.apps.cocina.domain.model.ItemDetails;
import com.hometools.apps.cocina.domain.model.ItemSearch;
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
@Import(ItemRepositoryAdapter.class)
@Testcontainers(disabledWithoutDocker = true)
class PostgresMigrationIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres =
            new PostgreSQLContainer(DockerImageName.parse("public.ecr.aws/docker/library/postgres:16-alpine")
                    .asCompatibleSubstituteFor("postgres"));

    @Autowired
    private ItemRepositoryAdapter adapter;

    @Test
    void migratesAndSearchesOnPostgres() {
        adapter.save(Item.create(
                new ItemDetails("Taladro azul", "Herramientas", null, null, null),
                Instant.parse("2026-12-16T10:00:00Z"),
                "ana"));

        ItemSearch search = new ItemSearch("taladro", "herramientas", 0, 10);
        assertThat(adapter.search(search, "ana").totalItems()).isEqualTo(1);
        assertThat(adapter.search(search, null).totalItems()).isEqualTo(1);
        assertThat(adapter.search(search, "luis").totalItems()).isZero();
        // Con dueño y sin él: PostgreSQL tiene que saber el tipo del parámetro aunque sea nulo.
        assertThat(adapter.findCategories("ana")).containsExactly("Herramientas");
        assertThat(adapter.findCategories(null)).containsExactly("Herramientas");
    }
}
