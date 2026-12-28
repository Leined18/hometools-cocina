import { computed, Injectable, signal } from '@angular/core';
import { addDays, DAILY_MEALS, dayKey, proposals, weekOf } from './daily';
import { Meal, Recipe } from './recipes.api';
import { recall, remember } from './storage';

/** Un hueco del menú: qué se come tal día. */
export interface Slot {
  day: string;
  meal: Meal;
  recipe: Recipe;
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
    const options = proposals(this.recipes(), meal, day);
    const now = options.indexOf(this.recipe(day, meal)!);
    const next = options[(now + 1) % options.length] ?? null;
    if (next) {
      this.save({ ...this.menu(), [day]: { ...this.menu()[day], [meal]: next.id } });
    }
    return next;
  }

  private save(menu: Menu): void {
    this.menu.set(menu);
    remember('menu', menu);
  }
}
