/**
 * Enlace directo a una receta: el buscador de la portada abre la app con `#receta/<id>` (ADR-006 de VitaTools).
 *
 * El hash se lee al cargar el módulo, antes de que el inicio de sesión pueda cambiar la URL.
 */
export const initialHash = typeof location === 'undefined' ? '' : location.hash;

const RECIPE_LINK = /^#receta\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** El id de un hash `#receta/<uuid>`, o `null` si el hash no es un enlace a una receta. */
export function recipeIdFromHash(hash: string): string | null {
  return RECIPE_LINK.exec(hash)?.[1] ?? null;
}
