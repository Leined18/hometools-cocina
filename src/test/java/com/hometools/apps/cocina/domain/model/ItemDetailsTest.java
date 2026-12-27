package com.hometools.apps.cocina.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class ItemDetailsTest {

    @Test
    void normalizesTextsAndTurnsBlanksIntoNull() {
        ItemDetails details = new ItemDetails("  Taladro azul  ", "\tHerramientas\n", "  ", "", null);

        assertThat(details.name()).isEqualTo("Taladro azul");
        assertThat(details.category()).isEqualTo("Herramientas");
        assertThat(details.notes()).isNull();
        assertThat(details.description()).isNull();
    }

    @Test
    void requiresAName() {
        assertThatThrownBy(() -> new ItemDetails("   ", null, null, null, null))
                .isInstanceOfSatisfying(
                        DomainValidationException.class,
                        e -> assertThat(e.field()).isEqualTo("name"));
    }

    @Test
    void rejectsTextsAboveTheirLimit() {
        String tooLong = "x".repeat(ItemDetails.NAME_MAX + 1);

        assertThatThrownBy(() -> new ItemDetails(tooLong, null, null, null, null))
                .isInstanceOf(DomainValidationException.class)
                .hasMessageContaining("255");
    }
}
