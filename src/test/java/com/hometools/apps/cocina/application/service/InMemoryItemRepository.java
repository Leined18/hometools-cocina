package com.hometools.apps.cocina.application.service;

import com.hometools.apps.cocina.domain.model.Item;
import com.hometools.apps.cocina.domain.model.ItemId;
import com.hometools.apps.cocina.domain.model.ItemSearch;
import com.hometools.apps.cocina.domain.model.Page;
import com.hometools.apps.cocina.domain.port.ItemRepository;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/** Repositorio en memoria para probar los casos de uso sin base de datos. Los filtros se prueban en el adaptador. */
class InMemoryItemRepository implements ItemRepository {

    private final Map<ItemId, Item> items = new LinkedHashMap<>();

    @Override
    public Item save(Item item) {
        items.put(item.id(), item);
        return item;
    }

    @Override
    public Optional<Item> findById(ItemId id) {
        return Optional.ofNullable(items.get(id));
    }

    @Override
    public Page<Item> search(ItemSearch search, String owner) {
        List<Item> all = findAll(owner);
        return new Page<>(all, search.page(), search.size(), all.size());
    }

    @Override
    public List<Item> findAll(String owner) {
        return items.values().stream()
                .filter(item -> owner == null || owner.equals(item.createdBy()))
                .sorted(Comparator.comparing(item -> item.details().name()))
                .toList();
    }

    @Override
    public List<String> findCategories(String owner) {
        return findAll(owner).stream()
                .map(item -> item.details().category())
                .filter(Objects::nonNull)
                .distinct()
                .sorted()
                .toList();
    }

    @Override
    public void delete(ItemId id) {
        items.remove(id);
    }
}
