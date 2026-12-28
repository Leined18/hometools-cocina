import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, forkJoin, map, Observable, of, switchMap, tap, throwError } from 'rxjs';
import { Lack, sameName } from './menu-shopping';
import { findItem } from './pantry';
import { PantryApi, ShoppingEntry, Space, StockItem } from './pantry.api';
import { toUiProblem } from './problem';
import { recall, remember } from './storage';

/** Lo que hay en casa según Almacén. Si no responde, `connected` es falso y la cocina sigue sin esos datos. */
@Injectable({ providedIn: 'root' })
export class PantryStore {
  private readonly api = inject(PantryApi);

  readonly spaces = signal<Space[]>([]);
  readonly space = signal<Space | null>(null);
  readonly items = signal<StockItem[]>([]);
  /** Lo que ya está en la lista de la compra. */
  private readonly listed = signal<ShoppingEntry[]>([]);
  private readonly answered = signal(false);
  readonly connected = computed(() => this.answered() && this.space() !== null);
  /** Almacén responde, pero la persona aún no tiene ningún espacio. */
  readonly empty = computed(() => this.answered() && this.space() === null);

  load(): Observable<void> {
    return this.api.spaces().pipe(
      switchMap((spaces) => {
        // Sin Almacén, el servidor podría contestar con una página: eso no es una lista de espacios.
        if (!Array.isArray(spaces)) {
          throw new Error('Almacén no está disponible');
        }
        const chosen = recall('espacio', (v): v is string => typeof v === 'string');
        const space =
          spaces.find((s) => s.id === chosen) ??
          spaces.find((s) => s.kind === 'HOME') ??
          spaces[0] ??
          null;
        return (
          space
            ? forkJoin([
                this.api.items(space.id),
                this.api.shopping(space.id).pipe(catchError(() => of([]))),
              ])
            : of([[], []] as [StockItem[], ShoppingEntry[]])
        ).pipe(
          tap(([items, listed]) => {
            this.spaces.set(spaces);
            this.space.set(space);
            this.items.set(items);
            this.listed.set(listed);
            this.answered.set(true);
          }),
        );
      }),
      map(() => undefined),
      // Si falla al volver a leer, vale lo último que se leyó.
      catchError(() => of(undefined)),
    );
  }

  choose(spaceId: string): Observable<void> {
    remember('espacio', spaceId);
    return this.load();
  }

  consume(item: StockItem, amount: number): Observable<StockItem> {
    return this.api
      .consume(item, amount)
      .pipe(
        tap((updated) =>
          this.items.update((all) => all.map((i) => (i.id === updated.id ? updated : i))),
        ),
      );
  }

  /** Ya está en la lista de la compra, y con bastante cantidad. */
  isListed(lack: Lack): boolean {
    const entry = this.entryOf(lack.name);
    return !!entry && !entry.later && (entry.unit !== lack.unit || entry.quantity >= lack.amount);
  }

  /** Lo apunta en la compra. Si ya estaba pero con menos, pide lo que hace falta. */
  buy(lack: Lack): Observable<void> {
    if (this.isListed(lack)) {
      return of(undefined);
    }
    const entry = this.entryOf(lack.name);
    // Si Almacén lo mide de otra forma, se apunta sin cantidad: él pone la suya.
    const item = findItem(lack.name, this.items());
    const [quantity, unit] =
      item && item.unit !== lack.unit ? [null, null] : [lack.amount, lack.unit];
    return (
      entry
        ? this.api.buyMore(entry, entry.unit === lack.unit ? lack.amount : entry.quantity)
        : this.api.buy(this.space()!.id, lack.name, quantity, unit)
    ).pipe(
      map((saved) => this.listed.update((all) => [...all.filter((e) => e.id !== saved.id), saved])),
      // Alguien lo apuntó mientras tanto: también vale.
      catchError((error) =>
        toUiProblem(error).status === 409 ? of(undefined) : throwError(() => error),
      ),
    );
  }

  private entryOf(name: string): ShoppingEntry | undefined {
    return this.listed().find((entry) => sameName(entry.name, name));
  }
}
