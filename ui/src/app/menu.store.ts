import { computed, Injectable, signal } from '@angular/core';
import { addDays, DAILY_MEALS, dayKey, proposals, weekOf } from './daily';
import { ENERGIES, Energy, suits } from './energy';
import { Meal, Recipe } from './recipes.api';
import { recall, remember } from './storage';

/** Un hueco del menú: qué se come tal día. */
export interface Slot {
  day: string;
  meal: Meal;
  recipe: Recipe;
}

/** Cómo se llega hoy, y qué había en el menú antes de decirlo. */
interface EnergyToday {
  day: string;
  level: Energy;
  planned: Partial<Record<Meal, string>>;
}

type Menu = Record<string, Partial<Record<Meal, string>>>;

/**
 * El menú de cada día. Sale al azar, pero el de esta semana y la siguiente se guarda en el dispositivo: si no, al
 * escribir una receta nueva cambiaría un menú para el que quizá ya se ha hecho la compra.
 */
@Injectable({ providedIn: 'root' })
export class MenuStore {
  readonly today = dayKey(new Date());
  readonly thisWeek = weekOf(this.today);
  readonly nextWeek = weekOf(addDays(this.today, 7));

  private readonly recipes = signal<readonly Recipe[]>([]);
  private readonly byId = computed(() => new Map(this.recipes().map((r) => [r.id, r])));
  private readonly menu = signal<Menu>(
    recall('menu', (v): v is Menu => typeof v === 'object' && v !== null && !Array.isArray(v)) ??
      {},
  );

  private readonly energyToday = signal<EnergyToday | null>(
    recall('energy', (v): v is EnergyToday => isEnergyOf(this.today, v)),
  );
  /** Con cuánta energía se llega hoy; null si aún no se ha dicho. */
  readonly energy = computed(() => this.energyToday()?.level ?? null);

  /**
   * Ajusta el menú de hoy a la energía que hay. Lo planeado se queda si encaja, y vuelve si más tarde se tienen más
   * ganas: la compra ya podía estar hecha.
   */
  setEnergy(level: Energy): void {
    const planned = this.energyToday()?.planned ?? this.menu()[this.today] ?? {};
    const adapted: Partial<Record<Meal, string>> = {};
    for (const meal of DAILY_MEALS) {
      const plan = this.byId().get(planned[meal] ?? '');
      const fits = plan && suits(plan, level) ? plan : this.fitting(level, meal)[0];
      const id = (fits ?? plan)?.id;
      if (id) {
        adapted[meal] = id;
      }
    }
    this.energyToday.set({ day: this.today, level, planned });
    remember('energy', this.energyToday());
    this.save({ ...this.menu(), [this.today]: adapted });
  }

  use(recipes: readonly Recipe[]): void {
    this.recipes.set(recipes);
    const kept: Menu = {};
    for (const day of [...this.thisWeek, ...this.nextWeek]) {
      kept[day] = {};
      for (const meal of DAILY_MEALS) {
        const id = this.recipe(day, meal)?.id;
        if (id) {
          kept[day][meal] = id;
        }
      }
    }
    this.save(kept);
  }

  recipe(day: string, meal: Meal): Recipe | null {
    const kept = this.byId().get(this.menu()[day]?.[meal] ?? '');
    return kept?.meal === meal ? kept : (proposals(this.recipes(), meal, day)[0] ?? null);
  }

  slots(days: readonly string[]): Slot[] {
    return days.flatMap((day) =>
      DAILY_MEALS.flatMap((meal) => {
        const recipe = this.recipe(day, meal);
        return recipe ? [{ day, meal, recipe }] : [];
      }),
    );
  }

  /** Cambia la receta de ese día por la siguiente, y la devuelve. */
  another(day: string, meal: Meal): Recipe | null {
    const energy = day === this.today ? this.energy() : null;
    const fitting = energy ? this.fitting(energy, meal) : [];
    const options = fitting.length ? fitting : proposals(this.recipes(), meal, day);
    const now = options.indexOf(this.recipe(day, meal)!);
    const next = options[(now + 1) % options.length] ?? null;
    if (next) {
      this.save({ ...this.menu(), [day]: { ...this.menu()[day], [meal]: next.id } });
    }
    return next;
  }

  private fitting(level: Energy, meal: Meal): Recipe[] {
    const suitable = this.recipes().filter((recipe) => suits(recipe, level));
    return proposals(suitable, meal, this.today);
  }

  private save(menu: Menu): void {
    this.menu.set(menu);
    remember('menu', menu);
  }
}

function isEnergyOf(day: string, value: unknown): value is EnergyToday {
  const saved = value as Partial<EnergyToday> | null;
  return (
    typeof saved === 'object' &&
    saved?.day === day &&
    ENERGIES.some(({ id }) => id === saved.level) &&
    typeof saved.planned === 'object' &&
    saved.planned !== null
  );
}
