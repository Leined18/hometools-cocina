package com.hometools.apps.cocina.infrastructure.web;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.hometools.apps.cocina.infrastructure.config.ModuleProperties;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * La API completa con un catálogo personal: seguridad, validación, errores RFC 9457, persistencia (H2 + Flyway) y
 * concurrencia optimista. El catálogo compartido se prueba en SharedCatalogApiTest.
 */
@SpringBootTest(
        properties = {
            "hometools.module.readers=HOGAR",
            "hometools.module.editors=HOGAR",
            "hometools.module.catalog.shared=false",
            "hometools.module.catalog.source-required=false"
        })
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class ItemApiTest {

    private static final String BODY = """
            {"name": "%s", "category": "Herramientas", "notes": "Guardado en el garaje", "source": "Manual"}
            """;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private ModuleProperties module;

    @BeforeEach
    void emptyCatalog() {
        jdbc.update("DELETE FROM item");
    }

    @Test
    void requiresAuthenticationForTheApi() throws Exception {
        mvc.perform(get("/api/v1/items")).andExpect(status().isUnauthorized());
    }

    /** La API de Auth0 es común a VitaTools: un token válido sin el rol HOGAR no basta, ni para leer. */
    @Test
    void otherRolesOfThePlatformHaveNoAccess() throws Exception {
        for (String role : new String[] {"ADMIN", "THERAPIST", "VIEWER"}) {
            mvc.perform(get("/api/v1/items").with(user(role))).andExpect(status().isForbidden());
            mvc.perform(get("/api/v1/categories").with(user(role))).andExpect(status().isForbidden());
            mvc.perform(post("/api/v1/items")
                            .with(user(role))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(BODY.formatted("Taladro azul")))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void homeUsersRunTheWholeLifecycle() throws Exception {
        String location = mvc.perform(post("/api/v1/items")
                        .with(user("HOGAR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY.formatted("Taladro azul")))
                .andExpect(status().isCreated())
                .andExpect(header().string("ETag", "\"0\""))
                .andExpect(jsonPath("$.name").value("Taladro azul"))
                .andExpect(jsonPath("$.createdBy").doesNotExist())
                .andReturn()
                .getResponse()
                .getHeader("Location");
        String path = location.substring(location.indexOf("/api/v1/"));

        mvc.perform(get(path).with(user("HOGAR")))
                .andExpect(status().isOk())
                .andExpect(header().string("ETag", "\"0\""))
                .andExpect(jsonPath("$.category").value("Herramientas"));

        mvc.perform(put(path)
                        .with(user("HOGAR"))
                        .header("If-Match", "\"0\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY.formatted("Taladro azul (rev)")))
                .andExpect(status().isOk())
                .andExpect(header().string("ETag", "\"1\""))
                .andExpect(jsonPath("$.name").value("Taladro azul (rev)"));

        mvc.perform(put(path)
                        .with(user("HOGAR"))
                        .header("If-Match", "\"0\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY.formatted("Pisado")))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.type").value("https://hometools.org/problems/stale-version"));

        mvc.perform(get("/api/v1/items").param("q", "taladro").with(user("HOGAR")))
                .andExpect(jsonPath("$.items", hasSize(1)));
        mvc.perform(get("/api/v1/categories").with(user("HOGAR")))
                .andExpect(jsonPath("$[0]").value("Herramientas"));

        mvc.perform(delete(path).with(user("HOGAR"))).andExpect(status().isNoContent());
        mvc.perform(get(path).with(user("HOGAR")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title").value("Elemento no encontrado"))
                // Con el traceId se encuentran los logs y la traza de esta petición.
                .andExpect(jsonPath("$.traceId").value(matchesPattern("[0-9a-f]{32}")));
    }

    @Test
    void buildsLinksWithThePublicUrlWhenBehindTheGateway() throws Exception {
        String publicItems = "https://hometools.example/apps/cocina/api/v1/items/";
        mvc.perform(post("/api/v1/items")
                        .with(user("HOGAR"))
                        .header("X-Forwarded-Host", "hometools.example")
                        .header("X-Forwarded-Proto", "https")
                        .header("X-Forwarded-Prefix", "/apps/cocina")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY.formatted("Par")))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", startsWith(publicItems)));
    }

    @Test
    void returnsFieldErrorsAsProblemDetails() throws Exception {
        mvc.perform(post("/api/v1/items")
                        .with(user("HOGAR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\": \" \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(header().string("Content-Type", containsString("application/problem+json")))
                .andExpect(jsonPath("$.type").value("https://hometools.org/problems/validation"))
                .andExpect(jsonPath("$.errors.name").value("Este campo es obligatorio"));
    }

    /** Lo de otra persona responde como lo que no existe: ni siquiera se sabe que está ahí. */
    @Test
    void nobodyReachesOtherPeoplesItems() throws Exception {
        String location = mvc.perform(post("/api/v1/items")
                        .with(user("HOGAR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY.formatted("Diario")))
                .andReturn()
                .getResponse()
                .getHeader("Location");
        String path = location.substring(location.indexOf("/api/v1/"));
        JwtRequestPostProcessor neighbour = user("HOGAR", "auth0|vecino");

        mvc.perform(get(path).with(neighbour)).andExpect(status().isNotFound());
        mvc.perform(delete(path).with(neighbour)).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/items").with(neighbour)).andExpect(jsonPath("$.items", hasSize(0)));
        mvc.perform(get("/api/v1/categories").with(neighbour)).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/search").param("q", "diario").with(neighbour)).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void answersTheUniversalSearch() throws Exception {
        mvc.perform(post("/api/v1/items")
                .with(user("HOGAR"))
                .contentType(MediaType.APPLICATION_JSON)
                .content(BODY.formatted("Taladro azul")));

        mvc.perform(get("/search").param("q", "taladros").param("limit", "3").with(user("HOGAR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].module").value(module.id()))
                .andExpect(jsonPath("$[0].title").value("Taladro azul"))
                .andExpect(jsonPath("$[0].source").value("Manual"))
                .andExpect(jsonPath("$[0].link").value(matchesPattern("#elemento/[0-9a-f-]{36}")));
        mvc.perform(get("/search").param("q", "taladro")).andExpect(status().isUnauthorized());
        mvc.perform(get("/search").param("q", "taladro").with(user("VIEWER"))).andExpect(status().isForbidden());
    }

    @Test
    void paginatesAndValidatesPageSize() throws Exception {
        for (int i = 1; i <= 3; i++) {
            mvc.perform(post("/api/v1/items")
                    .with(user("HOGAR"))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(BODY.formatted("Par " + i)));
        }
        String body = mvc.perform(get("/api/v1/items")
                        .param("size", "2")
                        .param("page", "1")
                        .with(user("HOGAR")))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        org.assertj.core.api.Assertions.assertThat((Integer) JsonPath.read(body, "$.totalPages"))
                .isEqualTo(2);
        org.assertj.core.api.Assertions.assertThat((String) JsonPath.read(body, "$.items[0].name"))
                .isEqualTo("Par 3");

        mvc.perform(get("/api/v1/items").param("size", "500").with(user("HOGAR")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsMalformedIds() throws Exception {
        mvc.perform(get("/api/v1/items/no-es-un-uuid").with(user("HOGAR")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.id").exists());
    }

    @Test
    void exposesPublicManifestAndDocsWithSecureHeaders() throws Exception {
        mvc.perform(get("/manifest"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(module.id()))
                .andExpect(jsonPath("$.route").value("/apps/cocina/"))
                .andExpect(jsonPath("$.family").value(module.family()))
                .andExpect(jsonPath("$.search").value(true))
                .andExpect(header().string("Content-Security-Policy", containsString("script-src 'self'")))
                // El portal web y las apps instaladas pueden abrirla en su iframe; nadie más.
                .andExpect(
                        header().string(
                                        "Content-Security-Policy",
                                        containsString(
                                                "frame-ancestors 'self' tauri://localhost http://tauri.localhost capacitor://localhost https://localhost")))
                .andExpect(header().doesNotExist("X-Frame-Options"));

        mvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paths['/api/v1/items']").exists())
                .andExpect(jsonPath("$.components.securitySchemes.bearer").exists());

        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head("/manifest"))
                .andExpect(status().isOk());
        // Las métricas solo se leen en el puerto de gestión (ver ManagementPortTest), nunca en el público.
        mvc.perform(get("/actuator/metrics").with(user("HOGAR"))).andExpect(status().isForbidden());
    }

    private static JwtRequestPostProcessor user(String role) {
        return user(role, "auth0|" + role.toLowerCase());
    }

    private static JwtRequestPostProcessor user(String role, String subject) {
        return jwt().jwt(j -> j.subject(subject)).authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }
}
