import { IconName } from './icon';

export interface ModuleInfo {
  name: string;
  /** Una frase bajo el nombre y en la bienvenida. */
  tagline: string;
  icon: IconName;
  family: string;
  /** Roles que ven el contenido; `*` es cualquier persona con cuenta. */
  readers: readonly string[];
  /** Roles que crean, modifican y borran. */
  editors: readonly string[];
  /** Rol que se puede pedir desde la propia app, o `null` si solo lo da un administrador. */
  requestRole: string | null;
  /** ¿Cada elemento tiene que decir de dónde sale? */
  sourceRequired: boolean;
  /** Aviso fijo al pie. En salud es obligatorio (ADR-006 de VitaTools). */
  notice: string | null;
}
