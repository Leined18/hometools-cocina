/** Lo que se recuerda solo en este dispositivo. Si el navegador no deja guardar, se olvida al cerrar. */
export function remember(key: string, value: unknown): void {
  try {
    if (value === null) {
      localStorage.removeItem(`cocina:${key}`);
    } else {
      localStorage.setItem(`cocina:${key}`, JSON.stringify(value));
    }
  } catch {
    // Sin espacio o sin permiso: no es motivo para parar.
  }
}

export function recall<T>(key: string, valid: (value: unknown) => value is T): T | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(`cocina:${key}`) ?? 'null');
    return valid(value) ? value : null;
  } catch {
    return null;
  }
}
