const DOCUMENT_KEY_REGEX = /^(producers\/[\w\-]+\/)?documents\/[\w\-.\/]+$/;

/** Rechaza segmentos `.`/`..` y barras repetidas: la regex anterior los dejaba pasar (el backend ya valida la propiedad, esto es defensa en profundidad). */
export function isSafeDocumentKey(key: string): boolean {
  return DOCUMENT_KEY_REGEX.test(key) && !key.split('/').some((seg) => seg === '' || seg === '.' || seg === '..');
}
