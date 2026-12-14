'use client';

import * as React from 'react';
import { Ban, Gift, Receipt } from 'lucide-react';
import { InputAffixField, SelectableCard } from '@arcediano/ux-library';
import type { FreeShippingConfig, FreeShippingMode } from '@/lib/onboarding/free-shipping';

interface FreeShippingFieldProps {
  value: FreeShippingConfig;
  onChange: (value: FreeShippingConfig) => void;
  error?: string;
  /** Prefijo de ids (accesibilidad y foco desde el resumen de errores). */
  idPrefix?: string;
}

/**
 * Envío gratuito del productor: sin envío gratuito, gratuito desde un importe,
 * o siempre gratuito. Las tres opciones son `SelectableCard` de la librería (el mismo patrón que
 * «¿Quién entrega tus pedidos?»); el importe solo aparece al elegir «a partir de un importe».
 */
export function FreeShippingField({ value, onChange, error, idPrefix = 'onb-free-shipping' }: FreeShippingFieldProps) {
  const setMode = (next: FreeShippingMode) => {
    // "Siempre gratuito" y "no ofrecer" vacían el importe; "a partir de un importe" conserva lo escrito.
    onChange({ mode: next, amount: next === 'always' || next === 'none' ? 0 : value.amount });
  };

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Envío gratuito" id={`${idPrefix}-options`} className="space-y-3">
        <SelectableCard
          id={`${idPrefix}-none`}
          layout="detailed"
          icon={<Ban className="h-5 w-5" />}
          label="No ofrecer envío gratuito"
          description="Tus clientes siempre pagan el envío."
          selected={value.mode === 'none'}
          onSelect={() => setMode('none')}
          className="w-full"
        />
        <SelectableCard
          id={`${idPrefix}-from`}
          layout="detailed"
          icon={<Receipt className="h-5 w-5" />}
          label="Envío gratuito a partir de un importe"
          description="El envío es gratis cuando el pedido alcanza el importe que indiques."
          selected={value.mode === 'from'}
          onSelect={() => setMode('from')}
          className="w-full"
        />
        <SelectableCard
          id={`${idPrefix}-always`}
          layout="detailed"
          icon={<Gift className="h-5 w-5" />}
          label="Envío siempre gratuito"
          description="Se aplica a todos tus pedidos, sin importe mínimo."
          selected={value.mode === 'always'}
          onSelect={() => setMode('always')}
          className="w-full"
        />
      </div>

      {value.mode === 'from' && (
        <div className="max-w-xs">
          <InputAffixField
            id={`${idPrefix}-amount`}
            label="Importe a partir del cual el envío es gratuito"
            type="number"
            inputMode="decimal"
            value={value.amount > 0 ? value.amount : ''}
            onChange={(e) => onChange({ mode: 'from', amount: parseFloat(e.target.value) || 0 })}
            min={0}
            step={5}
            affixLeft="€"
            placeholder="40"
            error={error}
          />
          {!error && <p className="mt-1 text-xs text-text-subtle">El envío será gratis cuando el subtotal de tus productos en la cesta alcance este importe.</p>}
        </div>
      )}
    </div>
  );
}
