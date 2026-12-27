package com.hometools.apps.cocina.domain.model;

import java.util.Objects;
import java.util.UUID;

/** Identificador de una receta. */
public record RecipeId(UUID value) {

    public RecipeId {
        Objects.requireNonNull(value, "El identificador no puede ser nulo");
    }

    public static RecipeId newId() {
        return new RecipeId(UUID.randomUUID());
    }

    public static RecipeId of(String value) {
        try {
            return new RecipeId(UUID.fromString(value));
        } catch (IllegalArgumentException e) {
            throw new DomainValidationException("id", "El identificador no tiene un formato válido");
        }
    }

    @Override
    public String toString() {
        return value.toString();
    }
}
