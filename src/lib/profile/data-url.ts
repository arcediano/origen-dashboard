/**
 * Convierte una data URL en un `File` SIN usar `fetch`: la política de seguridad del sitio (`connect-src 'self' …`) bloquea
 * `fetch('data:…')`, y Safari lo muestra como «Load failed». Eso rompía «Usar esta imagen» en la cabecera creada con IA.
 */
export function dataUrlToFile(dataUrl: string, filename: string): File {
  const match = /^data:([^;,]*)((?:;[^;,]*)*?),(.*)$/s.exec(dataUrl);
  if (!match) throw new Error('La imagen no tiene un formato válido.');
  const [, mime, params, payload] = match;
  const type = mime || 'application/octet-stream';
  let bytes: Uint8Array<ArrayBuffer>;
  if (params.includes(';base64')) {
    const binary = atob(payload);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  } else {
    bytes = new TextEncoder().encode(decodeURIComponent(payload));
  }
  return new File([bytes], filename, { type });
}
