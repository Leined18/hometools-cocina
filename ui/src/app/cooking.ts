import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of } from 'rxjs';
import { formatAmount } from './amounts';
import { Dialog } from './dialog';
import { Icon } from './icon';
import { MealArt } from './meal-art';
import { Need, needsOf } from './pantry';
import { StockItem } from './pantry.api';
import { PantryStore } from './pantry.store';
import { MeasureUnit, Recipe } from './recipes.api';
import { recall, remember } from './storage';

/** La receta que se está cocinando. Se recuerda en este dispositivo para no perderla al bloquear el móvil. */
export interface CookingSession {
  recipeId: string;
  servings: number;
  ingredients: number[];
  steps: number[];
}

interface Spending {
  item: StockItem;
  amount: number;
  status: 'pending' | 'done' | 'failed';
}

const isNumbers = (v: unknown): v is number[] =>
  Array.isArray(v) && v.every((n) => Number.isInteger(n));

export function recallCooking(): CookingSession | null {
  return recall('cocinando', (v): v is CookingSession => {
    const s = v as Partial<CookingSession> | null;
    return (
      typeof s?.recipeId === 'string' &&
      Number.isInteger(s.servings) &&
      s.servings! > 0 &&
      isNumbers(s.ingredients) &&
      isNumbers(s.steps)
    );
  });
}

/** Cocinar: preparar los ingredientes, seguir los pasos y, al terminar, restar lo gastado en Almacén. */
@Component({
  selector: 'ht-cooking',
  imports: [Dialog, Icon, MealArt],
  templateUrl: './cooking.html',
  styleUrl: './cooking.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Cooking {
  readonly recipe = input.required<Recipe>();
  readonly start = input.required<CookingSession>();
  /** Con cuántos productos se ha actualizado Almacén. */
  readonly finished = output<number>();
  readonly left = output<void>();

  protected readonly pantry = inject(PantryStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly finishDialog = viewChild.required<Dialog>('finishDialog');

  private readonly changes = signal<Pick<CookingSession, 'ingredients' | 'steps'> | null>(null);
  protected readonly progress = computed(() => this.changes() ?? this.start());
  protected readonly needs = computed(() =>
    needsOf(this.recipe(), this.start().servings, this.pantry.items()),
  );
  protected readonly current = computed(() =>
    this.recipe().steps.findIndex((_, i) => !this.progress().steps.includes(i)),
  );
  protected readonly percent = computed(() =>
    Math.round((this.progress().steps.length / this.recipe().steps.length) * 100),
  );

  protected readonly spending = signal<Spending[]>([]);
  protected readonly busy = signal(false);
  protected readonly failed = computed(() => this.spending().some((s) => s.status === 'failed'));

  constructor() {
    effect(() => {
      const { recipeId, servings } = this.start();
      remember('cocinando', { recipeId, servings, ...this.pick(this.progress()) });
    });
  }

  private pick({ ingredients, steps }: Pick<CookingSession, 'ingredients' | 'steps'>) {
    return { ingredients, steps };
  }

  protected toggle(list: 'ingredients' | 'steps', index: number): void {
    const now = this.pick(this.progress());
    const marked = now[list].includes(index)
      ? now[list].filter((i) => i !== index)
      : [...now[list], index];
    this.changes.set({ ...now, [list]: marked });
  }

  protected amountOf(need: Need): string {
    return need.amount === null
      ? 'al gusto'
      : formatAmount(need.amount, need.ingredient.unit ?? 'UNIT');
  }

  protected format(quantity: number, unit: MeasureUnit): string {
    return formatAmount(quantity, unit) + (unit === 'UNIT' ? ' ud' : '');
  }

  // --- Terminar ---
  protected finish(): void {
    // Dos ingredientes pueden salir del mismo producto: se resta una sola vez, con la suma.
    const byItem = new Map<string, Spending>();
    for (const { item, amount, ingredient, state } of this.needs()) {
      if (!this.pantry.connected() || !item || item.quantity === 0 || state === 'taste') {
        continue;
      }
      // En otra medida no se puede calcular: empieza en 0 y lo dice quien cocina.
      const spent = item.unit === ingredient.unit ? amount! : 0;
      const before = byItem.get(item.id)?.amount ?? 0;
      byItem.set(item.id, {
        item,
        amount: Math.min(before + spent, item.quantity),
        status: 'pending',
      });
    }
    this.spending.set([...byItem.values()]);
    if (byItem.size) {
      this.finishDialog().open();
    } else {
      this.end(0);
    }
  }

  protected setAmount(index: number, value: string): void {
    this.spending.update((all) =>
      all.map((s, i) =>
        i === index
          ? {
              ...s,
              amount: Math.min(s.item.quantity, Math.max(0, Math.round(Number(value) || 0))),
            }
          : s,
      ),
    );
  }

  /** Resta lo indicado. Si algo falla, lo ya restado no se repite al reintentar. */
  protected confirm(): void {
    const pending = this.spending().filter((s) => s.status !== 'done' && s.amount > 0);
    const count = () => this.spending().filter((s) => s.status === 'done' && s.amount > 0).length;
    if (!pending.length) {
      this.end(count());
      return;
    }
    this.busy.set(true);
    forkJoin(
      pending.map((s) =>
        this.pantry.consume(s.item, s.amount).pipe(
          map(() => ({ id: s.item.id, status: 'done' as const })),
          catchError(() => of({ id: s.item.id, status: 'failed' as const })),
        ),
      ),
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((results) => {
        this.busy.set(false);
        const status = new Map(results.map((r) => [r.id, r.status]));
        this.spending.update((all) =>
          all.map((s) => ({ ...s, status: status.get(s.item.id) ?? s.status })),
        );
        if (!this.failed()) {
          this.end(count());
        }
      });
  }

  protected end(updated: number): void {
    this.finishDialog().close();
    remember('cocinando', null);
    this.finished.emit(updated);
  }
}
