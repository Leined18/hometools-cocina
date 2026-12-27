/**
 * Enlace directo a un elemento: el buscador de la portada abre la app con `#elemento/<id>` (ADR-006 de VitaTools).
 *
 * El hash se lee al cargar el módulo, antes de que el inicio de sesión pueda cambiar la URL.
 */
export const initialHash = typeof location === 'undefined' ? '' : location.hash;

const ITEM_LINK = /^#elemento\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** El id de un hash `#elemento/<uuid>`, o `null` si el hash no es un enlace a un elemento. */
export function itemIdFromHash(hash: string): string | null {
  return ITEM_LINK.exec(hash)?.[1] ?? null;
}
