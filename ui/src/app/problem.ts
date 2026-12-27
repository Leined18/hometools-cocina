import { HttpErrorResponse } from '@angular/common/http';

/** Error de la API traducido para la vista (Problem Details, RFC 9457). */
export interface UiProblem {
  status: number;
  message: string;
  fieldErrors: Record<string, string>;
}

const FALLBACK: Record<number, string> = {
  0: 'No hay conexión con el servidor. Inténtalo de nuevo en unos segundos.',
  401: 'Tu sesión ha caducado. Vuelve a iniciar sesión.',
  403: 'Tu cuenta no tiene permiso para esto. Si te lo acaban de dar, cierra sesión y vuelve a entrar.',
  404: 'Este elemento ya no existe. Puede que alguien lo haya eliminado.',
  412: 'Otra persona modificó este elemento mientras lo editabas. Cierra y vuelve a abrirlo para ver los cambios.',
};

/** Mensajes según el tipo de problema, cuando el código HTTP no basta para explicarlo. */
const BY_TYPE: Record<string, string> = {
  'stale-version':
    'Los datos cambiaron mientras los editabas (quizá en otra pestaña). Cierra y vuelve a abrirlos.',
};

export function toUiProblem(error: unknown): UiProblem {
  if (!(error instanceof HttpErrorResponse)) {
    return { status: -1, message: 'Ha ocurrido un error inesperado.', fieldErrors: {} };
  }
  const body: Record<string, unknown> =
    typeof error.error === 'object' && error.error !== null
      ? (error.error as Record<string, unknown>)
      : {};
  const fieldErrors = isStringRecord(body['errors']) ? body['errors'] : {};
  const detail = typeof body['detail'] === 'string' ? body['detail'] : null;
  const type = typeof body['type'] === 'string' ? body['type'].split('/').pop()! : '';
  const message =
    BY_TYPE[type] ??
    FALLBACK[error.status] ??
    detail ??
    'El servidor no pudo completar la operación.';
  if (error.status === 400) {
    return { status: 400, message: 'Revisa los campos marcados.', fieldErrors };
  }
  return {
    status: error.status,
    message: withReference(message, error.status, body['traceId']),
    fieldErrors,
  };
}

/**
 * En los fallos del servidor se añade una referencia corta (el inicio del traceId): con ella se encuentran los
 * logs y la traza de esa petición si el usuario avisa del problema.
 */
function withReference(message: string, status: number, traceId: unknown): string {
  if (status < 500 || typeof traceId !== 'string' || !/^[0-9a-f]{8,}$/.test(traceId)) {
    return message;
  }
  return `${message} Si vuelve a pasar, indica la referencia ${traceId.slice(0, 8)}.`;
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.values(value).every((v) => typeof v === 'string')
  );
}
