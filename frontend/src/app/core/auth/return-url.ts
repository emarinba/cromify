/** Destino al que volver tras iniciar sesión o registrarse (p. ej. un enlace compartido `/c/:code`). */
const KEY = 'kromly.return-url';
/** Una vuelta por Google tarda segundos; pasado este tiempo el destino se considera abandonado. */
const MAX_AGE_MS = 15 * 60 * 1000;

/** Solo rutas internas: empieza por una sola `/`, sin `//`, `\`, protocolo ni caracteres de control. */
export function isSafeReturnUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 1 &&
    value.length <= 200 &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\') &&
    !/[\u0000-\u001f]/.test(value) &&
    !/^\/[^/?#]*:/.test(value)
  );
}

export function rememberReturnUrl(url: string): void {
  if (!isSafeReturnUrl(url)) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ url, at: Date.now() }));
  } catch {
    /* sin almacenamiento: queda el parámetro de la URL */
  }
}

/** Lee el destino guardado sin borrarlo. */
export function peekReturnUrl(): string | null {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    if (!parsed || typeof parsed !== 'object') return null;
    const { url, at } = parsed as { url?: unknown; at?: unknown };
    if (typeof at !== 'number' || Date.now() - at > MAX_AGE_MS || !isSafeReturnUrl(url)) {
      sessionStorage.removeItem(KEY);
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

/** Lee el destino guardado y lo borra (se usa una sola vez). */
export function takeReturnUrl(): string | null {
  const url = peekReturnUrl();
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nada que limpiar */
  }
  return url;
}
