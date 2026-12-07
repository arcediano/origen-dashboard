/**
 * @file use-return-address-missing.ts
 * @description ¿Falta la dirección de devolución (obligatoria para marcar pedidos como enviados)?
 * Devuelve `false` mientras carga o si no se puede comprobar: nunca se muestra un aviso por un fallo de red.
 */

import { useEffect, useState } from 'react';
import { getProducerProfile } from '@/lib/api/producers';

export function useReturnAddressMissing(): boolean {
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getProducerProfile()
      .then((res) => {
        if (!cancelled) setMissing(!res.data?.location?.returnAddress);
      })
      .catch(() => {
        /* sin datos: no se avisa */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return missing;
}
