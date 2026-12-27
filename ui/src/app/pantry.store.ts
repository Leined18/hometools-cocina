import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, map, Observable, of, switchMap, tap } from 'rxjs';
import { PantryApi, Space, StockItem } from './pantry.api';
import { MeasureUnit } from './recipes.api';
import { recall, remember } from './storage';

/** Lo que hay en casa según Almacén. Si no responde, `connected` es falso y la cocina sigue sin esos datos. */
@Injectable({ providedIn: 'root' })
export class PantryStore {
  private readonly api = inject(PantryApi);

  readonly spaces = signal<Space[]>([]);
  readonly space = signal<Space | null>(null);
  readonly items = signal<StockItem[]>([]);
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
        return (space ? this.api.items(space.id) : of([])).pipe(
          tap((items) => {
            this.spaces.set(spaces);
            this.space.set(space);
            this.items.set(items);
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

  buy(name: string, quantity: number | null, unit: MeasureUnit | null): Observable<void> {
    return this.api.buy(this.space()!.id, name, quantity, unit);
  }
}
