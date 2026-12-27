package com.hometools.apps.cocina.infrastructure.web.dto;

/**
 * Contrato de app enchufable (ADR-001 de VitaTools): lo que el portal necesita para pintar la tarjeta. {@code search}
 * dice que responde al buscador universal y {@code family}, su familia (ADR-007).
 */
public record ManifestResponse(
        String id,
        String name,
        String description,
        String category,
        String icon,
        String route,
        String version,
        String apiDocs,
        boolean search,
        String family) {}
