package com.hometools.apps.cocina.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.hometools.apps.cocina.application.command.ItemData;
import com.hometools.apps.cocina.application.exception.ItemNotFoundException;
import com.hometools.apps.cocina.application.exception.StaleVersionException;
import com.hometools.apps.cocina.domain.model.CatalogRules;
import com.hometools.apps.cocina.domain.model.DomainValidationException;
import com.hometools.apps.cocina.domain.model.Item;
import com.hometools.apps.cocina.domain.model.ItemId;
import com.hometools.apps.cocina.domain.model.ItemSearch;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;

class ItemServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-16T21:00:00Z");
    private static final String ANA = "auth0|ana";
    private static final String LUIS = "auth0|luis";

    private final InMemoryItemRepository repository = new InMemoryItemRepository();
    private final ItemService personal = service(new CatalogRules(false, false));
    private final ItemService shared = service(new CatalogRules(true, true));

    @Test
    void createsAnItemWithAuditData() {
        Item item = personal.create(data("Taladro azul"), ANA);

        assertThat(item.details().name()).isEqualTo("Taladro azul");
        assertThat(item.createdAt()).isEqualTo(NOW);
        assertThat(item.createdBy()).isEqualTo(ANA);
        assertThat(repository.findById(item.id())).isPresent();
    }

    @Test
    void inAPersonalCatalogOtherPeoplesItemsDoNotExist() {
        Item anas = personal.create(data("Diario"), ANA);
        personal.create(data("Agenda"), LUIS);

        assertThat(personal.search(new ItemSearch(null, null, 0, 20), LUIS).items())
                .extracting(item -> item.details().name())
                .containsExactly("Agenda");
        assertThat(personal.findMatches("diario", List.of(), 5, LUIS)).isEmpty();
        assertThatThrownBy(() -> personal.get(anas.id(), LUIS)).isInstanceOf(ItemNotFoundException.class);
        assertThatThrownBy(() -> personal.update(anas.id(), data("Robado"), null, LUIS))
                .isInstanceOf(ItemNotFoundException.class);
        assertThatThrownBy(() -> personal.delete(anas.id(), LUIS)).isInstanceOf(ItemNotFoundException.class);
        assertThat(personal.get(anas.id(), ANA).details().name()).isEqualTo("Diario");
    }

    @Test
    void inASharedCatalogEveryoneWorksOnTheSameItems() {
        Item item = shared.create(withSource("Infusión de tila"), ANA);

        Item updated = shared.update(item.id(), withSource("Infusión de melisa"), 0L, LUIS);

        assertThat(updated.createdBy()).isEqualTo(ANA);
        assertThat(updated.updatedBy()).isEqualTo(LUIS);
        assertThat(shared.findMatches("melisa", List.of(), 5, LUIS)).hasSize(1);
    }

    @Test
    void asksForTheSourceOnlyWhereItIsRequired() {
        assertThatThrownBy(() -> shared.create(data("Sin fuente"), ANA))
                .isInstanceOfSatisfying(
                        DomainValidationException.class,
                        e -> assertThat(e.field()).isEqualTo("source"));
        assertThat(personal.create(data("Sin fuente"), ANA).details().source()).isNull();
    }

    @Test
    void detectsAStaleVersion() {
        Item item = personal.create(data("Uno"), ANA);

        assertThatThrownBy(() -> personal.update(item.id(), data("Uno bis"), 3L, ANA))
                .isInstanceOf(StaleVersionException.class);
    }

    @Test
    void deletesAndThenFailsAsUnknown() {
        ItemId id = personal.create(data("Uno"), ANA).id();

        personal.delete(id, ANA);

        assertThatThrownBy(() -> personal.get(id, ANA)).isInstanceOf(ItemNotFoundException.class);
    }

    @Test
    void sortsMatchesByRelevanceAndLimitsThem() {
        personal.create(data("Taladro"), ANA);
        personal.create(data("Taladro azul"), ANA);

        assertThat(personal.findMatches("taladros azules", List.of(), 1, ANA))
                .singleElement()
                .satisfies(match -> {
                    assertThat(match.item().details().name()).isEqualTo("Taladro azul");
                    assertThat(match.score()).isEqualTo(1.0);
                });
        assertThatThrownBy(() -> personal.findMatches("taladro", List.of(), 21, ANA))
                .isInstanceOf(DomainValidationException.class);
    }

    private ItemService service(CatalogRules rules) {
        return new ItemService(repository, rules, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    private static ItemData data(String name) {
        return new ItemData(name, null, null, null, null);
    }

    private static ItemData withSource(String name) {
        return new ItemData(name, null, null, null, "Apuntes propios");
    }
}
