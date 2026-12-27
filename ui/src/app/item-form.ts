import { ChangeDetectionStrategy, Component, effect, inject, input, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Item, ItemInput } from './items.api';
import { MODULE } from './module';
import { UiProblem } from './problem';

type FieldName = keyof ItemInput;

const NOT_BLANK = [Validators.required, Validators.pattern(/\S/)];

/** Formulario de alta y edición. Repite las reglas del dominio para avisar antes; la API vuelve a validar siempre. */
@Component({
  selector: 'ht-item-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      @if (problem(); as p) {
        <p class="alert alert-error" role="alert">{{ p.message }}</p>
      }

      <div class="form-grid">
        <label class="field">
          <span>Nombre <abbr title="obligatorio">*</abbr></span>
          <input
            type="text"
            maxlength="255"
            formControlName="name"
            [attr.aria-invalid]="invalid('name')"
            aria-describedby="err-name"
          />
          <small id="err-name" class="field-error">{{ errorFor('name') }}</small>
        </label>

        <label class="field">
          <span>Categoría</span>
          <input
            type="text"
            maxlength="255"
            formControlName="category"
            list="item-categories"
            [attr.aria-invalid]="invalid('category')"
            aria-describedby="err-category"
          />
          <datalist id="item-categories">
            @for (c of categories(); track c) {
              <option [value]="c"></option>
            }
          </datalist>
          <small id="err-category" class="field-error">{{ errorFor('category') }}</small>
        </label>

        <label class="field field-wide">
          <span>Notas</span>
          <input
            type="text"
            maxlength="512"
            formControlName="notes"
            [attr.aria-invalid]="invalid('notes')"
            aria-describedby="err-notes"
          />
          <small id="err-notes" class="field-error">{{ errorFor('notes') }}</small>
        </label>

        <label class="field field-wide">
          <span>Descripción</span>
          <textarea
            rows="5"
            maxlength="2048"
            formControlName="description"
            [attr.aria-invalid]="invalid('description')"
            aria-describedby="err-description"
          ></textarea>
          <small id="err-description" class="field-error">{{ errorFor('description') }}</small>
        </label>

        <label class="field field-wide">
          <span>
            Fuente
            @if (sourceRequired) {
              <abbr title="obligatorio">*</abbr>
            }
          </span>
          <input
            type="text"
            maxlength="255"
            formControlName="source"
            placeholder="De dónde sale: libro, web, apuntes propios…"
            [attr.aria-invalid]="invalid('source')"
            aria-describedby="err-source"
          />
          <small id="err-source" class="field-error">{{ errorFor('source') }}</small>
        </label>
      </div>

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
})
export class ItemForm {
  readonly busy = input(false);
  readonly problem = input<UiProblem | null>(null);
  readonly categories = input<string[]>([]);
  readonly submitted = output<ItemInput>();
  readonly cancelled = output<void>();

  protected readonly sourceRequired = MODULE.sourceRequired;
  private readonly fb = inject(NonNullableFormBuilder);
  readonly form = this.fb.group({
    name: ['', [...NOT_BLANK, Validators.maxLength(255)]],
    category: ['', Validators.maxLength(255)],
    notes: ['', Validators.maxLength(512)],
    description: ['', Validators.maxLength(2048)],
    source: ['', [...(MODULE.sourceRequired ? NOT_BLANK : []), Validators.maxLength(255)]],
  });

  constructor() {
    // Los errores de campo que devuelve la API se pintan junto a cada campo.
    effect(() => {
      const errors = this.problem()?.fieldErrors ?? {};
      for (const [field, message] of Object.entries(errors)) {
        this.form.get(field)?.setErrors({ server: message });
        this.form.get(field)?.markAsTouched();
      }
    });
  }

  /** Carga el elemento (o vacía el formulario) de forma síncrona, antes de abrir el diálogo. */
  load(item: Item | null): void {
    this.form.reset({
      name: item?.name ?? '',
      category: item?.category ?? '',
      notes: item?.notes ?? '',
      description: item?.description ?? '',
      source: item?.source ?? '',
    });
  }

  invalid(field: FieldName): boolean {
    const c = this.form.controls[field];
    return c.invalid && (c.touched || c.dirty);
  }

  errorFor(field: FieldName): string {
    const errors = this.form.controls[field].errors;
    if (!this.invalid(field) || !errors) {
      return '';
    }
    if (errors['server']) return errors['server'] as string;
    if (errors['maxlength']) return `Máximo ${errors['maxlength'].requiredLength} caracteres`;
    return 'Este campo es obligatorio';
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const blankToNull = (s: string) => s.trim() || null;
    this.submitted.emit({
      name: v.name.trim(),
      category: blankToNull(v.category),
      notes: blankToNull(v.notes),
      description: blankToNull(v.description),
      source: blankToNull(v.source),
    });
  }
}
