package com.hometools.apps.cocina.application.service;

import com.hometools.apps.cocina.domain.model.Recipe;
import com.hometools.apps.cocina.domain.model.RecipeId;
import com.hometools.apps.cocina.domain.port.RecipeRepository;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/** Repositorio en memoria para probar los casos de uso sin base de datos. */
class InMemoryRecipeRepository implements RecipeRepository {

    private final Map<RecipeId, Recipe> recipes = new LinkedHashMap<>();
    private final Map<String, Set<RecipeId>> saved = new HashMap<>();

    @Override
    public Recipe save(Recipe recipe) {
        recipes.put(recipe.id(), recipe);
        return recipe;
    }

    @Override
    public Optional<Recipe> findById(RecipeId id) {
        return Optional.ofNullable(recipes.get(id));
    }

    @Override
    public List<Recipe> findByOwner(String owner) {
        return recipes.values().stream().filter(r -> r.owner().equals(owner)).toList();
    }

    @Override
    public long countByOwner(String owner) {
        return findByOwner(owner).size();
    }

    @Override
    public void delete(RecipeId id) {
        recipes.remove(id);
        saved.values().forEach(ids -> ids.remove(id));
    }

    @Override
    public Set<RecipeId> findSaved(String person) {
        return Set.copyOf(saved.getOrDefault(person, Set.of()));
    }

    @Override
    public void markSaved(String person, RecipeId id) {
        saved.computeIfAbsent(person, p -> new HashSet<>()).add(id);
    }

    @Override
    public void unmarkSaved(String person, RecipeId id) {
        saved.getOrDefault(person, new HashSet<>()).remove(id);
    }
}
