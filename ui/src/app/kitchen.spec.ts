import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Kitchen } from './kitchen';
import { ALMACEN_API } from './pantry.api';
import { Recipe } from './recipes.api';

const OMELETTE: Recipe = {
  id: '6f1c4a8e-0000-4000-8000-000000000001',
  name: 'Tortilla',
  meal: 'DINNER',
  minutes: 40,
  servings: 4,
  notes: null,
  ingredients: [
    { name: 'Huevo', quantity: 6, unit: 'UNIT' },
    { name: 'Patata', quantity: 5, unit: 'UNIT' },
  ],
  steps: ['Bate los huevos.', 'Cuaja la mezcla.'],
  mine: false,
  saved: false,
  version: 0,
};
const EGGS = { id: 'i1', name: 'Huevos', category: 'Comida', quantity: 8, unit: 'UNIT' };
const POTATOES = { id: 'i2', name: 'Patatas', category: 'Comida', quantity: 3, unit: 'UNIT' };

describe('Kitchen', () => {
  let fixture: ComponentFixture<Kitchen>;
  let http: HttpTestingController;
  const page = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    // jsdom no tiene diálogos modales ni desplazamiento.
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    window.scrollTo = () => undefined;
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Kitchen);
    fixture.detectChanges();
    http.expectOne('api/v1/recipes').flush([OMELETTE]);
  });

  afterEach(() => http.verify());

  function connectPantry(listed: object[] = []): void {
    http.expectOne(`${ALMACEN_API}/spaces`).flush([{ id: 's1', name: 'Casa', kind: 'HOME' }]);
    http
      .expectOne((r) => r.url === `${ALMACEN_API}/spaces/s1/items`)
      .flush({ items: [EGGS, POTATOES], page: 0, totalPages: 1 });
    http.expectOne(`${ALMACEN_API}/spaces/s1/shopping`).flush(listed);
    fixture.detectChanges();
  }

  function click(text: string): void {
    const button = [...page().querySelectorAll('button')].find((b) =>
      b.textContent?.includes(text),
    );
    expect(button, text).toBeTruthy();
    button!.click();
    fixture.detectChanges();
  }

  it('works without Almacén', () => {
    http.expectOne(`${ALMACEN_API}/spaces`).flush('', { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    click('Con ganas');
    expect(page().textContent).toContain('Tortilla');
    expect(page().textContent).not.toContain('Tienes');

    click('Tortilla');
    click('Cocinar');
    http.expectOne(`${ALMACEN_API}/spaces`).flush('', { status: 404, statusText: 'Not Found' });
    click('¡Terminado!');
    expect(page().textContent).toContain('¡Buen provecho!');
  });

  it('writes down only what is missing', () => {
    connectPantry();
    click('Solo quiero ver el menú');
    expect(page().textContent).toContain('Tienes 1 de 2');

    click('Tortilla');
    click('Apuntar lo que falta');
    const request = http.expectOne(`${ALMACEN_API}/spaces/s1/shopping`);
    expect(request.request.body).toMatchObject({ name: 'Patata', quantity: 2, unit: 'UNIT' });
    request.flush({ id: 'e1', ...request.request.body, later: false, version: 0 });
    fixture.detectChanges();
    expect(page().textContent).toContain('Apuntado en la compra');
  });

  it('plans the week and asks for more of what was already listed', () => {
    // De hoy al domingo hay tortilla cada noche: 6 huevos y 5 patatas por día.
    const days = 7 - ((new Date().getDay() + 6) % 7);
    const eggs = { id: 'e1', name: 'huevo', quantity: 500, unit: 'UNIT', later: false, version: 0 };
    const potatoes = { ...eggs, id: 'e2', name: 'Patatas', quantity: 1, version: 3 };
    connectPantry([eggs, potatoes]);
    expect(page().querySelectorAll('ht-planner .day')).toHaveLength(7);
    expect(page().querySelectorAll('ht-planner .past .dish-state')).toHaveLength(0);
    expect(page().querySelector('ht-planner .shop')!.textContent).toContain(
      'Te falta 1 ingrediente',
    );

    click('Apuntar todo en la compra');
    const more = http.expectOne(`${ALMACEN_API}/shopping/e2`);
    expect(more.request.body).toMatchObject({ name: 'Patatas', quantity: 5 * days - 3 });
    expect(more.request.headers.get('If-Match')).toBe('"3"');
    more.flush({ ...potatoes, quantity: 5 * days - 3, version: 4 });
    fixture.detectChanges();
    expect(page().querySelector('ht-planner .shop')!.textContent).toContain('Todo apuntado');

    click('El mes');
    expect(page().querySelectorAll('ht-planner .days button').length).toBeGreaterThan(27);
  });

  it('takes what was used out of Almacén, and retries only what failed', () => {
    connectPantry();
    click('Tortilla');
    click('Cocinar');
    connectPantry();
    click('¡Terminado!');
    click('Restar y terminar');

    const eggs = http.expectOne(`${ALMACEN_API}/items/i1/quantity`);
    expect(eggs.request.body).toEqual({ delta: -6 });
    eggs.flush({ ...EGGS, quantity: 2 });
    // Pedía 5 y quedaban 3: se queda a cero, nunca en negativo.
    const potatoes = http.expectOne(`${ALMACEN_API}/items/i2/quantity`);
    expect(potatoes.request.body).toEqual({ delta: -3 });
    potatoes.flush('', { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();

    click('Reintentar');
    http.expectOne(`${ALMACEN_API}/items/i2/quantity`).flush({ ...POTATOES, quantity: 0 });
    fixture.detectChanges();
    expect(page().textContent).toContain('2 productos actualizados');
  });

  it('remembers what is being cooked', () => {
    connectPantry();
    click('Tortilla');
    click('Cocinar');
    connectPantry();
    page().querySelector<HTMLInputElement>('ht-cooking .steps input')!.click();
    fixture.detectChanges();

    const again = TestBed.createComponent(Kitchen);
    again.detectChanges();
    http.expectOne('api/v1/recipes').flush([OMELETTE]);
    http.expectOne(`${ALMACEN_API}/spaces`).flush([]);
    again.detectChanges();
    expect((again.nativeElement as HTMLElement).textContent).toContain('Sigue cocinando Tortilla');
    expect(JSON.parse(localStorage.getItem('cocina:cocinando')!).steps).toEqual([0]);
  });

  it('keeps in the address where the person is, so that reloading comes back', () => {
    connectPantry();
    click('Recetas');
    expect(location.hash).toBe('#recetas');
    click('Tortilla');
    expect(location.hash).toBe(`#receta/${OMELETTE.id}`);
    page().querySelector('dialog[open]')!.dispatchEvent(new Event('close'));
    fixture.detectChanges();
    expect(location.hash).toBe('#recetas');
    history.replaceState(null, '', '/');
  });
});
