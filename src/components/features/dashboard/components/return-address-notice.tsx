/**
 * @file return-address-notice.tsx
 * @description Aviso de que falta la dirección de devolución, obligatoria para marcar pedidos como enviados.
 */

'use client';

import Link from 'next/link';
import { Alert } from '@arcediano/ux-library';
import { useReturnAddressMissing } from '../hooks/use-return-address-missing';

export const RETURN_ADDRESS_HREF = '/dashboard/profile/business?tab=direcciones#devoluciones';

export function ReturnAddressNotice({ className }: { className?: string }) {
  const missing = useReturnAddressMissing();
  if (!missing) return null;
  return (
    <Alert variant="warning" className={className} data-testid="return-address-notice">
      <p className="font-semibold">Indica tu dirección de devolución</p>
      <p className="mt-1">
        Es obligatoria para poder marcar pedidos como enviados: sin ella no podrás enviar tu próximo pedido. También es la dirección que ve el
        comprador cuando devuelve un producto.{' '}
        <Link href={RETURN_ADDRESS_HREF} className="font-semibold underline underline-offset-2">
          Añadirla ahora
        </Link>
      </p>
    </Alert>
  );
}
