import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { formatAmount, parseIngredient, writeIngredient } from './amounts';
import { UiProblem } from './problem';
import { Ingredient, Meal, MEALS, Recipe, RecipeInput } from './recipes.api';

/** Alta y edición de una receta propia. Ingredientes y pasos se escriben como en un cuaderno, uno por línea. */
@Component({
  selector: 'ht-recipe-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      @if (problem(); as p) {
        <p class="alert alert-error" role="alert">{{ messageOf(p) }}</p>
      }
      <div class="form-grid">
        <label class="field field-wide">
          <span>Nombre</span>
          <input type="text" maxlength="120" formControlName="name" />
        </label>
        <label class="field">
          <span>Para</span>
          <select formControlName="meal">
            @for (meal of meals; track meal.id) {
              <option [value]="meal.id">{{ meal.name }}</option>
            }
          </select>
        </label>
        <div class="numbers">
          <label class="field">
            <span>Minutos</span>
            <input type="number" min="1" max="1440" inputmode="numeric" formControlName="minutes" />
          </label>
          <label class="field">
            <span>Personas</span>
            <input type="number" min="1" max="50" inputmode="numeric" formControlName="servings" />
          </label>
        </div>
        <label class="field field-wide">
          <span>Ingredientes, uno por línea</span>
          <textarea
            rows="6"
            formControlName="ingredients"
            placeholder="300 g de lentejas&#10;2 zanahorias&#10;sal"
            aria-describedby="understood"
          ></textarea>
        </label>
        <!-- Lo que se ha entendido: sin esto, un error de escritura se descubriría al cocinar. -->
        <p id="understood" class="understood field-wide">
          @for (i of understood(); track $index) {
            <span class="chip">{{ i.name }}{{ amount(i) }}</span>
          }
        </p>
        <label class="field field-wide">
          <span>Pasos, uno por línea</span>
          <textarea rows="6" formControlName="steps"></textarea>
        </label>
        <label class="field field-wide">
          <span>Nota (opcional)</span>
          <input type="text" maxlength="500" formControlName="notes" />
        </label>
      </div>
      @if (tried() && form.invalid) {
        <p class="field-error" role="alert">
          Falta algo: hacen falta el nombre, los minutos, las personas y al menos un ingrediente y
          un paso.
        </p>
      }
      <footer class="dialog-actions">
        <button type="button" class="button button-ghost" (click)="cancelled.emit()">
          Cancelar
        </button>
        <button type="submit" class="button button-primary" [disabled]="busy()">
          {{ busy() ? 'Guardando…' : 'Guardar' }}
        </button>
      </footer>
    </form>
  `,
  styles: `
    .form-grid {
      gap: 14px 16px;
    }
    .numbers {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .understood {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin: 0;
    }
    .understood:empty {
      display: none;
    }
    .understood .chip {
      white-space: normal;
    }
  `,
})
export class RecipeForm {
  readonly busy = input(false);
  readonly problem = input<UiProblem | null>(null);
  readonly submitted = output<RecipeInput>();
  readonly cancelled = output<void>();

  protected readonly meals = MEALS;
  protected readonly tried = signal(false);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    meal: ['LUNCH' as Meal],
    minutes: [30, [Validators.required, Validators.min(1), Validators.max(1440)]],
    servings: [2, [Validators.required, Validators.min(1), Validators.max(50)]],
    ingredients: ['', [Validators.required, Validators.pattern(/\S/)]],
    steps: ['', [Validators.required, Validators.pattern(/\S/)]],
    notes: [''],
  });
  private readonly ingredientText = toSignal(this.form.controls.ingredients.valueChanges, {
    initialValue: '',
  });
  protected readonly understood = computed(() => ingredientsOf(this.ingredientText()));

  /** Carga la receta (o vacía el formulario) antes de abrir el diálogo. */
  load(recipe: Recipe | null): void {
    this.tried.set(false);
    this.form.reset({
      name: recipe?.name ?? '',
      meal: recipe?.meal ?? 'LUNCH',
      minutes: recipe?.minutes ?? 30,
      servings: recipe?.servings ?? 2,
      ingredients: recipe?.ingredients.map(writeIngredient).join('\n') ?? '',
      steps: recipe?.steps.join('\n') ?? '',
      notes: recipe?.notes ?? '',
    });
  }

  protected amount({ quantity, unit }: Ingredient): string {
    return quantity === null || unit === null
      ? ' · al gusto'
      : ` · ${formatAmount(quantity, unit)}`;
  }

  protected messageOf(problem: UiProblem): string {
    return Object.values(problem.fieldErrors)[0] ?? problem.message;
  }

  protected submit(): void {
    this.tried.set(true);
    if (this.form.invalid) {
      return;
    }
    const v = this.form.getRawValue();
    this.submitted.emit({
      name: v.name.trim(),
      meal: v.meal,
      minutes: v.minutes,
      servings: v.servings,
      notes: v.notes.trim() || null,
      ingredients: ingredientsOf(v.ingredients),
      steps: v.steps
        .split('\n')
        .map((step) => step.trim())
        .filter(Boolean),
    });
  }
}

function ingredientsOf(text: string): Ingredient[] {
  return text
    .split('\n')
    .map(parseIngredient)
    .filter((ingredient) => ingredient !== null);
}
