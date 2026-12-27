import { HttpErrorResponse } from '@angular/common/http';
import { toUiProblem } from './problem';

describe('toUiProblem', () => {
  it('keeps field errors from validation problems', () => {
    const p = toUiProblem(
      new HttpErrorResponse({
        status: 400,
        error: { title: 'Datos no válidos', errors: { name: 'Este campo es obligatorio' } },
      }),
    );
    expect(p.status).toBe(400);
    expect(p.message).toBe('Revisa los campos marcados.');
    expect(p.fieldErrors).toEqual({ name: 'Este campo es obligatorio' });
  });

  it('explains concurrent edits', () => {
    expect(toUiProblem(new HttpErrorResponse({ status: 412 })).message).toContain(
      'La receta cambió',
    );
  });

  it('falls back to the server detail, then to a generic message', () => {
    expect(
      toUiProblem(new HttpErrorResponse({ status: 500, error: { detail: 'Mantenimiento' } }))
        .message,
    ).toBe('Mantenimiento');
    expect(toUiProblem(new HttpErrorResponse({ status: 502, error: 'texto' })).message).toContain(
      'servidor',
    );
    expect(toUiProblem(new Error('x')).status).toBe(-1);
  });

  it('explains problems by their type', () => {
    const p = toUiProblem(
      new HttpErrorResponse({
        status: 412,
        error: { type: 'https://hometools.org/problems/stale-version', detail: 'x' },
      }),
    );
    expect(p.message).toContain('cambiaron');
  });

  it('adds a short reference to server failures so their logs can be found', () => {
    const traceId = '4bf92f3577b34da6a3ce929d0e0e4736';
    expect(
      toUiProblem(new HttpErrorResponse({ status: 500, error: { traceId } })).message,
    ).toContain('indica la referencia 4bf92f35.');
    // Los errores del usuario no la necesitan.
    expect(
      toUiProblem(new HttpErrorResponse({ status: 404, error: { traceId } })).message,
    ).not.toContain('referencia');
  });
});
