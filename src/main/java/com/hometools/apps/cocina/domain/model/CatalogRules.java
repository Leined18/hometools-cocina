package com.hometools.apps.cocina.domain.model;

/**
 * Cómo se comporta el catálogo de este módulo. Se elige en {@code module.yml}.
 *
 * @param shared         {@code true}: un solo catálogo para todos. {@code false}: cada persona ve solo lo suyo
 * @param sourceRequired cada elemento tiene que decir de dónde sale (obligatorio en salud, ADR-006 de VitaTools)
 */
public record CatalogRules(boolean shared, boolean sourceRequired) {}
