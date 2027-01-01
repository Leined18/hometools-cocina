package com.hometools.apps.cocina.infrastructure.config;

import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.server.context.WebServerApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.authorization.AuthenticatedAuthorizationManager;
import org.springframework.security.authorization.AuthorityAuthorizationManager;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.web.context.support.WebApplicationContextUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Resource server sin estado: valida el JWT de Auth0 (emisor, audiencia, RS256) y lee los roles del claim
 * configurado. Quién puede leer y editar se elige en module.yml.
 */
@Configuration
class SecurityConfig {

    static final Set<String> KNOWN_ROLES = Set.of("ADMIN", "THERAPIST", "CLIENT", "VIEWER", "HOGAR");

    private static final String[] PUBLIC_FILES = {
        "/", "/index.html", "/favicon.ico", "/app.webmanifest", "/icons/**", "/*.js", "/*.css", "/media/**", "/manifest"
    };

    /** CSP sin frame-ancestors: quién puede abrir la app en un iframe se configura aparte (csp(...)). */
    static final String CSP_BASE = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
            + "img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://*.auth0.com; "
            + "frame-src https://*.auth0.com; object-src 'none'; base-uri 'self'; form-action 'self'";

    /**
     * CSP completa. frame-ancestors sustituye a X-Frame-Options (que no admite varios orígenes): por defecto el
     * propio origen (portal web) y las apps instaladas que llevan el portal dentro (ADR-004 del paraguas).
     */
    static String csp(String frameAncestors) {
        String ancestors = frameAncestors == null || frameAncestors.isBlank() ? "'self'" : frameAncestors.strip();
        if (ancestors.contains(";") || ancestors.contains(",")) {
            throw new IllegalStateException("hometools.web.frame-ancestors no puede contener ';' ni ','");
        }
        return CSP_BASE + "; frame-ancestors " + ancestors;
    }

    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            Converter<Jwt, AbstractAuthenticationToken> jwtAuthenticationConverter,
            CorsConfigurationSource cors,
            ModuleProperties module,
            @Value("${hometools.web.frame-ancestors}") String frameAncestors)
            throws Exception {
        AuthorizationManager<RequestAuthorizationContext> readers = module.openToAnyAccount()
                ? AuthenticatedAuthorizationManager.authenticated()
                : AuthorityAuthorizationManager.hasAnyRole(roles(module.readers()));
        http.csrf(csrf -> csrf.disable())
                .cors(c -> c.configurationSource(cors))
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .headers(h -> h.contentSecurityPolicy(csp -> csp.policyDirectives(csp(frameAncestors)))
                        .frameOptions(f -> f.disable()))
                .authorizeHttpRequests(auth -> auth
                        // UI estática, manifiesto, documentación y health: públicos
                        .requestMatchers(HttpMethod.GET, PUBLIC_FILES)
                        .permitAll()
                        .requestMatchers(HttpMethod.HEAD, PUBLIC_FILES)
                        .permitAll()
                        .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html")
                        .permitAll()
                        // Puerto de gestión (interno, sin publicar): salud y métricas para Docker y Prometheus.
                        .requestMatchers(SecurityConfig::isManagementServer)
                        .permitAll()
                        // Si alguien junta los puertos, en el público solo queda la salud.
                        .requestMatchers("/actuator/health", "/actuator/health/**")
                        .permitAll()
                        .requestMatchers("/actuator/**")
                        .denyAll()
                        .requestMatchers("/error")
                        .permitAll()
                        // API: leer, los lectores; el resto de métodos, los editores.
                        .requestMatchers(HttpMethod.GET, "/api/v1/**", "/search")
                        .access(readers)
                        .requestMatchers("/api/v1/**")
                        .hasAnyRole(roles(module.editors()))
                        .anyRequest()
                        .denyAll())
                .oauth2ResourceServer(o -> o.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter)));
        return http.build();
    }

    /** Un rol mal escrito en module.yml dejaría fuera a todo el mundo sin explicación: mejor no arrancar. */
    static String[] roles(List<String> names) {
        if (names.isEmpty() || !KNOWN_ROLES.containsAll(names)) {
            throw new IllegalStateException("Roles no válidos en module.yml: " + names + ". Existen " + KNOWN_ROLES);
        }
        return names.toArray(String[]::new);
    }

    /** ¿Llega la petición al servidor de gestión (management.server.port) y no al público? */
    static boolean isManagementServer(HttpServletRequest request) {
        WebApplicationContext context =
                WebApplicationContextUtils.getWebApplicationContext(request.getServletContext());
        return WebServerApplicationContext.hasServerNamespace(context, "management");
    }

    @Bean
    JwtDecoder jwtDecoder(
            @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}") String issuer,
            @Value("${hometools.security.audience}") String audience,
            @Value("${hometools.security.jwk-set-uri:}") String jwkSetUri) {
        if (audience.isBlank()) {
            throw new IllegalStateException("hometools.security.audience debe estar configurado");
        }
        URI issuerUri = URI.create(issuer.strip());
        if (!"https".equalsIgnoreCase(issuerUri.getScheme()) || issuerUri.getHost() == null) {
            throw new IllegalStateException("El emisor de Auth0 debe ser una URL https");
        }
        String normalized = issuerUri.toString().endsWith("/") ? issuerUri.toString() : issuerUri + "/";
        // Por defecto, las claves públicas de Auth0. Se puede apuntar a otra copia (red interna, pruebas locales);
        // el emisor y la audiencia se siguen validando igual.
        String keys = jwkSetUri.isBlank() ? normalized + ".well-known/jwks.json" : jwkSetUri.strip();
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(keys)
                .jwsAlgorithm(SignatureAlgorithm.RS256)
                .build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(normalized), audienceValidator(audience)));
        return decoder;
    }

    static OAuth2TokenValidator<Jwt> audienceValidator(String audience) {
        return jwt -> jwt.getAudience().contains(audience)
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Audiencia no permitida", null));
    }

    @Bean
    Converter<Jwt, AbstractAuthenticationToken> jwtAuthenticationConverter(
            @Value("${hometools.security.roles-claim}") String rolesClaim) {
        return jwt -> new JwtAuthenticationToken(jwt, rolesFrom(jwt, rolesClaim), jwt.getSubject());
    }

    static Collection<GrantedAuthority> rolesFrom(Jwt jwt, String claimName) {
        Object claim = jwt.getClaims().get(claimName);
        Stream<?> values = claim instanceof Collection<?> c
                ? c.stream()
                : claim instanceof String s ? Stream.of(s) : Stream.empty();
        return values.filter(String.class::isInstance)
                .map(v -> ((String) v).strip().toUpperCase(Locale.ROOT))
                .map(v -> v.startsWith("ROLE_") ? v.substring(5) : v)
                .filter(KNOWN_ROLES::contains)
                .distinct()
                .map(role -> (GrantedAuthority) new SimpleGrantedAuthority("ROLE_" + role))
                .toList();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(@Value("${hometools.cors.allowed-origins}") String origins) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(Arrays.stream(origins.split(","))
                .map(String::strip)
                .filter(o -> !o.isEmpty())
                .toList());
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "If-Match"));
        config.setExposedHeaders(List.of("ETag", "Location"));
        config.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
