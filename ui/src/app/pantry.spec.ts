import { coverageOf, findItem, missingOf, needsOf } from './pantry';
import { StockItem } from './pantry.api';
import { MeasureUnit, Recipe } from './recipes.api';

let id = 0;
const item = (
  name: string,
  quantity = 1,
  unit: MeasureUnit = 'UNIT',
  category: string | null = 'Comida',
): StockItem => ({ id: `${id++}`, name, quantity, unit, category });

const found = (ingredient: string, ...names: string[]) =>
  findItem(
    ingredient,
    names.map((name) => item(name)),
  )?.name ?? null;

describe('findItem', () => {
  it('ignores plurals, accents, brands and packaging', () => {
    expect(found('Huevo', 'Huevos camperos')).toBe('Huevos camperos');
    expect(found('Limón', 'LIMONES')).toBe('LIMONES');
    expect(found('Nueces', 'Nuez pelada')).toBe('Nuez pelada');
    expect(found('Atún', 'Lata de atún')).toBe('Lata de atún');
    expect(found('Pollo', 'Pechuga de pollo')).toBe('Pechuga de pollo');
    expect(found('Aceite de oliva', 'Aceite de oliva virgen extra')).toBe(
      'Aceite de oliva virgen extra',
    );
  });

  it('does not confuse an ingredient with another product', () => {
    expect(found('Pan', 'Pan rallado')).toBeNull();
    expect(found('Tomate', 'Salsa de tomate', 'Tomate frito')).toBeNull();
    expect(found('Tomate frito', 'Tomate')).toBeNull();
    expect(found('Leche', 'Leche condensada', 'Leche corporal')).toBeNull();
    expect(found('Naranja', 'Zumo de naranja')).toBeNull();
    expect(findItem('Limón', [item('Limón', 1, 'UNIT', 'Limpieza')])).toBeNull();
  });

  it('prefers the closest one that is not finished', () => {
    expect(found('Leche', 'Leche entera Asturiana', 'Leche')).toBe('Leche');
    const items = [item('Leche', 0), item('Leche entera', 2)];
    expect(findItem('Leche', items)?.name).toBe('Leche entera');
  });
});

describe('needsOf', () => {
  const recipe = {
    servings: 4,
    ingredients: [
      { name: 'Huevo', quantity: 6, unit: 'UNIT' },
      { name: 'Patata', quantity: 4, unit: 'UNIT' },
      { name: 'Aceite de oliva', quantity: 200, unit: 'MILLILITER' },
      { name: 'Cebolla', quantity: 1, unit: 'UNIT' },
      { name: 'Sal', quantity: null, unit: null },
    ],
  } as Recipe;
  const items = [
    item('Huevos', 12),
    item('Patatas', 2000, 'GRAM'),
    item('Aceite de oliva', 50, 'MILLILITER'),
    item('Cebolla', 0),
  ];

  it('says what there is for the chosen servings', () => {
    expect(needsOf(recipe, 4, items).map((n) => n.state)).toEqual([
      'enough',
      'some',
      'short',
      'none',
      'taste',
    ]);
    expect(needsOf(recipe, 1, items)[2].state).toBe('enough');
    expect(needsOf(recipe, 12, items)[0].state).toBe('short');
  });

  it('counts what matters and buys only the difference', () => {
    const needs = needsOf(recipe, 4, items);
    expect(coverageOf(needs)).toEqual({ have: 2, total: 4 });
    expect(missingOf(needs).map((n) => [n.ingredient.name, n.amount])).toEqual([
      ['Aceite de oliva', 150],
      ['Cebolla', 1],
    ]);
  });
});
