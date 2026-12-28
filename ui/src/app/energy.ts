import type { Recipe } from './recipes.api';

/** Con cuánta energía se llega hoy a la cocina. */
export type Energy = 'LOW' | 'NORMAL' | 'HIGH';

export interface EnergyInfo {
  id: Energy;
  name: string;
  /** Lo que se va a proponer, dicho en una frase. */
  promise: string;
}

export const ENERGIES: readonly EnergyInfo[] = [
  {
    id: 'LOW',
    name: 'Sin fuerzas',
    promise: '20 minutos, un solo cacharro y casi nada que cortar',
  },
  { id: 'NORMAL', name: 'Normal', promise: 'Algo rico sin pasar la tarde en la cocina' },
  { id: 'HIGH', name: 'Con ganas', promise: 'Hoy se cocina con calma: vale todo' },
];

const RANK: Record<Energy, number> = { LOW: 0, NORMAL: 1, HIGH: 2 };

/** Cada una de estas cosas es algo que después hay que fregar. */
const COOKWARE = [
  /\b(olla|cazuela|cuec\w*|hierv\w*|hervir)\b/,
  /\b(sarten|plancha|dora(los|las|lo|la)?|sofri\w*|saltea\w*|frie\w*|cuaja)\b/,
  /\b(horno|hornea\w*)\b/,
  /\bfreidora\b/,
  /\b(tritura\w*|batidora)\b/,
];
const KNIFE = /\b(cort\w*|pica(las|los|la|lo)?|picad\w*|troce\w*|pela(las|los)?|ralla|lamin\w*)\b/;

/**
 * Cuánta energía pide una receta, por su tiempo, sus cacharros, sus pasos y lo que hay que cortar. Se lee de la propia
 * receta, así que vale igual para las que escribe cada persona.
 */
export function energyOf(recipe: Pick<Recipe, 'minutes' | 'steps'>): Energy {
  const steps = recipe.steps.map(plain);
  const cookware = COOKWARE.filter((sign) => steps.some((step) => sign.test(step))).length;
  const chopping = steps.filter((step) => KNIFE.test(step)).length;
  if (recipe.minutes <= 20 && cookware <= 1 && chopping <= 1 && steps.length <= 5) {
    return 'LOW';
  }
  return recipe.minutes >= 45 || cookware >= 3 || steps.length >= 7 ? 'HIGH' : 'NORMAL';
}

/** Con ganas vale todo; sin fuerzas, solo lo que no pide nada. */
export function suits(recipe: Pick<Recipe, 'minutes' | 'steps'>, energy: Energy): boolean {
  return RANK[energyOf(recipe)] <= RANK[energy];
}

function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
