package com.hometools.apps.cocina.application.command;

import com.hometools.apps.cocina.domain.model.ItemDetails;

/** Datos de entrada para crear o modificar un elemento, tal como llegan del exterior. */
public record ItemData(String name, String category, String notes, String description, String source) {

    public ItemDetails toDetails() {
        return new ItemDetails(name, category, notes, description, source);
    }
}
