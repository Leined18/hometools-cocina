import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Item, ItemsApi } from './items.api';

const ITEM: Item = {
  id: '6f1c4a8e-0000-4000-8000-000000000001',
  name: 'Taladro',
  notes: null,
  category: 'Herramientas',
  description: null,
  source: null,
  createdAt: '',
  updatedAt: '',
  version: 3,
};

describe('ItemsApi', () => {
  let api: ItemsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ItemsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('uses relative URLs and only sends non-empty filters', () => {
    api.search({ q: '  taladro ', category: '', page: 2, size: 12 }).subscribe();
    const req = http.expectOne((r) => r.url === 'api/v1/items');
    expect(req.request.params.get('q')).toBe('taladro');
    expect(req.request.params.has('category')).toBe(false);
    expect(req.request.params.get('page')).toBe('2');
    req.flush({ items: [], page: 2, size: 12, totalItems: 0, totalPages: 0 });
  });

  it('sends the edited version in If-Match', () => {
    let saved: Item | undefined;
    api.update(ITEM, { ...ITEM, name: 'Nuevo' }).subscribe((p) => (saved = p));
    const req = http.expectOne(`api/v1/items/${ITEM.id}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.headers.get('If-Match')).toBe('"3"');
    req.flush({ ...ITEM, name: 'Nuevo', version: 4 });
    expect(saved?.version).toBe(4);
  });

  it('deletes by id', () => {
    api.delete(ITEM).subscribe();
    const req = http.expectOne(`api/v1/items/${ITEM.id}`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});
