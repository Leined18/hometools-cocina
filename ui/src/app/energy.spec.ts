import { energyOf, suits } from './energy';

const recipe = (minutes: number, ...steps: string[]) => ({ minutes, steps });

describe('energyOf', () => {
  it('asks little for what is quick, uses one pan and needs almost no knife', () => {
    const easy = recipe(12, 'Bate los huevos.', 'Cuájalos en la sartén.', 'Corta el pan.');
    expect(energyOf(easy)).toBe('LOW');
    expect(energyOf({ ...easy, minutes: 25 })).toBe('NORMAL');
  });

  it('counts the pans and the chopping, not only the time', () => {
    expect(energyOf(recipe(15, 'Cuece la pasta.', 'Dora el ajo en la sartén.'))).toBe('NORMAL');
    expect(energyOf(recipe(15, 'Pica la cebolla.', 'Trocea el tomate.'))).toBe('NORMAL');
    expect(energyOf(recipe(30, 'Cuécelo.', 'Dóralo en la sartén.', 'Tritúralo.'))).toBe('HIGH');
    expect(energyOf(recipe(60, 'Hornea.'))).toBe('HIGH');
  });

  it('leaves everything open when there is energy', () => {
    const long = recipe(60, 'Hornea.');
    expect(suits(long, 'HIGH')).toBe(true);
    expect(suits(long, 'LOW')).toBe(false);
    expect(suits(recipe(5, 'Mezcla.'), 'NORMAL')).toBe(true);
  });
});
