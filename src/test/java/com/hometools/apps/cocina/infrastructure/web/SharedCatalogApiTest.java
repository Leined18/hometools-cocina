package com.hometools.apps.cocina.infrastructure.web;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

/** Un catálogo común, como el de los módulos de salud: lo lee cualquier cuenta y lo editan los profesionales. */
@SpringBootTest(
        properties = {
            "hometools.module.readers=*",
            "hometools.module.editors=ADMIN,THERAPIST",
            "hometools.module.catalog.shared=true",
            "hometools.module.catalog.source-required=true"
        })
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class SharedCatalogApiTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @BeforeEach
    void emptyCatalog() {
        jdbc.update("DELETE FROM item");
    }

    @Test
    void anyAccountReadsWhatProfessionalsWrite() throws Exception {
        create("ADMIN", "{\"name\": \"Tila\", \"notes\": \"Vértigo\", \"source\": \"Apuntes propios\"}")
                .andExpect(status().isCreated());
        JwtRequestPostProcessor anyone = jwt().jwt(j -> j.subject("auth0|cualquiera"));

        mvc.perform(get("/api/v1/items").with(anyone)).andExpect(jsonPath("$.items", hasSize(1)));
        mvc.perform(get("/search")
                        .param("q", "mareo")
                        .param("synonyms", "mareo|vértigo")
                        .with(anyone))
                .andExpect(jsonPath("$[0].title").value("Tila"))
                .andExpect(jsonPath("$[0].source").value("Apuntes propios"));
        mvc.perform(get("/api/v1/items")).andExpect(status().isUnauthorized());
    }

    @Test
    void onlyEditorsWrite() throws Exception {
        create("VIEWER", "{\"name\": \"Tila\", \"source\": \"x\"}").andExpect(status().isForbidden());
        create("HOGAR", "{\"name\": \"Tila\", \"source\": \"x\"}").andExpect(status().isForbidden());
        mvc.perform(delete("/api/v1/items/00000000-0000-0000-0000-000000000001").with(user("VIEWER")))
                .andExpect(status().isForbidden());
    }

    @Test
    void everyItemSaysWhereItComesFrom() throws Exception {
        create("THERAPIST", "{\"name\": \"Tila\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.source").exists());
    }

    private org.springframework.test.web.servlet.ResultActions create(String role, String body) throws Exception {
        return mvc.perform(post("/api/v1/items")
                .with(user(role))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private static JwtRequestPostProcessor user(String role) {
        return jwt().jwt(j -> j.subject("auth0|" + role)).authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }
}
