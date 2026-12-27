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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** La API completa: seguridad, validación, errores RFC 9457, persistencia (H2 + Flyway) y concurrencia optimista. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class RecipeApiTest {

    private static final String BODY = """
            {"name": "%s", "meal": "LUNCH", "minutes": 45, "servings": 4,
             "ingredients": [{"name": "Lentejas", "quantity": 300, "unit": "GRAM"}, {"name": "Sal"}],
             "steps": ["Cuece las lentejas.", "Prueba de sal."]}
            """;
    private static final int INCLUDED = 36;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private ModuleProperties module;

    @BeforeEach
    void emptyKitchen() {
        jdbc.update("DELETE FROM saved_recipe");
        jdbc.update("DELETE FROM recipe");
    }

    @Test
    void requiresTheHomeRole() throws Exception {
        mvc.perform(get("/api/v1/recipes")).andExpect(status().isUnauthorized());
        for (String role : new String[] {"ADMIN", "THERAPIST", "VIEWER"}) {
            mvc.perform(get("/api/v1/recipes").with(user(role))).andExpect(status().isForbidden());
            mvc.perform(create("Sopa", user(role))).andExpect(status().isForbidden());
        }
    }

    @Test
    void homeUsersRunTheWholeLifecycle() throws Exception {
        String path = created("Lentejas", user("HOGAR"));

        mvc.perform(get(path).with(user("HOGAR")))
                .andExpect(status().isOk())
                .andExpect(header().string("ETag", "\"0\""))
                .andExpect(jsonPath("$.mine").value(true))
                .andExpect(jsonPath("$.ingredients[0].unit").value("GRAM"))
                .andExpect(jsonPath("$.ingredients[1].quantity").isEmpty())
                .andExpect(jsonPath("$.owner").doesNotExist());
        mvc.perform(get("/api/v1/recipes").with(user("HOGAR"))).andExpect(jsonPath("$", hasSize(INCLUDED + 1)));

        mvc.perform(update(path, "Lentejas viudas")).andExpect(status().isOk());
        mvc.perform(update(path, "Pisada"))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.type").value("https://hometools.org/problems/stale-version"));

        mvc.perform(delete(path).with(user("HOGAR"))).andExpect(status().isNoContent());
        mvc.perform(get(path).with(user("HOGAR")))
                .andExpect(status().isNotFound())
                // Con el traceId se encuentran los logs y la traza de esta petición.
                .andExpect(jsonPath("$.traceId").value(matchesPattern("[0-9a-f]{32}")));
    }

    @Test
    void savesIncludedRecipesButNeverChangesThem() throws Exception {
        String list = mvc.perform(get("/api/v1/recipes").with(user("HOGAR")))
                .andReturn()
                .getResponse()
                .getContentAsString();
        String path = "/api/v1/recipes/" + JsonPath.read(list, "$[0].id");

        mvc.perform(put(path + "/saved").with(user("HOGAR"))).andExpect(status().isNoContent());
        mvc.perform(get(path).with(user("HOGAR")))
                .andExpect(jsonPath("$.saved").value(true))
                .andExpect(jsonPath("$.mine").value(false));
        mvc.perform(get(path).with(user("HOGAR", "auth0|vecino")))
                .andExpect(jsonPath("$.saved").value(false));
        mvc.perform(delete(path + "/saved").with(user("HOGAR"))).andExpect(status().isNoContent());
        mvc.perform(get(path).with(user("HOGAR"))).andExpect(jsonPath("$.saved").value(false));

        mvc.perform(delete(path).with(user("HOGAR")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("https://hometools.org/problems/included-recipe"));
    }

    /** Lo de otra persona responde como lo que no existe: ni siquiera se sabe que está ahí. */
    @Test
    void nobodyReachesOtherPeoplesRecipes() throws Exception {
        String path = created("Secreta", user("HOGAR"));
        JwtRequestPostProcessor neighbour = user("HOGAR", "auth0|vecino");

        mvc.perform(get(path).with(neighbour)).andExpect(status().isNotFound());
        mvc.perform(delete(path).with(neighbour)).andExpect(status().isNotFound());
        mvc.perform(put(path + "/saved").with(neighbour)).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/recipes").with(neighbour)).andExpect(jsonPath("$", hasSize(INCLUDED)));
        mvc.perform(get("/search").param("q", "secreta").with(neighbour)).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void returnsFieldErrorsAsProblemDetails() throws Exception {
        mvc.perform(post("/api/v1/recipes")
                        .with(user("HOGAR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\": \" \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(header().string("Content-Type", containsString("application/problem+json")))
                .andExpect(jsonPath("$.errors.name").value("Este campo es obligatorio"))
                .andExpect(jsonPath("$.errors.steps").value("Este campo es obligatorio"));
        mvc.perform(post("/api/v1/recipes")
                        .with(user("HOGAR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY.formatted("Sopa").replace("300", "0")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.ingredients").exists());
        mvc.perform(get("/api/v1/recipes/no-es-un-uuid").with(user("HOGAR")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.id").exists());
    }

    @Test
    void buildsLinksWithThePublicUrlWhenBehindTheGateway() throws Exception {
        mvc.perform(create("Sopa", user("HOGAR"))
                        .header("X-Forwarded-Host", "hometools.example")
                        .header("X-Forwarded-Proto", "https")
                        .header("X-Forwarded-Prefix", "/apps/cocina"))
                .andExpect(header().string(
                                "Location", startsWith("https://hometools.example/apps/cocina/api/v1/recipes/")));
    }

    @Test
    void answersTheUniversalSearch() throws Exception {
        mvc.perform(get("/search").param("q", "tortilla de patata").with(user("HOGAR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].module").value(module.id()))
                .andExpect(jsonPath("$[0].title").value("Tortilla de patatas"))
                .andExpect(jsonPath("$[0].summary").value(startsWith("40 min · Huevo, Patata")))
                .andExpect(jsonPath("$[0].link").value(matchesPattern("#receta/[0-9a-f-]{36}")));
        mvc.perform(get("/search").param("q", "tortilla")).andExpect(status().isUnauthorized());
        mvc.perform(get("/search").param("q", "tortilla").with(user("VIEWER"))).andExpect(status().isForbidden());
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
                .andExpect(jsonPath("$.paths['/api/v1/recipes']").exists())
                .andExpect(jsonPath("$.components.securitySchemes.bearer").exists());

        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head("/manifest"))
                .andExpect(status().isOk());
        // Las métricas solo se leen en el puerto de gestión (ver ManagementPortTest), nunca en el público.
        mvc.perform(get("/actuator/metrics").with(user("HOGAR"))).andExpect(status().isForbidden());
    }

    private String created(String name, JwtRequestPostProcessor who) throws Exception {
        String location = mvc.perform(create(name, who))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getHeader("Location");
        return location.substring(location.indexOf("/api/v1/"));
    }

    private static MockHttpServletRequestBuilder create(String name, JwtRequestPostProcessor who) {
        return post("/api/v1/recipes")
                .with(who)
                .contentType(MediaType.APPLICATION_JSON)
                .content(BODY.formatted(name));
    }

    private static MockHttpServletRequestBuilder update(String path, String name) {
        return put(path)
                .with(user("HOGAR"))
                .header("If-Match", "\"0\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content(BODY.formatted(name));
    }

    private static JwtRequestPostProcessor user(String role) {
        return user(role, "auth0|" + role.toLowerCase());
    }

    private static JwtRequestPostProcessor user(String role, String subject) {
        return jwt().jwt(j -> j.subject(subject)).authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }
}
