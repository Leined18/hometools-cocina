package com.hometools.apps.cocina.infrastructure.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.UUID;

/** Una receta guardada por una persona. */
@Entity
@Table(name = "saved_recipe")
class SavedRecipeJpaEntity {

    @EmbeddedId
    Key key;

    protected SavedRecipeJpaEntity() {}

    SavedRecipeJpaEntity(Key key) {
        this.key = key;
    }

    @Embeddable
    record Key(
            @Column(nullable = false) String person,
            @Column(name = "recipe_id", nullable = false) UUID recipeId) implements Serializable {}
}
