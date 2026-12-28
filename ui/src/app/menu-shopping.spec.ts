import { addUp, lacksOf } from './menu-shopping';
import { Slot } from './menu.store';
import { StockItem } from './pantry.api';
import { Ingredient } from './recipes.api';

const slot = (day: string, ...ingredients: Ingredient[]) =>
  ({ day, meal: 'LUNCH', recipe: { ingredients } }) as unknown as Slot;
const eggs = (quantity: number, name = 'Huevo'): Ingredient => ({ name, quantity, unit: 'UNIT' });
const item = (name: string, quantity: number, unit = 'UNIT') =>
  ({ id: name, name, category: 'Comida', quantity, unit }) as StockItem;

describe('lacksOf', () => {
  it('spends what there is day by day and adds up what is missing', () => {
    const slots = [slot('d1', eggs(4)), slot('d2', eggs(4, 'Huevos')), slot('d3', eggs(2))];
    const lacks = lacksOf(slots, [item('Huevos', 6)]);
    expect(lacks.get('d1/LUNCH')).toEqual([]);
    expect(lacks.get('d2/LUNCH')).toEqual([{ name: 'Huevos', amount: 2, unit: 'UNIT' }]);
    expect(addUp([...lacks.values()].flat())).toEqual([
      { name: 'Huevos', amount: 4, unit: 'UNIT' },
    ]);
  });

  it('does not ask for what is to taste or measured in another way', () => {
    const salt: Ingredient = { name: 'Sal', quantity: null, unit: null };
    const tomato: Ingredient = { name: 'Tomate', quantity: 300, unit: 'GRAM' };
    expect(lacksOf([slot('d1', salt, tomato)], [item('Tomates', 2)]).get('d1/LUNCH')).toEqual([]);
  });
});
