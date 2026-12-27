package com.hometools.apps.cocina.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class ItemSearchTest {

    @Test
    void blankFiltersMeanNoFilter() {
        ItemSearch search = new ItemSearch("  ", "", 0, 20);

        assertThat(search.text()).isNull();
        assertThat(search.category()).isNull();
    }

    @Test
    void limitsPageSize() {
        assertThatThrownBy(() -> new ItemSearch(null, null, 0, ItemSearch.MAX_SIZE + 1))
                .isInstanceOf(DomainValidationException.class);
        assertThatThrownBy(() -> new ItemSearch(null, null, 0, 0)).isInstanceOf(DomainValidationException.class);
        assertThatThrownBy(() -> new ItemSearch(null, null, -1, 10)).isInstanceOf(DomainValidationException.class);
    }

    @Test
    void computesTotalPages() {
        assertThat(new Page<>(java.util.List.of(), 0, 20, 41).totalPages()).isEqualTo(3);
        assertThat(new Page<>(java.util.List.of(), 0, 20, 0).totalPages()).isZero();
    }
}
