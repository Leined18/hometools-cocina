package com.hometools.apps.cocina.infrastructure.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface RecipeJpaRepository extends JpaRepository<RecipeJpaEntity, UUID> {

    List<RecipeJpaEntity> findByOwnerOrderByNameAscIdAsc(String owner);

    long countByOwner(String owner);
}
