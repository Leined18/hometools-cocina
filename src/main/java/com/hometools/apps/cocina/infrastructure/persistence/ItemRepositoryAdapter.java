package com.hometools.apps.cocina.infrastructure.persistence;

import com.hometools.apps.cocina.application.exception.StaleVersionException;
import com.hometools.apps.cocina.domain.model.Item;
import com.hometools.apps.cocina.domain.model.ItemDetails;
import com.hometools.apps.cocina.domain.model.ItemId;
import com.hometools.apps.cocina.domain.model.ItemSearch;
import com.hometools.apps.cocina.domain.model.Page;
import com.hometools.apps.cocina.domain.model.SearchText;
import com.hometools.apps.cocina.domain.port.ItemRepository;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Component;

/** Adaptador de salida: implementa el puerto del dominio con Spring Data JPA. */
@Component
class ItemRepositoryAdapter implements ItemRepository {

    /** El id desempata: sin él, dos elementos con el mismo nombre podrían saltar de página. */
    private static final Sort BY_NAME = Sort.by("searchText", "id");

    private final ItemJpaRepository jpa;

    ItemRepositoryAdapter(ItemJpaRepository jpa) {
        this.jpa = jpa;
    }

    @Override
    public Item save(Item item) {
        ItemJpaEntity entity = jpa.findById(item.id().value()).orElseGet(() -> newEntity(item));
        if (entity.getVersion() != item.version()) {
            throw new StaleVersionException();
        }
        copy(item, entity);
        try {
            return toDomain(jpa.saveAndFlush(entity));
        } catch (ObjectOptimisticLockingFailureException e) {
            throw new StaleVersionException();
        }
    }

    @Override
    public Optional<Item> findById(ItemId id) {
        return jpa.findById(id.value()).map(ItemRepositoryAdapter::toDomain);
    }

    @Override
    public Page<Item> search(ItemSearch search, String owner) {
        var result = jpa.findAll(
                ItemSpecifications.ownedBy(owner).and(ItemSpecifications.matching(search)),
                PageRequest.of(search.page(), search.size(), BY_NAME));
        return new Page<>(
                result.getContent().stream()
                        .map(ItemRepositoryAdapter::toDomain)
                        .toList(),
                search.page(),
                search.size(),
                result.getTotalElements());
    }

    @Override
    public List<Item> findAll(String owner) {
        return jpa.findAll(ItemSpecifications.ownedBy(owner), BY_NAME).stream()
                .map(ItemRepositoryAdapter::toDomain)
                .toList();
    }

    @Override
    public List<String> findCategories(String owner) {
        return jpa.findDistinctCategories(owner);
    }

    @Override
    public void delete(ItemId id) {
        jpa.deleteById(id.value());
    }

    private static ItemJpaEntity newEntity(Item item) {
        ItemJpaEntity entity = new ItemJpaEntity(item.id().value());
        entity.setCreatedAt(item.createdAt());
        entity.setCreatedBy(item.createdBy());
        return entity;
    }

    private static void copy(Item item, ItemJpaEntity entity) {
        ItemDetails d = item.details();
        entity.setName(d.name());
        entity.setNotes(d.notes());
        entity.setCategory(d.category());
        entity.setDescription(d.description());
        entity.setSource(d.source());
        entity.setSearchText(searchText(d));
        entity.setUpdatedAt(item.updatedAt());
        entity.setUpdatedBy(item.updatedBy());
    }

    private static String searchText(ItemDetails d) {
        return SearchText.fold(Stream.of(d.name(), d.category(), d.notes())
                .filter(Objects::nonNull)
                .collect(Collectors.joining(" ")));
    }

    static Item toDomain(ItemJpaEntity e) {
        return Item.restore(
                new ItemId(e.getId()),
                new ItemDetails(e.getName(), e.getCategory(), e.getNotes(), e.getDescription(), e.getSource()),
                e.getCreatedAt(),
                e.getCreatedBy(),
                e.getUpdatedAt(),
                e.getUpdatedBy(),
                e.getVersion());
    }
}
