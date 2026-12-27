import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

export interface Item {
  id: string;
  name: string;
  category: string | null;
  notes: string | null;
  description: string | null;
  source: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export type ItemInput = Pick<Item, 'name' | 'category' | 'notes' | 'description' | 'source'>;

export interface PageOf<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface ItemQuery {
  q?: string;
  category?: string;
  page: number;
  size: number;
}

/** Cliente de la API. Las rutas son relativas para funcionar sola y detrás del gateway. */
@Injectable({ providedIn: 'root' })
export class ItemsApi {
  private readonly http = inject(HttpClient);
  private readonly base = 'api/v1';

  search(query: ItemQuery): Observable<PageOf<Item>> {
    let params = new HttpParams().set('page', query.page).set('size', query.size);
    if (query.q?.trim()) {
      params = params.set('q', query.q.trim());
    }
    if (query.category) {
      params = params.set('category', query.category);
    }
    return this.http.get<PageOf<Item>>(`${this.base}/items`, { params });
  }

  get(id: string): Observable<Item> {
    return this.http.get<Item>(`${this.base}/items/${encodeURIComponent(id)}`);
  }

  categories(): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/categories`);
  }

  create(input: ItemInput): Observable<Item> {
    return this.http.post<Item>(`${this.base}/items`, input);
  }

  /** Envía la versión que se editó: si otra persona guardó antes, la API responde 412. */
  update(item: Item, input: ItemInput): Observable<Item> {
    return this.http
      .put<Item>(`${this.base}/items/${encodeURIComponent(item.id)}`, input, {
        headers: { 'If-Match': `"${item.version}"` },
        observe: 'response',
      })
      .pipe(map((res: HttpResponse<Item>) => res.body as Item));
  }

  delete(item: Item): Observable<void> {
    return this.http.delete<void>(`${this.base}/items/${encodeURIComponent(item.id)}`);
  }
}
