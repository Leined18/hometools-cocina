package com.hometools.apps.cocina.infrastructure.web.dto;

import com.hometools.apps.cocina.domain.model.ItemDetails;
import com.hometools.apps.cocina.domain.model.ItemMatch;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;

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

    public static SearchHitResponse from(ItemMatch match, String module) {
        ItemDetails d = match.item().details();
        String summary = Stream.of(d.notes(), d.description(), d.category())
                .filter(Objects::nonNull)
                .findFirst()
                .map(text -> text.length() <= SUMMARY_MAX ? text : text.substring(0, SUMMARY_MAX - 1) + "…")
                .orElse("");
        return new SearchHitResponse(
                module,
                "elemento",
                d.name(),
                summary,
                match.matched(),
                match.score(),
                "#elemento/" + match.item().id(),
                d.source());
    }
}
