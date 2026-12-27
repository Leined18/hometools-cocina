package com.hometools.apps.cocina.domain.model;

import java.time.Instant;
import java.util.Objects;

/** Una receta. Raíz del agregado. Sin dueño si es del recetario incluido: esa la ven todos y nadie la cambia. */
public final class Recipe {

    private final RecipeId id;
    private final String owner;
    private RecipeDetails details;
    private final Instant createdAt;
    private Instant updatedAt;
    private final long version;

    private Recipe(
            RecipeId id, String owner, RecipeDetails details, Instant createdAt, Instant updatedAt, long version) {
        this.id = Objects.requireNonNull(id);
        this.owner = owner;
        this.details = Objects.requireNonNull(details);
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
        this.version = version;
    }

    /** Alta de una receta propia. */
    public static Recipe create(RecipeDetails details, Instant now, String owner) {
        return new Recipe(RecipeId.newId(), Objects.requireNonNull(owner), details, now, now, 0);
    }

    /** Receta del recetario incluido. */
    public static Recipe included(RecipeId id, RecipeDetails details) {
        return new Recipe(id, null, details, null, null, 0);
    }

    /** Reconstrucción desde persistencia. */
    public static Recipe restore(
            RecipeId id, String owner, RecipeDetails details, Instant createdAt, Instant updatedAt, long version) {
        return new Recipe(id, Objects.requireNonNull(owner), details, createdAt, updatedAt, version);
    }

    public void update(RecipeDetails newDetails, Instant now) {
        this.details = Objects.requireNonNull(newDetails);
        this.updatedAt = Objects.requireNonNull(now);
    }

    public boolean isIncluded() {
        return owner == null;
    }

    public RecipeId id() {
        return id;
    }

    public String owner() {
        return owner;
    }

    public RecipeDetails details() {
        return details;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant updatedAt() {
        return updatedAt;
    }

    public long version() {
        return version;
    }
}
