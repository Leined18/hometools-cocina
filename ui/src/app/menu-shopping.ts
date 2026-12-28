import { Slot } from './menu.store';
import { findItem, words } from './pantry';
import { StockItem } from './pantry.api';
import { MeasureUnit } from './recipes.api';

/** Un ingrediente que no hay, o del que no hay bastante. */
export interface Lack {
  name: string;
  amount: number;
  unit: MeasureUnit;
}

export const slotKey = (slot: Pick<Slot, 'day' | 'meal'>) => `${slot.day}/${slot.meal}`;

/** Dos nombres del mismo ingrediente: «Huevo» y «Huevos». */
export const sameName = (a: string, b: string) => words(a).join(' ') === words(b).join(' ');

/**
 * Lo que falta para cada comida, gastando lo que hay en casa en orden: si los huevos se acaban el martes, faltan el
 * miércoles. Lo que Almacén mide de otra forma se da por bueno, como en la ficha.
 */
export function lacksOf(slots: readonly Slot[], items: readonly StockItem[]): Map<string, Lack[]> {
  const found = new Map<string, StockItem | null>();
  const left = new Map<string, number>();
  return new Map(
    slots.map((slot) => [
      slotKey(slot),
      slot.recipe.ingredients.flatMap(({ name, quantity, unit }) => {
        if (quantity === null || unit === null) {
          return [];
        }
        if (!found.has(name)) {
          found.set(name, findItem(name, items));
        }
        const item = found.get(name);
        if (!item || item.quantity === 0) {
          return [{ name, amount: quantity, unit }];
        }
        if (item.unit !== unit) {
          return [];
        }
        const have = left.get(item.id) ?? item.quantity;
        left.set(item.id, Math.max(0, have - quantity));
        return have < quantity ? [{ name, amount: quantity - have, unit }] : [];
      }),
    ]),
  );
}

/** Suma lo mismo que falta en varias comidas. */
export function addUp(lacks: readonly Lack[]): Lack[] {
  const total = new Map<string, Lack>();
  for (const lack of lacks) {
    const key = `${words(lack.name).join(' ')}/${lack.unit}`;
    const before = total.get(key);
    total.set(key, before ? { ...before, amount: before.amount + lack.amount } : lack);
  }
  return [...total.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}
