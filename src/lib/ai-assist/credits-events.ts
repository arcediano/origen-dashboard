/** Aviso global de que los créditos del asistente cambiaron (gasto o compra): los saldos visibles se refrescan. */
export const AI_CREDITS_CHANGED_EVENT = 'origen:ai-credits-changed';

/** Lo invalida la caché de saldo (ver `useAiCredits`) y avisa a los saldos montados. */
const listeners = new Set<() => void>();

export function onAiCreditsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notifyAiCreditsChanged(): void {
  listeners.forEach((l) => l());
}
