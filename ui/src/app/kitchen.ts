import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, Observable, of } from 'rxjs';
import { formatAmount } from './amounts';
import { Cooking, CookingSession, recallCooking } from './cooking';
import { DAILY_MEALS, dayKey, pick } from './daily';
import { initialHash, recipeIdFromHash } from './deep-link';
import { Dialog } from './dialog';
import { Icon } from './icon';
import { MealArt } from './meal-art';
import { coverageOf, Coverage, fold, missingOf, Need, needsOf } from './pantry';
import { PantryStore } from './pantry.store';
import { toUiProblem, UiProblem } from './problem';
import { RecipeForm } from './recipe-form';
import { Meal, MEALS, Recipe, RecipeInput, RecipesApi } from './recipes.api';
import { recall, remember } from './storage';

type Filter = Meal | 'ALL' | 'SAVED' | 'MINE';

/** Cuántas veces se ha pedido otra receta hoy, por comida. */
interface DayChanges {
  day: string;
  changes: Partial<Record<Meal, number>>;
}

const FILTERS: readonly { id: Filter; name: string }[] = [
  { id: 'ALL', name: 'Todas' },
  { id: 'SAVED', name: 'Guardadas' },
  { id: 'MINE', name: 'Mías' },
  ...MEALS,
];

const MAX_SERVINGS = 50;

