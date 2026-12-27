package com.hometools.apps.cocina.infrastructure.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.hometools.apps.cocina.domain.model.DomainValidationException;
import org.junit.jupiter.api.Test;

class ETagsTest {

    @Test
    void parsesStrongAndWeakTags() {
        assertThat(ETags.parseVersion("\"3\"")).isEqualTo(3L);
        assertThat(ETags.parseVersion("W/\"4\"")).isEqualTo(4L);
        assertThat(ETags.of(5)).isEqualTo("\"5\"");
    }

    @Test
    void treatsMissingOrWildcardAsNoCheck() {
        assertThat(ETags.parseVersion(null)).isNull();
        assertThat(ETags.parseVersion(" ")).isNull();
        assertThat(ETags.parseVersion("*")).isNull();
    }

    @Test
    void rejectsGarbage() {
        assertThatThrownBy(() -> ETags.parseVersion("\"abc\"")).isInstanceOf(DomainValidationException.class);
    }
}
