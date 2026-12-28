import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { expand, last, EMPTY, map, Observable, scan } from 'rxjs';
import { MeasureUnit } from './recipes.api';

/** Almacén, en el mismo servidor (ADR-0001). Sin él, Cocina funciona igual pero no sabe qué hay en casa. */
export const ALMACEN_API = '../almacen/api/v1';

export interface Space {
  id: string;
  name: string;
  kind: 'HOME' | 'BUSINESS';
}

export interface StockItem {
  id: string;
  name: string;
  category: string | null;
  quantity: number;
  unit: MeasureUnit;
}

/** Algo de la lista de la compra. Llega con más datos, que se devuelven igual al cambiarlo. */
export interface ShoppingEntry {
  id: string;
  name: string;
  quantity: number;
  unit: MeasureUnit;
  /** Para más adelante. */
  later: boolean;
  /** En qué lista está; la de la comida es `GROCERIES`. */
  list?: string;
  version: number;
}

interface StockPage {
  items: StockItem[];
  page: number;
  totalPages: number;
}

const PAGE_SIZE = 100;

@Injectable({ providedIn: 'root' })
export class PantryApi {
  private readonly http = inject(HttpClient);

  spaces(): Observable<Space[]> {
    return this.http.get<Space[]>(`${ALMACEN_API}/spaces`);
  }

  /** Todos los objetos del espacio, página a página. */
  items(spaceId: string): Observable<StockItem[]> {
    const page = (n: number) =>
      this.http.get<StockPage>(`${ALMACEN_API}/spaces/${spaceId}/items`, {
        params: { page: n, size: PAGE_SIZE },
      });
    return page(0).pipe(
      expand((p) => (p.page + 1 < p.totalPages ? page(p.page + 1) : EMPTY)),
      scan((all, p) => [...all, ...p.items], [] as StockItem[]),
      last(),
    );
  }

  /** Resta en Almacén, que lo hace bien aunque dos personas gasten a la vez. */
  consume(item: StockItem, amount: number): Observable<StockItem> {
    return this.http.post<StockItem>(`${ALMACEN_API}/items/${item.id}/quantity`, {
      delta: -amount,
    });
  }

  /** Lo que ya está apuntado en la lista de la comida. */
  shopping(spaceId: string): Observable<ShoppingEntry[]> {
    return this.http
      .get<ShoppingEntry[]>(`${ALMACEN_API}/spaces/${spaceId}/shopping`)
      .pipe(map((all) => all.filter((entry) => (entry.list ?? 'GROCERIES') === 'GROCERIES')));
  }

  /** Lo apunta en la lista de la compra. */
  buy(
    spaceId: string,
    name: string,
    quantity: number | null,
    unit: MeasureUnit | null,
  ): Observable<ShoppingEntry> {
    return this.http.post<ShoppingEntry>(`${ALMACEN_API}/spaces/${spaceId}/shopping`, {
      name,
      category: 'Comida',
      quantity,
      unit,
    });
  }

  /** Pide más de algo que ya estaba apuntado. */
  buyMore(entry: ShoppingEntry, quantity: number): Observable<ShoppingEntry> {
    return this.http.put<ShoppingEntry>(
      `${ALMACEN_API}/shopping/${entry.id}`,
      { ...entry, quantity, later: false },
      { headers: { 'If-Match': `"${entry.version}"` } },
    );
  }
}
