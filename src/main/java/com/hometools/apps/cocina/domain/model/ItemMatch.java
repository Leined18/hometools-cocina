package com.hometools.apps.cocina.domain.model;

import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Un elemento que responde al buscador universal.
 *
 * @param matched lo que coincidió, para enseñarlo
 * @param score   proporción de conceptos encontrados, de 0 a 1
 */
public record ItemMatch(Item item, List<String> matched, double score) {

    /** Vacío si el elemento no contiene ninguno de los conceptos. */
    public static Optional<ItemMatch> of(Item item, SearchQuery query) {
        ItemDetails d = item.details();
        String text = Stream.of(d.name(), d.category(), d.notes(), d.description())
                .filter(Objects::nonNull)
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
        return Optional.of(new ItemMatch(item, matched, Math.round(score * 100) / 100.0));
    }
}
