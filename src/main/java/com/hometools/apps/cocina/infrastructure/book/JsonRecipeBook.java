package com.hometools.apps.cocina.infrastructure.book;

import com.hometools.apps.cocina.domain.model.Recipe;
import com.hometools.apps.cocina.domain.model.RecipeDetails;
import com.hometools.apps.cocina.domain.model.RecipeId;
import com.hometools.apps.cocina.domain.port.RecipeBook;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * El recetario incluido, en {@code recetario.json}: id → receta. Se lee al arrancar, y una receta mal escrita impide
 * arrancar. El id no se cambia nunca, porque las personas guardan recetas por su id.
 */
@Component
public class JsonRecipeBook implements RecipeBook {

    private final List<Recipe> recipes;

    public JsonRecipeBook() {
        try (InputStream file = new ClassPathResource("recetario.json").getInputStream()) {
            this.recipes =
                    JsonMapper.shared()
                            .readValue(file, new TypeReference<Map<UUID, RecipeDetails>>() {})
                            .entrySet()
                            .stream()
                            .map(entry -> Recipe.included(new RecipeId(entry.getKey()), entry.getValue()))
                            .toList();
        } catch (IOException e) {
            throw new UncheckedIOException("No se puede leer recetario.json", e);
        }
    }

    @Override
    public List<Recipe> recipes() {
        return recipes;
    }
}
