package com.hometools.apps.cocina.infrastructure.persistence;

import com.hometools.apps.cocina.domain.model.ItemSearch;
import com.hometools.apps.cocina.domain.model.SearchText;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;

/** Traduce {@link ItemSearch} a criterios JPA. */
final class ItemSpecifications {

    private static final char ESCAPE = '\\';

    private ItemSpecifications() {}

    static Specification<ItemJpaEntity> ownedBy(String owner) {
        return (root, query, cb) -> owner == null ? cb.conjunction() : cb.equal(root.get("createdBy"), owner);
    }

    static Specification<ItemJpaEntity> matching(ItemSearch search) {
        Specification<ItemJpaEntity> spec = (root, query, cb) -> cb.conjunction();
        if (search.category() != null) {
            String category = search.category().toLowerCase(Locale.ROOT);
            spec = spec.and((root, query, cb) -> cb.equal(cb.lower(root.get("category")), category));
        }
        // Todas las palabras, en cualquier orden: «azul taladro» encuentra «Taladro azul».
        for (String word : SearchText.words(search.text())) {
            String pattern = "%" + escapeLike(word) + "%";
            spec = spec.and((root, query, cb) -> cb.like(root.get("searchText"), pattern, ESCAPE));
        }
        return spec;
    }

    /** Un {@code %} o {@code _} escrito por el usuario se busca literalmente. */
    static String escapeLike(String text) {
        StringBuilder escaped = new StringBuilder(text.length());
        for (char c : text.toCharArray()) {
            if (c == '%' || c == '_' || c == ESCAPE) {
                escaped.append(ESCAPE);
            }
            escaped.append(c);
        }
        return escaped.toString();
    }
}
