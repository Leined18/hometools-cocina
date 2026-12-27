package com.hometools.apps.cocina.domain.model;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Reglas para comparar texto en las búsquedas: en minúsculas, sin tildes y sin distinguir plurales. */
public final class SearchText {

    /** Más términos no mejoran el resultado y encarecen la consulta. */
    static final int MAX_TERMS = 8;

    private static final int MIN_TERM_LENGTH = 3;

    /** Palabras que no aportan a la búsqueda. Las de menos de 3 letras ya se descartan por longitud. */
    private static final Set<String> STOPWORDS = Set.of(
            "las", "los", "del", "con", "sin", "por", "para", "una", "unos", "unas", "que", "hay", "como", "sobre",
            "entre", "esta", "este", "donde", "tengo", "mis");

    private SearchText() {}

    /** Minúsculas y sin tildes ni diéresis: «Jamón» y «jamon» se comparan igual. */
    public static String fold(String text) {
        if (text == null) {
            return "";
        }
        String decomposed = Normalizer.normalize(text, Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
    }

    /** Todas las palabras de un filtro: se usa mientras se teclea, así que cuentan también las cortas. */
    public static List<String> words(String text) {
        return Arrays.stream(fold(text).strip().split("\\s+"))
                .filter(word -> !word.isEmpty())
                .limit(MAX_TERMS)
                .toList();
    }

    /** Lo que importa de una consulta: sin palabras vacías, en singular y sin repetir. */
    static List<String> terms(String query) {
        return Arrays.stream(fold(query).split("[^a-z0-9]+"))
                .filter(word -> word.length() >= MIN_TERM_LENGTH)
                .filter(word -> !STOPWORDS.contains(word))
                .map(SearchText::singular)
                .distinct()
                .limit(MAX_TERMS)
                .toList();
    }

    /** ¿Está el término en el texto? Vale el principio, salvo en los de 3 letras: «tos» no es «tostado». */
    static boolean contains(String text, String term) {
        return Arrays.stream(fold(text).split("[^a-z0-9]+"))
                .anyMatch(word -> term.length() > MIN_TERM_LENGTH
                        ? word.startsWith(term)
                        : word.equals(term) || word.equals(term + "s") || word.equals(term + "es"));
    }

    private static String singular(String word) {
        if (word.length() <= 4 || !word.endsWith("s")) {
            return word;
        }
        boolean consonantBeforeEs = word.endsWith("es") && "aeiou".indexOf(word.charAt(word.length() - 3)) < 0;
        return word.substring(0, word.length() - (consonantBeforeEs ? 2 : 1));
    }
}
