package com.hometools.apps.cocina.infrastructure.web.dto;

import com.hometools.apps.cocina.domain.model.Ingredient;
import com.hometools.apps.cocina.domain.model.RecipeDetails;
import com.hometools.apps.cocina.domain.model.RecipeMatch;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import java.util.stream.Collectors;

/** Un resultado del buscador universal, con el formato común a todas las apps (ADR-006 de VitaTools). */
public record SearchHitResponse(
        String module,
        String kind,
        String title,

        @Schema(description = "Una línea, como máximo 280 caracteres")
        String summary,

        @Schema(description = "Palabras de la consulta que coincidieron")
        List<String> matched,

        @Schema(description = "Relevancia de 0 a 1") double score,

        @Schema(description = "Enlace relativo a la ruta de la app")
        String link,

        @Schema(description = "De dónde sale la información")
        String source) {

    private static final int SUMMARY_MAX = 280;

    public static SearchHitResponse from(RecipeMatch match, String module) {
        RecipeDetails d = match.recipe().details();
        String summary = d.minutes() + " min · "
                + d.ingredients().stream().map(Ingredient::name).collect(Collectors.joining(", "));
        if (summary.length() > SUMMARY_MAX) {
            summary = summary.substring(0, SUMMARY_MAX - 1) + "…";
        }
        return new SearchHitResponse(
                module,
                "receta",
                d.name(),
                summary,
                match.matched(),
                match.score(),
                "#receta/" + match.recipe().id(),
                null);
    }
}
