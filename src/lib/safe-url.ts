/**
 * Solo https: un adjunto o enlace con `javascript:` o `data:` ejecutaría código al hacer clic cuando lo escribe un
 * tercero (p. ej. el productor en una disputa).
 */
export function safeHttpsUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}
