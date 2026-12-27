package com.hometools.apps.cocina.domain.model;

/**
 * Un ingrediente de la receta.
 *
 * @param quantity para todas las raciones de la receta; {@code null} si es al gusto (sal, especias)
 * @param unit     {@code null} si es al gusto
 */
public record Ingredient(String name, Integer quantity, MeasureUnit unit) {

    public static final int NAME_MAX = 80;
    public static final int QUANTITY_MAX = 100_000;

    public Ingredient {
        name = Text.checkLength("ingredients", Text.normalize(name), NAME_MAX);
        if (name == null) {
            throw new DomainValidationException("ingredients", "Escribe el nombre de cada ingrediente");
        }
        if (quantity == null) {
            unit = null;
        } else {
            if (quantity < 1 || quantity > QUANTITY_MAX) {
                throw new DomainValidationException(
                        "ingredients", "La cantidad de «" + name + "» debe estar entre 1 y " + QUANTITY_MAX);
            }
            unit = unit == null ? MeasureUnit.UNIT : unit;
        }
    }
}
