package com.hometools.apps.cocina.domain.port;

import com.hometools.apps.cocina.domain.model.Recipe;
import com.hometools.apps.cocina.domain.model.RecipeId;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Puerto de salida: las recetas de cada persona y las que ha guardado. */
public interface RecipeRepository {

    Recipe save(Recipe recipe);

    Optional<Recipe> findById(RecipeId id);

    /** Ordenadas por nombre. */
    List<Recipe> findByOwner(String owner);

    long countByOwner(String owner);

    /** También deja de estar guardada. */
    void delete(RecipeId id);

    Set<RecipeId> findSaved(String person);

    /** Guardar dos veces la misma no cambia nada. */
    void markSaved(String person, RecipeId id);

    void unmarkSaved(String person, RecipeId id);
}
