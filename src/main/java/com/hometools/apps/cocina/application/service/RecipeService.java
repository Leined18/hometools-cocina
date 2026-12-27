package com.hometools.apps.cocina.application.service;

import com.hometools.apps.cocina.application.exception.IncludedRecipeException;
import com.hometools.apps.cocina.application.exception.RecipeNotFoundException;
import com.hometools.apps.cocina.application.exception.StaleVersionException;
import com.hometools.apps.cocina.domain.model.DomainValidationException;
import com.hometools.apps.cocina.domain.model.Recipe;
import com.hometools.apps.cocina.domain.model.RecipeDetails;
import com.hometools.apps.cocina.domain.model.RecipeId;
import com.hometools.apps.cocina.domain.model.RecipeMatch;
import com.hometools.apps.cocina.domain.model.SearchQuery;
import com.hometools.apps.cocina.domain.port.RecipeBook;
import com.hometools.apps.cocina.domain.port.RecipeRepository;
import java.text.Collator;
import java.time.Clock;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/**
 * Casos de uso del recetario.
 *
 * <p>Cada persona ve las recetas incluidas y las suyas; las de otra persona responden igual que las que no existen.
 * Cada escritura deja una línea de auditoría con el sujeto autenticado (identificador seudónimo de Auth0).
 */
@Transactional(readOnly = true)
public class RecipeService {

    public static final int MAX_MATCHES = 20;

    /** Una lista tan larga ya no cabe en una sola respuesta cómoda. */
    public static final int MAX_OWN = 300;

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final RecipeRepository repository;
    private final Map<RecipeId, Recipe> included;
    private final Clock clock;

    public RecipeService(RecipeRepository repository, RecipeBook book, Clock clock) {
        this.repository = repository;
        this.included = book.recipes().stream().collect(Collectors.toUnmodifiableMap(Recipe::id, Function.identity()));
        this.clock = clock;
    }

    /** Las incluidas y las propias, por nombre. */
    public List<Recipe> list(String person) {
        Collator spanish = Collator.getInstance(Locale.of("es"));
        return Stream.concat(included.values().stream(), repository.findByOwner(person).stream())
                .sorted(Comparator.comparing((Recipe recipe) -> recipe.details().name(), spanish)
                        .thenComparing(recipe -> recipe.id().value()))
                .toList();
    }

    public Recipe get(RecipeId id, String person) {
        return Optional.ofNullable(included.get(id))
                .or(() -> repository.findById(id).filter(recipe -> person.equals(recipe.owner())))
                .orElseThrow(() -> new RecipeNotFoundException(id));
    }

    public Set<RecipeId> saved(String person) {
        return repository.findSaved(person);
    }

    /** Para el buscador universal: las que más coinciden primero. */
    public List<RecipeMatch> findMatches(String text, List<String> synonyms, int limit, String person) {
        if (limit < 1 || limit > MAX_MATCHES) {
            throw new DomainValidationException("limit", "El límite debe estar entre 1 y " + MAX_MATCHES);
        }
        SearchQuery query = SearchQuery.of(text, synonyms);
        return list(person).stream()
                .map(recipe -> RecipeMatch.of(recipe, query))
                .flatMap(Optional::stream)
                .sorted(Comparator.comparingDouble(RecipeMatch::score).reversed())
                .limit(limit)
                .toList();
    }

    @Transactional
    public Recipe create(RecipeDetails details, String person) {
        if (repository.countByOwner(person) >= MAX_OWN) {
            throw new DomainValidationException("name", "Ya tienes " + MAX_OWN + " recetas. Borra alguna antes");
        }
        Recipe saved = repository.save(Recipe.create(details, clock.instant(), person));
        AUDIT.info("recipe.created id={} by={}", saved.id(), person);
        return saved;
    }

    /**
     * @param expectedVersion versión que la persona tenía abierta; {@code null} para no comprobarla
     */
    @Transactional
    public Recipe update(RecipeId id, RecipeDetails details, Long expectedVersion, String person) {
        Recipe recipe = own(id, person);
        if (expectedVersion != null && expectedVersion != recipe.version()) {
            throw new StaleVersionException();
        }
        recipe.update(details, clock.instant());
        Recipe saved = repository.save(recipe);
        AUDIT.info("recipe.updated id={} by={}", id, person);
        return saved;
    }

    @Transactional
    public void delete(RecipeId id, String person) {
        repository.delete(own(id, person).id());
        AUDIT.info("recipe.deleted id={} by={}", id, person);
    }

    @Transactional
    public void save(RecipeId id, String person) {
        repository.markSaved(person, get(id, person).id());
    }

    /** Sin comprobar que exista: así se puede quitar una que ya no está en el recetario. */
    @Transactional
    public void unsave(RecipeId id, String person) {
        repository.unmarkSaved(person, id);
    }

    private Recipe own(RecipeId id, String person) {
        Recipe recipe = get(id, person);
        if (recipe.isIncluded()) {
            throw new IncludedRecipeException();
        }
        return recipe;
    }
}
