package com.hometools.apps.cocina.domain.model;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Lo que pide el buscador universal, partido en conceptos: cada uno se cumple con cualquiera de sus formas («mareo» o
 * «vértigo»). Una palabra sin sinónimos es un concepto por sí sola.
 */
public record SearchQuery(List<List<String>> concepts) {

    public SearchQuery {
        concepts = concepts.stream().map(List::copyOf).toList();
    }

    /**
     * @param text     lo que escribió la persona
     * @param synonyms un texto por síntoma reconocido, con sus formas separadas por {@code |}; el gateway solo los
     *                 manda a las apps de salud
     */
    public static SearchQuery of(String text, List<String> synonyms) {
        List<List<String>> groups = synonyms.stream()
                .map(group -> Arrays.stream(group.split("\\|"))
                        .map(String::strip)
                        .filter(form -> !SearchText.terms(form).isEmpty())
                        .toList())
                .filter(forms -> !forms.isEmpty())
                .toList();
        // Las palabras que ya explica un grupo no se buscan sueltas.
        var explained = groups.stream()
                .flatMap(List::stream)
                .flatMap(form -> SearchText.terms(form).stream())
                .collect(Collectors.toSet());
        Stream<List<String>> loose = SearchText.terms(text).stream()
                .filter(term -> !explained.contains(term))
                .map(List::of);
        return new SearchQuery(Stream.concat(groups.stream(), loose).toList());
    }
}
