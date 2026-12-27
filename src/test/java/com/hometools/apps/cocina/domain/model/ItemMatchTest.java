package com.hometools.apps.cocina.domain.model;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class ItemMatchTest {

    private static final Item VERTIGO = item("Vértigo", "Ayuda con las náuseas");

    @Test
    void ignoresAccentsPluralsAndFillerWords() {
        assertThat(ItemMatch.of(VERTIGO, SearchQuery.of("tengo VERTIGOS y nauseas", List.of())))
                .hasValueSatisfying(match -> assertThat(match.score()).isEqualTo(1.0));
    }

    @Test
    void aSynonymIsEnoughAndCountsAsOneConcept() {
        assertThat(ItemMatch.of(VERTIGO, SearchQuery.of("mareo y cansancio", List.of("mareo|vértigo"))))
                .hasValueSatisfying(match -> {
                    assertThat(match.matched()).containsExactly("vértigo");
                    assertThat(match.score()).isEqualTo(0.5);
                });
    }

    @Test
    void shortWordsMustBeWhole() {
        assertThat(ItemMatch.of(item("Pan tostado", null), SearchQuery.of("tos", List.of())))
                .isEmpty();
    }

    @Test
    void anEmptyQueryFindsNothing() {
        assertThat(ItemMatch.of(VERTIGO, SearchQuery.of("  ", List.of()))).isEmpty();
    }

    private static Item item(String name, String notes) {
        return Item.create(new ItemDetails(name, null, notes, null, null), Instant.EPOCH, "a");
    }
}
