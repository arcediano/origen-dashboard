'use client';

import Link from 'next/link';
import { Lock } from 'lucide-react';
import { Button, Card } from '@arcediano/ux-library';
import { SellChecklistCard } from '@/components/features/verification/SellChecklistCard';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';

/** Pantalla que sustituye a Ventas, Marketing y Finanzas mientras la tienda no es visible en la web. */
export function SalesAreaLocked() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-6 sm:px-6" data-testid="sales-area-locked">
      <Card variant="section" padding="md" className="rounded-2xl text-center">
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-origen-pastel text-hoja-tinta">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="text-h3 font-bold text-origen-bosque">Disponible cuando tu tienda sea visible</h1>
        <p className="mt-2 text-sm text-text-subtle sm:text-base">
          Los pedidos, las ofertas y la publicidad, y las finanzas se abren en cuanto tu tienda aparece en la web. Completa lo que
          te falta y el equipo de Origen la revisará.
        </p>
        <Button asChild variant="outline" className={`${TINTED_BUTTON} mt-4`}>
          <Link href="/dashboard">Volver al inicio</Link>
        </Button>
      </Card>
      <SellChecklistCard />
    </div>
  );
}

export default SalesAreaLocked;
