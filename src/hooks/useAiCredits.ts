/**
 * Saldo de créditos del asistente de IA, compartido por la cabecera (escritorio y móvil) y cualquier pantalla que
 * quiera mostrarlo. Una sola petición por ventana de tiempo corta (la cabecera de escritorio y la móvil se montan a
 * la vez) y se actualiza sola cuando alguien gasta o compra créditos: quien lo hace llama a `notifyAiCreditsChanged()`.
 */

'use client';

import { useCallback, useEffect, useState } from 'react';
import { getAiAssistQuota } from '@/lib/api/ai-assist';
import type { AiAssistQuota } from '@/lib/ai-assist/label-proposal';
import { notifyAiCreditsChanged, onAiCreditsChanged } from '@/lib/ai-assist/credits-events';

export { notifyAiCreditsChanged };

const TTL_MS = 15_000;

let cache: { at: number; value: AiAssistQuota } | null = null;
let inflight: Promise<AiAssistQuota> | null = null;

// Cualquier gasto o compra invalida el saldo en caché, haya o no saldos montados.
onAiCreditsChanged(() => {
  cache = null;
});

function loadQuota(force: boolean): Promise<AiAssistQuota> {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return Promise.resolve(cache.value);
  if (!force && inflight) return inflight;
  inflight = getAiAssistQuota()
    .then((value) => {
      cache = { at: Date.now(), value };
      return value;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function useAiCredits(enabled = true): {
  quota: AiAssistQuota | null;
  remaining: number | null;
  refetch: () => void;
} {
  const [quota, setQuota] = useState<AiAssistQuota | null>(null);

  const refetch = useCallback(() => {
    loadQuota(true)
      .then(setQuota)
      // Degradación silenciosa: sin saldo, simplemente no se muestra.
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    loadQuota(false)
      .then((q) => {
        if (active) setQuota(q);
      })
      .catch(() => undefined);
    const onChanged = () => {
      loadQuota(true)
        .then((q) => {
          if (active) setQuota(q);
        })
        .catch(() => undefined);
    };
    const off = onAiCreditsChanged(onChanged);
    return () => {
      active = false;
      off();
    };
  }, [enabled]);

  return {
    quota,
    remaining: quota ? Math.max(0, quota.total - quota.used) : null,
    refetch,
  };
}
