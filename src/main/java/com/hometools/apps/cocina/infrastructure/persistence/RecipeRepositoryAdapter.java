package com.hometools.apps.cocina.infrastructure.persistence;

import com.hometools.apps.cocina.application.exception.StaleVersionException;
import com.hometools.apps.cocina.domain.model.Ingredient;
import com.hometools.apps.cocina.domain.model.Recipe;
import com.hometools.apps.cocina.domain.model.RecipeDetails;
import com.hometools.apps.cocina.domain.model.RecipeId;
import com.hometools.apps.cocina.domain.port.RecipeRepository;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** Adaptador de salida: implementa el puerto del dominio con Spring Data JPA. */
@Component
class RecipeRepositoryAdapter implements RecipeRepository {

    private static final JsonMapper JSON = JsonMapper.shared();
    private static final TypeReference<List<Ingredient>> INGREDIENTS = new TypeReference<>() {};
    private static final TypeReference<List<String>> STEPS = new TypeReference<>() {};

    private final RecipeJpaRepository recipes;
    private final SavedRecipeJpaRepository saved;

    RecipeRepositoryAdapter(RecipeJpaRepository recipes, SavedRecipeJpaRepository saved) {
        this.recipes = recipes;
        this.saved = saved;
    }

    @Override
    public Recipe save(Recipe recipe) {
        RecipeJpaEntity entity = recipes.findById(recipe.id().value())
                .orElseGet(() -> new RecipeJpaEntity(recipe.id().value(), recipe.owner(), recipe.createdAt()));
        if (entity.version != recipe.version()) {
            throw new StaleVersionException();
        }
        copy(recipe, entity);
        try {
            return toDomain(recipes.saveAndFlush(entity));
        } catch (ObjectOptimisticLockingFailureException e) {
            throw new StaleVersionException();
        }
    }

    @Override
    public Optional<Recipe> findById(RecipeId id) {
        return recipes.findById(id.value()).map(RecipeRepositoryAdapter::toDomain);
    }

    @Override
    public List<Recipe> findByOwner(String owner) {
        return recipes.findByOwnerOrderByNameAscIdAsc(owner).stream()
                .map(RecipeRepositoryAdapter::toDomain)
                .toList();
    }

    @Override
    public long countByOwner(String owner) {
        return recipes.countByOwner(owner);
    }

    @Override
    public void delete(RecipeId id) {
        saved.deleteByKeyRecipeId(id.value());
        recipes.deleteById(id.value());
    }

    @Override
    public Set<RecipeId> findSaved(String person) {
        return saved.findByKeyPerson(person).stream()
                .map(entity -> new RecipeId(entity.key.recipeId()))
                .collect(Collectors.toUnmodifiableSet());
    }

    @Override
    public void markSaved(String person, RecipeId id) {
        saved.save(new SavedRecipeJpaEntity(new SavedRecipeJpaEntity.Key(person, id.value())));
    }

    @Override
    public void unmarkSaved(String person, RecipeId id) {
        saved.deleteById(new SavedRecipeJpaEntity.Key(person, id.value()));
    }

    private static void copy(Recipe recipe, RecipeJpaEntity entity) {
        RecipeDetails d = recipe.details();
        entity.name = d.name();
        entity.meal = d.meal();
        entity.minutes = d.minutes();
        entity.servings = d.servings();
        entity.notes = d.notes();
        entity.ingredients = JSON.writeValueAsString(d.ingredients());
        entity.steps = JSON.writeValueAsString(d.steps());
        entity.updatedAt = recipe.updatedAt();
    }

    private static Recipe toDomain(RecipeJpaEntity e) {
        return Recipe.restore(
                new RecipeId(e.id),
                e.owner,
                new RecipeDetails(
                        e.name,
                        e.meal,
                        e.minutes,
                        e.servings,
                        e.notes,
                        JSON.readValue(e.ingredients, INGREDIENTS),
                        JSON.readValue(e.steps, STEPS)),
                e.createdAt,
                e.updatedAt,
                e.version);
    }
}
