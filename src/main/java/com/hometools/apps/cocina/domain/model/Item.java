package com.hometools.apps.cocina.domain.model;

import java.time.Instant;
import java.util.Objects;

/** Elemento del catálogo. Raíz del agregado. {@code createdBy} es también su dueño si el catálogo no es compartido. */
public final class Item {

    private final ItemId id;
    private ItemDetails details;
    private final Instant createdAt;
    private final String createdBy;
    private Instant updatedAt;
    private String updatedBy;
    private final long version;

    private Item(
            ItemId id,
            ItemDetails details,
            Instant createdAt,
            String createdBy,
            Instant updatedAt,
            String updatedBy,
            long version) {
        this.id = Objects.requireNonNull(id);
        this.details = Objects.requireNonNull(details);
        this.createdAt = Objects.requireNonNull(createdAt);
        this.createdBy = createdBy;
        this.updatedAt = Objects.requireNonNull(updatedAt);
        this.updatedBy = updatedBy;
        this.version = version;
    }

    /** Alta de un elemento nuevo. */
    public static Item create(ItemDetails details, Instant now, String author) {
        return new Item(ItemId.newId(), details, now, author, now, author, 0);
    }

    /** Reconstrucción desde persistencia: no aplica reglas de alta. */
    public static Item restore(
            ItemId id,
            ItemDetails details,
            Instant createdAt,
            String createdBy,
            Instant updatedAt,
            String updatedBy,
            long version) {
        return new Item(id, details, createdAt, createdBy, updatedAt, updatedBy, version);
    }

    public void update(ItemDetails newDetails, Instant now, String author) {
        this.details = Objects.requireNonNull(newDetails);
        this.updatedAt = Objects.requireNonNull(now);
        this.updatedBy = author;
    }

    public ItemId id() {
        return id;
    }

    public ItemDetails details() {
        return details;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public String createdBy() {
        return createdBy;
    }

    public Instant updatedAt() {
        return updatedAt;
    }

    public String updatedBy() {
        return updatedBy;
    }

    public long version() {
        return version;
    }
}
