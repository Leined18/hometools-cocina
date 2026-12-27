import { formatAmount, parseIngredient, scaled, writeIngredient } from './amounts';

describe('amounts', () => {
  it('understands how people write ingredients', () => {
    expect(parseIngredient('300 g de lentejas')).toEqual({
      name: 'Lentejas',
      quantity: 300,
      unit: 'GRAM',
    });
    expect(parseIngredient('1,5 kg patatas')).toEqual({
      name: 'Patatas',
      quantity: 1500,
      unit: 'GRAM',
    });
    expect(parseIngredient('250ml de leche')?.quantity).toBe(250);
    expect(parseIngredient('2 huevos')).toEqual({ name: 'Huevos', quantity: 2, unit: 'UNIT' });
    expect(parseIngredient('1/2 cebolla')).toEqual({ name: 'Cebolla', quantity: 1, unit: 'UNIT' });
    expect(parseIngredient(' sal ')).toEqual({ name: 'Sal', quantity: null, unit: null });
    expect(parseIngredient('  ')).toBeNull();
  });

  it('does not take the first letter of a name for a unit', () => {
    expect(parseIngredient('2 limones')).toEqual({ name: 'Limones', quantity: 2, unit: 'UNIT' });
    expect(parseIngredient('1 litro')).toEqual({ name: 'Litro', quantity: 1, unit: 'UNIT' });
  });

  it('writes back what it read', () => {
    for (const line of ['300 g Lentejas', '2 Huevos', '200 ml Leche', 'Sal']) {
      expect(writeIngredient(parseIngredient(line)!)).toBe(line);
    }
  });

  it('scales to other servings, with whole pieces', () => {
    expect(scaled({ name: 'Huevo', quantity: 3, unit: 'UNIT' }, 4, 2)).toBe(2);
    expect(scaled({ name: 'Arroz', quantity: 320, unit: 'GRAM' }, 4, 3)).toBe(240);
    expect(scaled({ name: 'Sal', quantity: null, unit: null }, 4, 3)).toBeNull();
  });

  it('formats big amounts in kilos and litres', () => {
    expect(formatAmount(1200, 'GRAM')).toBe('1,2 kg');
    expect(formatAmount(900, 'MILLILITER')).toBe('900 ml');
    expect(formatAmount(3, 'UNIT')).toBe('3');
  });
});
