import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, concatMap, from, map, of } from 'rxjs';
import { AlmacenLink } from './almacen-link';
import { formatAmount } from './amounts';
import { addDays, dateOf, monthOf, weekdayOf } from './daily';
import { Icon } from './icon';
import { addUp, Lack, lacksOf, slotKey } from './menu-shopping';
import { MenuStore, Slot } from './menu.store';
import { PantryStore } from './pantry.store';
import { MEALS } from './recipes.api';

type Period = 'week' | 'next' | 'month';

interface Row extends Slot {
  mealName: string;
  /** Cuántos ingredientes faltan; `null` si no se sabe o ya pasó. */
  missing: number | null;
}

interface Day {
  key: string;
  date: Date;
  past: boolean;
  today: boolean;
  rows: Row[];
}

const PERIODS: readonly { id: Period; name: string }[] = [
  { id: 'week', name: 'Esta semana' },
  { id: 'next', name: 'La siguiente' },
  { id: 'month', name: 'El mes' },
];

/** Los que se ven sin desplegar la lista. */
const FIRST_LACKS = 8;

/** El menú de la semana, la siguiente y el mes, y lo que falta comprar para poder cocinarlo. */
@Component({
  selector: 'ht-planner',
  imports: [AlmacenLink, DatePipe, Icon],
  templateUrl: './planner.html',
  styleUrl: './planner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Planner {
  readonly opened = output<Slot>();

  private readonly destroyRef = inject(DestroyRef);
  private readonly menu = inject(MenuStore);
  protected readonly pantry = inject(PantryStore);

  protected readonly periods = PERIODS;
  protected readonly weekdays = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  protected readonly period = signal<Period>('week');
  /** Un día del mes que se mira: este o el siguiente. */
  protected readonly monthDay = signal(this.menu.today);
  protected readonly thisMonth = computed(
    () => this.monthDay().slice(0, 7) === this.menu.today.slice(0, 7),
  );
  protected readonly month = computed(() => dateOf(this.monthDay()));
  protected readonly picked = signal(this.menu.today);

  private readonly days = computed(() => {
    const period = this.period();
    return period === 'week'
      ? this.menu.thisWeek
      : period === 'next'
        ? this.menu.nextWeek
        : monthOf(this.monthDay());
  });

  /** Desde hoy hasta el último día que se mira: lo que se gasta antes ya no está después. */
  private readonly lacks = computed(() => {
    if (!this.pantry.connected()) {
      return null;
    }
    const last = this.days().at(-1)!;
    const days: string[] = [];
    for (let day = this.menu.today; day <= last; day = addDays(day, 1)) {
      days.push(day);
    }
    return lacksOf(this.menu.slots(days), this.pantry.items());
  });

  protected readonly shown = computed<Day[]>(() =>
    this.days().map((key) => ({
      key,
      date: dateOf(key),
      past: key < this.menu.today,
      today: key === this.menu.today,
      rows: this.menu.slots([key]).map((slot) => ({
        ...slot,
        mealName: MEALS.find((m) => m.id === slot.meal)!.name,
        missing: this.lacks()?.get(slotKey(slot))?.length ?? null,
      })),
    })),
  );
  /** Huecos antes del día 1, para que cada día caiga en su columna. */
  protected readonly blanks = computed(() =>
    Array.from({ length: weekdayOf(this.days()[0]) }, (_, i) => i),
  );
  protected readonly pickedDay = computed(
    () => this.shown().find((day) => day.key === this.picked()) ?? this.shown()[0],
  );

  // --- Compra ---
  protected readonly until = computed(() => dateOf(this.days().at(-1)!));
  protected readonly toBuy = computed(() =>
    addUp([...(this.lacks()?.values() ?? [])].flat()).map((lack) => ({
      ...lack,
      listed: this.pantry.isListed(lack),
    })),
  );
  protected readonly pending = computed(() => this.toBuy().filter((lack) => !lack.listed));
  protected readonly allShown = signal(false);
  protected readonly listShown = computed(() =>
    this.allShown() ? this.toBuy() : this.toBuy().slice(0, FIRST_LACKS),
  );
  protected readonly busy = signal<ReadonlySet<string>>(new Set());
  protected readonly problem = signal('');

  protected show(period: Period): void {
    this.period.set(period);
    this.problem.set('');
    this.monthDay.set(this.menu.today);
    this.picked.set(this.menu.today);
  }

  protected turnMonth(): void {
    const next = this.thisMonth();
    const day = next ? addDays(monthOf(this.menu.today).at(-1)!, 1) : this.menu.today;
    this.monthDay.set(day);
    this.picked.set(day);
  }

  protected amount({ amount, unit }: Lack): string {
    return formatAmount(amount, unit);
  }

  /** De uno en uno: Almacén ordena los cambios de un mismo espacio. */
  protected buy(lacks: readonly Lack[]): void {
    this.problem.set('');
    this.busy.set(new Set(lacks.map((lack) => lack.name)));
    let failed = 0;
    from(lacks)
      .pipe(
        concatMap((lack) =>
          this.pantry.buy(lack).pipe(
            map(() => lack),
            catchError(() => {
              failed++;
              return of(lack);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (lack) =>
          this.busy.update((names) => new Set([...names].filter((name) => name !== lack.name))),
        complete: () =>
          this.problem.set(
            failed ? 'No se ha podido apuntar todo en la compra. Inténtalo de nuevo.' : '',
          ),
      });
  }
}
