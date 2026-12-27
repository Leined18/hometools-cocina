package com.hometools.apps.cocina.infrastructure.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

class SecurityConfigTest {

    @Test
    void mapsKnownRolesFromTheClaimAndIgnoresTheRest() {
        Jwt jwt = jwt("permissions", List.of("hogar ", "ROLE_HOGAR", "read:items", "ADMIN"));

        assertThat(SecurityConfig.rolesFrom(jwt, "permissions"))
                .extracting(GrantedAuthority::getAuthority)
                .containsExactly("ROLE_HOGAR", "ROLE_ADMIN");
    }

    @Test
    void refusesToStartWithRolesThatDoNotExist() {
        assertThat(SecurityConfig.roles(List.of("ADMIN", "THERAPIST"))).containsExactly("ADMIN", "THERAPIST");
        assertThatThrownBy(() -> SecurityConfig.roles(List.of("TERAPEUTA"))).hasMessageContaining("TERAPEUTA");
        assertThatThrownBy(() -> SecurityConfig.roles(List.of())).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void acceptsASingleStringClaimAndToleratesAMissingOne() {
        assertThat(SecurityConfig.rolesFrom(jwt("permissions", "HOGAR"), "permissions"))
                .extracting(GrantedAuthority::getAuthority)
                .containsExactly("ROLE_HOGAR");
        assertThat(SecurityConfig.rolesFrom(jwt("other", "HOGAR"), "permissions"))
                .isEmpty();
    }

    @Test
    void validatesTheAudience() {
        var validator = SecurityConfig.audienceValidator("https://health-tools-api");

        assertThat(validator
                        .validate(jwtWithAudience("https://health-tools-api"))
                        .hasErrors())
                .isFalse();
        assertThat(validator.validate(jwtWithAudience("https://otra-api")).hasErrors())
                .isTrue();
    }

    private static Jwt jwt(String claim, Object value) {
        return Jwt.withTokenValue("t")
                .header("alg", "RS256")
                .subject("auth0|x")
                .claim(claim, value)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .build();
    }

    private static Jwt jwtWithAudience(String audience) {
        return Jwt.withTokenValue("t")
                .header("alg", "RS256")
                .subject("auth0|x")
                .audience(List.of(audience))
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .build();
    }

    @Test
    void framesOnlyFromTheConfiguredAncestors() {
        assertThat(SecurityConfig.csp("'self' tauri://localhost"))
                .startsWith(SecurityConfig.CSP_BASE)
                .endsWith("; frame-ancestors 'self' tauri://localhost");
        assertThat(SecurityConfig.csp("  ")).endsWith("; frame-ancestors 'self'");
    }

    @Test
    void rejectsAncestorsThatWouldInjectDirectives() {
        assertThatThrownBy(() -> SecurityConfig.csp("'self'; script-src *")).isInstanceOf(IllegalStateException.class);
    }
}
