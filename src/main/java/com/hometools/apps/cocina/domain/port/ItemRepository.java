package com.hometools.apps.cocina.domain.port;

import com.hometools.apps.cocina.domain.model.Item;
import com.hometools.apps.cocina.domain.model.ItemId;
import com.hometools.apps.cocina.domain.model.ItemSearch;
import com.hometools.apps.cocina.domain.model.Page;
import java.util.List;
import java.util.Optional;

/** Puerto de salida: almacenamiento del catálogo. En todas las listas, {@code owner} nulo significa «de cualquiera». */
public interface ItemRepository {

    Item save(Item item);

    Optional<Item> findById(ItemId id);

    /** Ordenados por nombre. */
    Page<Item> search(ItemSearch search, String owner);

    List<Item> findAll(String owner);

    /** Categorías distintas, ordenadas alfabéticamente. */
    List<String> findCategories(String owner);

    void delete(ItemId id);
}
