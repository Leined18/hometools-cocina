package com.hometools.apps.cocina.domain.model;

import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Una receta que responde al buscador universal.
 *
 * @param matched lo que coincidió, para enseñarlo
 * @param score   proporción de conceptos encontrados, de 0 a 1
 */
public record RecipeMatch(Recipe recipe, List<String> matched, double score) {

    /** Vacío si la receta no contiene ninguno de los conceptos. */
    public static Optional<RecipeMatch> of(Recipe recipe, SearchQuery query) {
        RecipeDetails d = recipe.details();
        String text = Stream.concat(
                        Stream.of(d.name(), Objects.requireNonNullElse(d.notes(), "")),
                        d.ingredients().stream().map(Ingredient::name))
                .collect(Collectors.joining(" "));
        List<String> matched = query.concepts().stream()
                .flatMap(forms -> forms.stream()
                        .filter(form ->
                                SearchText.terms(form).stream().allMatch(term -> SearchText.contains(text, term)))
                        .limit(1))
                .toList();
        if (matched.isEmpty()) {
            return Optional.empty();
        }
        double score = (double) matched.size() / query.concepts().size();
        return Optional.of(new RecipeMatch(recipe, matched, Math.round(score * 100) / 100.0));
    }
}
