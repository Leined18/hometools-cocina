package com.hometools.apps.cocina.domain.port;

import com.hometools.apps.cocina.domain.model.Recipe;
import java.util.List;

/** Puerto de salida: el recetario incluido con la aplicación. */
public interface RecipeBook {

    List<Recipe> recipes();
}
