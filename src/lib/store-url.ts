/** Dirección pública de la tienda del productor en el marketplace (`/productores/[código]`). */
export function getPublicStoreUrl(producerCode: string | null | undefined): string | null {
  const code = producerCode?.trim();
  if (!code) return null;
  const base = (process.env.NEXT_PUBLIC_STORE_URL || 'https://origen.delivery').replace(/\/+$/, '');
  return `${base}/productores/${encodeURIComponent(code)}`;
}
