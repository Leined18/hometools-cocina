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

  /** Lo apunta en la lista de la compra. */
  buy(
    spaceId: string,
    name: string,
    quantity: number | null,
    unit: MeasureUnit | null,
  ): Observable<void> {
    return this.http
      .post(`${ALMACEN_API}/spaces/${spaceId}/shopping`, {
        name,
        category: 'Comida',
        quantity,
        unit,
      })
      .pipe(map(() => undefined));
  }
}
