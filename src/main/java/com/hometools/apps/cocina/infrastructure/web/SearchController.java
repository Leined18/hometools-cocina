package com.hometools.apps.cocina.infrastructure.web;

import com.hometools.apps.cocina.application.service.RecipeService;
import com.hometools.apps.cocina.infrastructure.config.ModuleProperties;
import com.hometools.apps.cocina.infrastructure.web.dto.SearchHitResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Contrato del buscador universal (ADR-006 de VitaTools): el gateway llama aquí con la consulta y el token de la
 * persona. La consulta no se guarda ni se escribe en los logs. Nunca devuelvas aquí datos de pacientes.
 */
@RestController
@Tag(name = "Plataforma")
@SecurityRequirement(name = "bearer")
class SearchController {

    private final RecipeService service;
    private final String module;

    SearchController(RecipeService service, ModuleProperties module) {
        this.service = service;
        this.module = module.id();
    }

    @GetMapping("/search")
    @Operation(summary = "Buscar en este módulo", description = "Para el buscador de la portada")
    List<SearchHitResponse> search(
            @RequestParam @Size(max = 200) String q,
            @Parameter(description = "Un valor por síntoma reconocido, con sus formas separadas por «|». Opcional")
                    @RequestParam(defaultValue = "")
                    @Size(max = 10)
                    List<@Size(max = 500) String> synonyms,
            @RequestParam(defaultValue = "5") int limit,
            @AuthenticationPrincipal Jwt jwt) {
        return service.findMatches(q, synonyms, limit, jwt.getSubject()).stream()
                .map(match -> SearchHitResponse.from(match, module))
                .toList();
    }
}
