package com.hometools.apps.cocina.infrastructure.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface ItemJpaRepository extends JpaRepository<ItemJpaEntity, UUID>, JpaSpecificationExecutor<ItemJpaEntity> {

    @Query("""
            select distinct i.category from ItemJpaEntity i
            where i.category is not null and (:owner is null or i.createdBy = :owner)
            order by i.category""")
    List<String> findDistinctCategories(@Param("owner") String owner);
}
