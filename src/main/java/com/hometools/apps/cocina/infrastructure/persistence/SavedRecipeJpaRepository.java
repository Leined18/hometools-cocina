package com.hometools.apps.cocina.infrastructure.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface SavedRecipeJpaRepository extends JpaRepository<SavedRecipeJpaEntity, SavedRecipeJpaEntity.Key> {

    List<SavedRecipeJpaEntity> findByKeyPerson(String person);

    void deleteByKeyRecipeId(UUID recipeId);
}
