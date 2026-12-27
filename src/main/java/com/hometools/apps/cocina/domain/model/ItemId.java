package com.hometools.apps.cocina.domain.model;

import java.util.Objects;
import java.util.UUID;

/** Identificador de un elemento. */
public record ItemId(UUID value) {

    public ItemId {
        Objects.requireNonNull(value, "El identificador no puede ser nulo");
    }

    public static ItemId newId() {
        return new ItemId(UUID.randomUUID());
    }

    public static ItemId of(String value) {
        try {
            return new ItemId(UUID.fromString(value));
        } catch (IllegalArgumentException e) {
            throw new DomainValidationException("id", "El identificador no tiene un formato válido");
        }
    }

    @Override
    public String toString() {
        return value.toString();
    }
}
