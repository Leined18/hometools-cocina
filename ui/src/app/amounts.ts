import { Ingredient, MeasureUnit } from './recipes.api';

/** «1,2 kg», «300 g», «2». Las unidades sueltas van sin abreviatura: se leen junto al nombre. */
export function formatAmount(quantity: number, unit: MeasureUnit): string {
  if (unit === 'UNIT') {
    return `${quantity}`;
  }
  const [small, big] = unit === 'GRAM' ? ['g', 'kg'] : ['ml', 'l'];
  return quantity >= 1000
    ? `${(quantity / 1000).toLocaleString('es', { maximumFractionDigits: 2 })} ${big}`
    : `${quantity} ${small}`;
}

/** La cantidad de un ingrediente para otro número de personas. Medio huevo se redondea a uno. */
export function scaled(ingredient: Ingredient, from: number, to: number): number | null {
  if (ingredient.quantity === null) {
    return null;
  }
  const exact = (ingredient.quantity * to) / from;
  return ingredient.unit === 'UNIT' ? Math.ceil(exact - 1e-9) : Math.max(1, Math.round(exact));
}

const UNITS: Record<string, [MeasureUnit, number]> = {
  g: ['GRAM', 1],
  gr: ['GRAM', 1],
  gramo: ['GRAM', 1],
  gramos: ['GRAM', 1],
  kg: ['GRAM', 1000],
  kilo: ['GRAM', 1000],
  kilos: ['GRAM', 1000],
  ml: ['MILLILITER', 1],
  cl: ['MILLILITER', 10],
  l: ['MILLILITER', 1000],
  litro: ['MILLILITER', 1000],
  litros: ['MILLILITER', 1000],
};

const LINE = /^(?:(\d+)\s*\/\s*(\d+)|(\d+(?:[.,]\d+)?))\s*(.*)$/;

/** Entiende «300 g de lentejas», «1,5 l de leche», «2 huevos» o «sal». Una línea vacía no es un ingrediente. */
export function parseIngredient(line: string): Ingredient | null {
  const text = line.trim().replace(/\s+/g, ' ');
  if (!text) {
    return null;
  }
  const match = LINE.exec(text);
  if (!match || !match[4]) {
    return { name: capitalize(text), quantity: null, unit: null };
  }
  const amount = match[1]
    ? Number(match[1]) / Math.max(1, Number(match[2]))
    : Number(match[3].replace(',', '.'));
  const [first, ...rest] = match[4].split(' ');
  const measure = rest.length ? UNITS[first.toLowerCase().replace('.', '')] : undefined;
  const name = (measure ? rest.join(' ') : match[4]).replace(/^de(l)? /i, '');
  const [unit, factor] = measure ?? (['UNIT', 1] as const);
  const quantity = unit === 'UNIT' ? Math.ceil(amount) : Math.round(amount * factor);
  return quantity > 0
    ? { name: capitalize(name), quantity, unit }
    : { name: capitalize(name), quantity: null, unit: null };
}

/** Lo contrario de `parseIngredient`, para volver a editarlo. */
export function writeIngredient({ name, quantity, unit }: Ingredient): string {
  if (quantity === null || unit === null) {
    return name;
  }
  const measure = unit === 'GRAM' ? ' g' : unit === 'MILLILITER' ? ' ml' : '';
  return `${quantity}${measure} ${name}`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
