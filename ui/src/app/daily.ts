import { Meal, Recipe } from './recipes.api';

/** El menú propone estas tres comidas. */
export const DAILY_MEALS: readonly Meal[] = ['BREAKFAST', 'LUNCH', 'DINNER'];

/** `2026-12-27`, en la hora de quien mira. */
export function dayKey(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function dateOf(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

export function addDays(day: string, n: number): string {
  const date = dateOf(day);
  date.setDate(date.getDate() + n);
  return dayKey(date);
}

/** 0 es lunes. */
export function weekdayOf(day: string): number {
  return (dateOf(day).getDay() + 6) % 7;
}

/** Los siete días, de lunes a domingo, de la semana de ese día. */
export function weekOf(day: string): string[] {
  const monday = addDays(day, -weekdayOf(day));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Todos los días del mes de ese día. */
export function monthOf(day: string): string[] {
  const first = `${day.slice(0, 8)}01`;
  const date = dateOf(first);
  const length = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return Array.from({ length }, (_, i) => addDays(first, i));
}

/**
 * Las recetas para esa comida de ese día: la primera es la que toca y las demás, las que va dando «Otra».
 *
 * El orden es al azar pero siempre el mismo para la misma semana, así que en una semana no se repite ninguna mientras
 * haya siete. «Otra» da antes las que no están en el menú de esa semana.
 */
export function proposals(recipes: readonly Recipe[], meal: Meal, day: string): Recipe[] {
  const weekday = weekdayOf(day);
  const week = addDays(day, -weekday);
  const all = recipes
    .filter((recipe) => recipe.meal === meal)
    .map((recipe) => ({ recipe, order: hash(`${week}/${recipe.id}`) }))
    .sort((a, b) => a.order - b.order || a.recipe.id.localeCompare(b.recipe.id))
    .map(({ recipe }) => recipe);
  if (!all.length) {
    return [];
  }
  const own = all[weekday % all.length];
  const spare = all.slice(7);
  const from = spare.length ? weekday % spare.length : 0;
  return [
    own,
    ...spare.slice(from),
    ...spare.slice(0, from),
    ...all.slice(0, 7).filter((recipe) => recipe !== own),
  ];
}

/** FNV-1a con una mezcla final, para que dos semanas seguidas no den órdenes parecidos. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  }
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 13)) >>> 0;
}
