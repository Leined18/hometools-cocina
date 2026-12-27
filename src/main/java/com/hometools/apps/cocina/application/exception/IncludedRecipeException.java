package com.hometools.apps.cocina.application.exception;

/** Las recetas incluidas son de todos: no se cambian ni se borran. */
public class IncludedRecipeException extends RuntimeException {

    public IncludedRecipeException() {
        super("Esta receta viene con Cocina y no se puede cambiar. Crea la tuya a partir de ella");
    }
}
