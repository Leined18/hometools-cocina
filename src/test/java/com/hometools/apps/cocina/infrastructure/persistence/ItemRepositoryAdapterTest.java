package com.hometools.apps.cocina.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.hometools.apps.cocina.application.exception.StaleVersionException;
import com.hometools.apps.cocina.domain.model.Item;
import com.hometools.apps.cocina.domain.model.ItemDetails;
import com.hometools.apps.cocina.domain.model.ItemSearch;
import com.hometools.apps.cocina.domain.model.Page;
import java.time.Instant;
import java.util.List;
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
@Import(ItemRepositoryAdapter.class)
class ItemRepositoryAdapterTest {

    private static final Instant T0 = Instant.parse("2026-12-16T10:00:00Z");

    @Autowired
    private ItemRepositoryAdapter adapter;

    @Test
    void savesAndReadsBackEveryField() {
        Item saved = adapter.save(
                item("ana", new ItemDetails("Taladro azul", "Herramientas", "En el garaje", "Descripción", "Manual")));

        Item read = adapter.findById(saved.id()).orElseThrow();

        assertThat(read.details()).isEqualTo(saved.details());
        assertThat(read.createdBy()).isEqualTo("ana");
        assertThat(read.createdAt()).isEqualTo(T0);
    }

    @Test
    void searchesIgnoringCaseAccentsAndWordOrder() {
        adapter.save(item("ana", "Escalera", "Garaje"));
        adapter.save(item("ana", "Sartén de hierro", "Cocina"));
        adapter.save(item("ana", "Tapa de sartén", "cocina"));

        assertThat(names(search("hierro SARTEN", null, "ana"))).containsExactly("Sartén de hierro");
        assertThat(names(search(null, "COCINA", "ana"))).containsExactly("Sartén de hierro", "Tapa de sartén");
    }

    @Test
    void paginatesByName() {
        for (String name : List.of("D", "a", "C", "b")) {
            adapter.save(item("ana", name, null));
        }

        Page<Item> secondPage = adapter.search(new ItemSearch(null, null, 1, 3), "ana");

        assertThat(names(secondPage)).containsExactly("D");
        assertThat(secondPage.totalItems()).isEqualTo(4);
        assertThat(secondPage.totalPages()).isEqualTo(2);
    }

    @Test
    void separatesOwnersUnlessNoneIsGiven() {
        adapter.save(item("ana", "Diario", "Papeles"));
        adapter.save(item("luis", "Agenda", "Oficina"));

        assertThat(names(search(null, null, "ana"))).containsExactly("Diario");
        assertThat(adapter.findCategories("ana")).containsExactly("Papeles");
        assertThat(adapter.findAll("luis")).hasSize(1);
        assertThat(names(search(null, null, null))).containsExactly("Agenda", "Diario");
        assertThat(adapter.findCategories(null)).containsExactly("Oficina", "Papeles");
    }

    @Test
    void treatsLikeWildcardsInUserTextLiterally() {
        adapter.save(item("ana", "100% algodón", null));
        adapter.save(item("ana", "1000 clavos", null));

        assertThat(names(search("100%", null, "ana"))).containsExactly("100% algodón");
        assertThat(names(search("_", null, "ana"))).isEmpty();
    }

    @Test
    void incrementsVersionAndRejectsStaleWrites() {
        Item saved = adapter.save(item("ana", "A", null));
        Item stale = adapter.findById(saved.id()).orElseThrow();

        Item fresh = adapter.findById(saved.id()).orElseThrow();
        fresh.update(new ItemDetails("A editado", null, null, null, null), T0.plusSeconds(60), "ana");
        assertThat(adapter.save(fresh).version()).isEqualTo(saved.version() + 1);

        stale.update(new ItemDetails("A pisado", null, null, null, null), T0.plusSeconds(90), "ana");
        assertThatThrownBy(() -> adapter.save(stale)).isInstanceOf(StaleVersionException.class);
    }

    @Test
    void deletes() {
        Item saved = adapter.save(item("ana", "A", null));

        adapter.delete(saved.id());

        assertThat(adapter.findById(saved.id())).isEmpty();
    }

    private Page<Item> search(String text, String category, String owner) {
        return adapter.search(new ItemSearch(text, category, 0, 20), owner);
    }

    private static Item item(String owner, String name, String category) {
        return item(owner, new ItemDetails(name, category, null, null, null));
    }

    private static Item item(String owner, ItemDetails details) {
        return Item.create(details, T0, owner);
    }

    private static List<String> names(Page<Item> page) {
        return page.items().stream().map(item -> item.details().name()).toList();
    }
}