/** La cocina: el menú de hoy, el recetario y la receta que se está cocinando. */
@Component({
  selector: 'ht-kitchen',
  imports: [Cooking, Dialog, Icon, MealArt, RecipeForm],
  templateUrl: './kitchen.html',
  styleUrl: './kitchen.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Kitchen {
  private readonly api = inject(RecipesApi);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly pantry = inject(PantryStore);

  private readonly detail = viewChild.required<Dialog>('detail');
  private readonly formDialog = viewChild.required<Dialog>('formDialog');
  private readonly confirmDialog = viewChild.required<Dialog>('confirmDialog');
  private readonly recipeForm = viewChild.required(RecipeForm);

  protected readonly filters = FILTERS;
  protected readonly recipes = signal<Recipe[] | null>(null);
  protected readonly loadProblem = signal<UiProblem | null>(null);
  protected readonly view = signal<'today' | 'recipes'>('today');
  protected readonly toast = signal('');
  private toastTimer?: ReturnType<typeof setTimeout>;

  // --- Hoy ---
  private readonly today = dayKey(new Date());
  private readonly changes = signal<DayChanges['changes']>(this.recallChanges());
  protected readonly menu = computed(() =>
    DAILY_MEALS.map((meal) => ({
      meal,
      name: MEALS.find((m) => m.id === meal)!.name,
      recipe: pick(this.recipes() ?? [], meal, this.today, this.changes()[meal] ?? 0),
    })),
  );

  // --- Recetas ---
  protected readonly text = signal('');
  protected readonly filter = signal<Filter>('ALL');
  /** Cuánto hay en casa de cada receta. Vacío si Almacén no responde. */
  protected readonly coverage = computed(() => {
    const items = this.pantry.items();
    return new Map<string, Coverage>(
      this.pantry.connected()
        ? (this.recipes() ?? []).map((r) => [r.id, coverageOf(needsOf(r, r.servings, items))])
        : [],
    );
  });
  /** Con Almacén conectado, primero lo que se puede hacer con lo que hay. */
  protected readonly shown = computed(() => {
    const words = fold(this.text()).split(/\s+/).filter(Boolean);
    const filter = this.filter();
    const missing = (r: Recipe) => {
      const c = this.coverage().get(r.id);
      return c ? c.total - c.have : 0;
    };
    return (this.recipes() ?? [])
      .filter((r) =>
        filter === 'ALL'
          ? true
          : filter === 'SAVED'
            ? r.saved
            : filter === 'MINE'
              ? r.mine
              : r.meal === filter,
      )
      .filter((r) => {
        const all = fold([r.name, ...r.ingredients.map((i) => i.name)].join(' '));
        return words.every((word) => all.includes(word));
      })
      .sort((a, b) => missing(a) - missing(b));
  });

  // --- Ficha ---
  private readonly selectedId = signal<string | null>(null);
  protected readonly selected = computed(
    () => this.recipes()?.find((r) => r.id === this.selectedId()) ?? null,
  );
  protected readonly servings = signal(2);
  protected readonly needs = computed(() => {
    const recipe = this.selected();
    return recipe ? needsOf(recipe, this.servings(), this.pantry.items()) : [];
  });
  protected readonly missing = computed(() =>
    this.pantry.connected() ? missingOf(this.needs()) : [],
  );
  protected readonly shopping = signal<'idle' | 'busy' | 'done'>('idle');
  protected readonly actionProblem = signal<string | null>(null);

  // --- Alta, edición y borrado ---
  protected readonly editing = signal<Recipe | null>(null);
  protected readonly saving = signal(false);
  protected readonly formProblem = signal<UiProblem | null>(null);

  // --- Cocinando ---
  protected readonly cooking = signal<CookingSession | null>(recallCooking());
  protected readonly atStove = signal(false);
  protected readonly cookingRecipe = computed(
    () => this.recipes()?.find((r) => r.id === this.cooking()?.recipeId) ?? null,
  );

  constructor() {
    this.load();
    this.run(this.pantry.load());

    // Enlaces del buscador universal con la app ya abierta. Los que la abren se miran al cargar las recetas.
    const onHashChange = () => this.openLink(location.hash);
    window.addEventListener('hashchange', onHashChange);
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('hashchange', onHashChange);
      clearTimeout(this.toastTimer);
    });
  }

  protected load(): void {
    this.loadProblem.set(null);
    this.api
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (recipes) => {
          this.recipes.set(recipes);
          this.openLink(initialHash);
        },
        error: (error) => this.loadProblem.set(toUiProblem(error)),
      });
  }

  private openLink(hash: string): void {
    const recipe = this.recipes()?.find((r) => r.id === recipeIdFromHash(hash));
    if (recipe) {
      this.open(recipe);
    }
  }

  // --- Hoy ---
  private recallChanges(): DayChanges['changes'] {
    const saved = recall('hoy', (v): v is DayChanges => {
      const d = v as Partial<DayChanges> | null;
      return d?.day === this.today && typeof d.changes === 'object' && d.changes !== null;
    });
    return saved?.changes ?? {};
  }

  protected another(meal: Meal): void {
    this.changes.update((all) => ({ ...all, [meal]: (all[meal] ?? 0) + 1 }));
    remember('hoy', { day: this.today, changes: this.changes() } satisfies DayChanges);
  }

  protected changeSpace(id: string): void {
    this.run(this.pantry.choose(id));
  }

  // --- Ficha ---
  protected open(recipe: Recipe): void {
    this.selectedId.set(recipe.id);
    this.servings.set(recipe.servings);
    this.shopping.set('idle');
    this.actionProblem.set(null);
    this.detail().open();
  }

  protected addServings(n: number): void {
    this.servings.update((s) => Math.min(MAX_SERVINGS, Math.max(1, s + n)));
    this.shopping.set('idle');
  }

  protected amountOf(need: Need): string {
    return need.amount === null
      ? 'al gusto'
      : formatAmount(need.amount, need.ingredient.unit ?? 'UNIT');
  }

  protected stockOf({ item, state }: Need): string {
    if (state === 'taste') {
      return '';
    }
    return state === 'none' || !item
      ? 'No hay'
      : `Hay ${formatAmount(item.quantity, item.unit)}${item.unit === 'UNIT' ? ' ud' : ''}`;
  }

  protected toggleSaved(recipe: Recipe): void {
    const saved = !recipe.saved;
    this.replace({ ...recipe, saved });
    this.api
      .setSaved(recipe, saved)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: (error) => {
          this.replace({ ...recipe, saved: !saved });
          this.actionProblem.set(toUiProblem(error).message);
        },
      });
  }

  /** Apunta en la lista de la compra lo que falta. Lo que ya estaba apuntado (409) también vale. */
  protected buyMissing(): void {
    this.shopping.set('busy');
    this.actionProblem.set(null);
    this.run(
      forkJoin(
        this.missing().map((need) =>
          this.pantry.buy(need.ingredient.name, need.amount, need.ingredient.unit).pipe(
            map(() => true),
            catchError((error) => of(toUiProblem(error).status === 409)),
          ),
        ),
      ).pipe(
        map((results) => {
          const ok = results.every(Boolean);
          this.shopping.set(ok ? 'done' : 'idle');
          this.actionProblem.set(
            ok ? null : 'No se ha podido apuntar todo en la compra. Inténtalo de nuevo.',
          );
        }),
      ),
    );
  }

  // --- Cocinar ---
  protected cook(recipe: Recipe): void {
    this.detail().close();
    this.cooking.set({
      recipeId: recipe.id,
      servings: this.servings(),
      ingredients: [],
      steps: [],
    });
    this.atStove.set(true);
    window.scrollTo({ top: 0 });
    // Otra persona de casa puede haber gastado algo desde que se abrió.
    this.run(this.pantry.load());
  }

  protected backToStove(): void {
    this.cooking.set(recallCooking() ?? this.cooking());
    this.atStove.set(true);
  }

  protected finished(updated: number): void {
    this.atStove.set(false);
    this.cooking.set(null);
    this.say(
      updated
        ? `¡Buen provecho! ${updated === 1 ? '1 producto actualizado' : `${updated} productos actualizados`} en Almacén`
        : '¡Buen provecho!',
    );
  }

  // --- Alta, edición y borrado ---
  protected startCreate(): void {
    this.edit(null, null);
  }

  /** Una receta incluida no se cambia: se abre como una nueva a partir de ella. */
  protected startEdit(recipe: Recipe): void {
    this.detail().close();
    this.edit(recipe, recipe.mine ? recipe : null);
  }

  private edit(content: Recipe | null, target: Recipe | null): void {
    this.editing.set(target);
    this.formProblem.set(null);
    this.recipeForm().load(content);
    this.formDialog().open();
  }

  protected save(input: RecipeInput): void {
    const current = this.editing();
    this.saving.set(true);
    this.formProblem.set(null);
    (current ? this.api.update(current, input) : this.api.create(input))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.saving.set(false);
          this.formDialog().close();
          if (current) {
            this.replace(saved);
          } else {
            this.recipes.update((all) => [saved, ...(all ?? [])]);
          }
          this.say(`«${saved.name}» guardada`);
        },
        error: (error) => {
          this.saving.set(false);
          this.formProblem.set(toUiProblem(error));
        },
      });
  }

  protected askDelete(): void {
    this.detail().close();
    this.formProblem.set(null);
    this.confirmDialog().open();
  }

  protected confirmDelete(recipe: Recipe): void {
    this.saving.set(true);
    this.api
      .delete(recipe)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.confirmDialog().close();
          this.recipes.update((all) => (all ?? []).filter((r) => r.id !== recipe.id));
          this.say(`«${recipe.name}» eliminada`);
        },
        error: (error) => {
          this.saving.set(false);
          this.formProblem.set(toUiProblem(error));
        },
      });
  }

  private replace(recipe: Recipe): void {
    this.recipes.update((all) => (all ?? []).map((r) => (r.id === recipe.id ? recipe : r)));
  }

  private say(text: string): void {
    clearTimeout(this.toastTimer);
    this.toast.set(text);
    this.toastTimer = setTimeout(() => this.toast.set(''), 4000);
  }

  private run(work: Observable<unknown>): void {
    work.pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }
}
