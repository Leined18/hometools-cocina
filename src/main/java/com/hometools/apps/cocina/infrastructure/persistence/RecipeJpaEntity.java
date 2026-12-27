package com.hometools.apps.cocina.infrastructure.persistence;

import com.hometools.apps.cocina.domain.model.Meal;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

/** Fila de una receta. Solo la usa el adaptador, que es quien la rellena. */
@Entity
@Table(name = "recipe")
class RecipeJpaEntity {

    @Id
    UUID id;

    @Column(nullable = false, updatable = false)
    String owner;

    @Column(nullable = false, length = 120)
    String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    Meal meal;

    @Column(nullable = false)
    int minutes;

    @Column(nullable = false)
    int servings;

    @Column(length = 500)
    String notes;

    @Column(nullable = false, length = 20000)
    String ingredients;

    @Column(nullable = false, length = 60000)
    String steps;

    @Column(name = "created_at", nullable = false, updatable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    @Version
    long version;

    protected RecipeJpaEntity() {}

    RecipeJpaEntity(UUID id, String owner, Instant createdAt) {
        this.id = id;
        this.owner = owner;
        this.createdAt = createdAt;
    }
}
