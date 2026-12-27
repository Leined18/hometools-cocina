import { Meal, Recipe } from './recipes.api';

/** El menú propone estas tres comidas. */
export const DAILY_MEALS: readonly Meal[] = ['BREAKFAST', 'LUNCH', 'DINNER'];

/** `2026-12-27`, en la hora de quien mira. */
export function dayKey(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/**
 * La receta que toca ese día. Todo el día es la misma, y `changes` (las veces que se ha pulsado «Otra») recorre las
 * demás en un orden al azar sin repetir hasta que se acaban.
 */
export function pick(
  recipes: readonly Recipe[],
  meal: Meal,
  day: string,
  changes: number,
): Recipe | null {
  const options = recipes
    .filter((recipe) => recipe.meal === meal)
    .map((recipe) => ({ recipe, order: hash(`${day}/${recipe.id}`) }))
    .sort((a, b) => a.order - b.order || a.recipe.id.localeCompare(b.recipe.id));
  return options.length ? options[changes % options.length].recipe : null;
}

/** FNV-1a con una mezcla final, para que dos días seguidos no den órdenes parecidos. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  }
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 13)) >>> 0;
}
