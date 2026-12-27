package com.hometools.apps.cocina.infrastructure.web.dto;

import com.hometools.apps.cocina.domain.model.Item;
import java.time.Instant;
import java.util.UUID;

/** Un elemento del catálogo. No expone quién lo creó o modificó (minimización de datos). */
public record ItemResponse(
        UUID id,
        String name,
        String category,
        String notes,
        String description,
        String source,
        Instant createdAt,
        Instant updatedAt,
        long version) {

    public static ItemResponse from(Item item) {
        var d = item.details();
        return new ItemResponse(
                item.id().value(),
                d.name(),
                d.category(),
                d.notes(),
                d.description(),
                d.source(),
                item.createdAt(),
                item.updatedAt(),
                item.version());
    }
}
