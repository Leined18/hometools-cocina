package com.hometools.apps.cocina.application.exception;

import com.hometools.apps.cocina.domain.model.RecipeId;

public class RecipeNotFoundException extends RuntimeException {

    public RecipeNotFoundException(RecipeId id) {
        super("No existe ninguna receta con id " + id);
    }
}
