package com.hometools.apps.cocina.application.service;

import com.hometools.apps.cocina.application.command.ItemData;
import com.hometools.apps.cocina.application.exception.ItemNotFoundException;
import com.hometools.apps.cocina.application.exception.StaleVersionException;
import com.hometools.apps.cocina.domain.model.CatalogRules;
import com.hometools.apps.cocina.domain.model.DomainValidationException;
import com.hometools.apps.cocina.domain.model.Item;
import com.hometools.apps.cocina.domain.model.ItemDetails;
import com.hometools.apps.cocina.domain.model.ItemId;
import com.hometools.apps.cocina.domain.model.ItemMatch;
import com.hometools.apps.cocina.domain.model.ItemSearch;
import com.hometools.apps.cocina.domain.model.Page;
import com.hometools.apps.cocina.domain.model.SearchQuery;
import com.hometools.apps.cocina.domain.port.ItemRepository;
import java.time.Clock;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/**
 * Casos de uso del catálogo de elementos.
 *
 * <p>Si el catálogo no es compartido, cada persona solo alcanza lo que creó: lo ajeno responde igual que lo que no
 * existe. Cada escritura deja una línea de auditoría con el sujeto autenticado (identificador seudónimo de Auth0),
 * nunca con nombres ni correos.
 */
@Transactional(readOnly = true)
public class ItemService {

    public static final int MAX_MATCHES = 20;

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final ItemRepository repository;
    private final CatalogRules rules;
    private final Clock clock;

    public ItemService(ItemRepository repository, CatalogRules rules, Clock clock) {
        this.repository = repository;
        this.rules = rules;
        this.clock = clock;
    }

    public Page<Item> search(ItemSearch search, String person) {
        return repository.search(search, ownerFor(person));
    }

    public Item get(ItemId id, String person) {
        return repository
                .findById(id)
                .filter(item -> rules.shared() || person.equals(item.createdBy()))
                .orElseThrow(() -> new ItemNotFoundException(id));
    }

    public List<String> categories(String person) {
        return repository.findCategories(ownerFor(person));
    }

    /**
     * Para el buscador universal: los que más coinciden primero. Se compara en memoria, que basta para catálogos de
     * unos miles de elementos y permite buscar sin tildes ni plurales.
     */
    public List<ItemMatch> findMatches(String text, List<String> synonyms, int limit, String person) {
        if (limit < 1 || limit > MAX_MATCHES) {
            throw new DomainValidationException("limit", "El límite debe estar entre 1 y " + MAX_MATCHES);
        }
        SearchQuery query = SearchQuery.of(text, synonyms);
        return repository.findAll(ownerFor(person)).stream()
                .map(item -> ItemMatch.of(item, query))
                .flatMap(Optional::stream)
                .sorted(Comparator.comparingDouble(ItemMatch::score)
                        .reversed()
                        .thenComparing(match -> match.item().details().name(), String.CASE_INSENSITIVE_ORDER))
                .limit(limit)
                .toList();
    }

    @Transactional
    public Item create(ItemData data, String person) {
        Item saved = repository.save(Item.create(validated(data), clock.instant(), person));
        AUDIT.info("item.created id={} by={}", saved.id(), person);
        return saved;
    }

    /**
     * @param expectedVersion versión que la persona tenía abierta; {@code null} para no comprobarla
     */
    @Transactional
    public Item update(ItemId id, ItemData data, Long expectedVersion, String person) {
        Item item = get(id, person);
        if (expectedVersion != null && expectedVersion != item.version()) {
            throw new StaleVersionException();
        }
        item.update(validated(data), clock.instant(), person);
        Item saved = repository.save(item);
        AUDIT.info("item.updated id={} by={}", id, person);
        return saved;
    }

    @Transactional
    public void delete(ItemId id, String person) {
        repository.delete(get(id, person).id());
        AUDIT.info("item.deleted id={} by={}", id, person);
    }

    private ItemDetails validated(ItemData data) {
        ItemDetails details = data.toDetails();
        if (rules.sourceRequired() && details.source() == null) {
            throw new DomainValidationException("source", "Indica de dónde sale esta información");
        }
        return details;
    }

    private String ownerFor(String person) {
        return rules.shared() ? null : person;
    }
}
