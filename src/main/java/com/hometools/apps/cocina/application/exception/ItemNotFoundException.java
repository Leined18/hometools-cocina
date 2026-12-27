package com.hometools.apps.cocina.application.exception;

import com.hometools.apps.cocina.domain.model.ItemId;

public class ItemNotFoundException extends RuntimeException {

    public ItemNotFoundException(ItemId id) {
        super("No existe ningún elemento con id " + id);
    }
}
