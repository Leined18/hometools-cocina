package com.hometools.apps.cocina.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ItemSpecificationsTest {

    @Test
    void escapesLikeWildcards() {
        assertThat(ItemSpecifications.escapeLike("50%_a\\b")).isEqualTo("50\\%\\_a\\\\b");
        assertThat(ItemSpecifications.escapeLike("normal")).isEqualTo("normal");
    }
}
