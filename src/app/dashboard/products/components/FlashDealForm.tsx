'use client';

import { Button, Input, Alert, SelectableCard, Label } from '@arcediano/ux-library';
import { CurrencyInput, PercentageInput } from '@arcediano/ux-library';
import {
  DollarSign,
  Percent,
  Zap,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useState, type ChangeEvent } from 'react';
import { z } from 'zod';
import type { FlashDeal, FlashDealFormValue } from '@/types/product';
import { createFlashDeal, updateFlashDeal } from '@/lib/api/products';
import { MIN_PRODUCT_PRICE_EUROS } from '@/lib/constants/pricing';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';

interface FlashDealFormProps {
  productId?: string;
  basePrice: number;
  existingDeal?: FlashDeal | null;
  hasTiers?: boolean;
  /**
   * `replacedTiers` es `true` cuando la oferta se creó reemplazando descuentos
   * por cantidad activos (el backend ya los desactivó) — el llamador debe
   * limpiar cualquier estado local de tiers para reflejarlo.
   */
  onSaved: (deal: FlashDeal, replacedTiers?: boolean) => void;
  onCancel: () => void;
}

/**
 * Divide un valor `datetime-local` (`yyyy-mm-ddThh:mm`) en sus partes de
 * fecha y hora para renderizarlas como 2 inputs nativos separados
 * (`type="date"` + `type="time"`) en vez de un único `datetime-local`.
 *
 * Motivo: el widget nativo combinado de `datetime-local` no respeta bien el
 * ancho de su contenedor en navegadores/WebViews móviles (desborda la
 * pantalla con el formato largo en español), un problema conocido del
 * control del sistema operativo, no del CSS del contenedor. Separar en 2
 * campos más estrechos evita el desbordamiento sin depender de un
 * componente nuevo de la librería UX.
 */
/**
 * Fecha ISO (UTC) → valor «aaaa-mm-ddThh:mm» en HORA LOCAL del productor, que es lo que muestran y editan los campos.
 * Antes se usaba `toISOString().slice(0, 16)`, que es la hora UTC: el productor veía (y enviaba) una hora 1-2 h
 * atrasada respecto a su reloj.
 */
export function toLocalInput(value: Date | string): string {
  const d = new Date(value);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Valor local «aaaa-mm-ddThh:mm» → instante ISO (UTC) para el backend, que lo interpreta como UTC si no lleva zona. */
export function localInputToIso(value: string): string {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toISOString();
}

function splitDateTime(value: string | undefined): { date: string; time: string } {
  if (!value) return { date: '', time: '' };
  const [date = '', time = ''] = value.split('T');
  return { date, time };
}

function combineDateTime(date: string, time: string): string {
  if (!date) return '';
  return `${date}T${time || '00:00'}`;
}

const FlashDealSchema = z.object({
  discountType: z.enum(['PERCENTAGE', 'FIXED']),
  discountValue: z.number().min(0.01),
  startsAt: z.string(),
  endsAt: z.string(),
}).refine((data) => {
  const now = new Date();
  const endsAt = new Date(data.endsAt);
  const startsAt = new Date(data.startsAt);
  return endsAt > startsAt && endsAt > now;
}, 'Las fechas deben ser válidas');

export function FlashDealForm({
  productId,
  basePrice,
  existingDeal,
  hasTiers = false,
  onSaved,
  onCancel,
}: FlashDealFormProps) {
  const [formData, setFormData] = useState<Partial<FlashDealFormValue>>(() => {
    if (existingDeal) {
      return {
        discountType: existingDeal.discountType,
        discountValue: existingDeal.discountValue,
        startsAt: toLocalInput(existingDeal.startsAt),
        endsAt: toLocalInput(existingDeal.endsAt),
      };
    }
    return {
      discountType: 'PERCENTAGE',
      discountValue: 10,
      startsAt: toLocalInput(new Date()),
      endsAt: toLocalInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
    };
  });

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  // Conflicto 409 EXCLUSIVE_OFFER_CONFLICT (ya hay tiers de Volumen activos)
  const [hasConflict, setHasConflict] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setHasConflict(false);

    try {
      FlashDealSchema.parse(formData);

      if (
        formData.discountType === 'FIXED' &&
        (formData.discountValue || 0) < MIN_PRODUCT_PRICE_EUROS
      ) {
        setError(`El precio especial debe ser de al menos ${MIN_PRODUCT_PRICE_EUROS.toFixed(2)}€`);
        return;
      }

      if (
        formData.discountType === 'FIXED' &&
        basePrice > 0 &&
        (formData.discountValue || 0) >= basePrice
      ) {
        setError(`El precio especial debe ser menor que el precio de venta (${basePrice.toFixed(2)}€)`);
        return;
      }

      if (!productId) {
        // Modo formulario en wizard (sin guardar en BD)
        const flashDealData: FlashDealFormValue = {
          discountType: formData.discountType as 'PERCENTAGE' | 'FIXED',
          discountValue: formData.discountValue || 0,
          startsAt: formData.startsAt || '',
          endsAt: formData.endsAt || '',
        };

        // Llamar onSaved con un deal parcial (sin id, será generado por el backend)
        onSaved({
          id: '', // Se generará al guardar en BD
          discountType: formData.discountType as 'PERCENTAGE' | 'FIXED',
          discountValue: formData.discountValue || 0,
          startsAt: new Date(formData.startsAt || ''),
          endsAt: new Date(formData.endsAt || ''),
          isActive: true,
          isCurrentlyActive: false,
          stacksWithTiers: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        });

        return;
      }

      // Modo con productId: guardar en BD
      setIsLoading(true);

      if (existingDeal) {
        // Edición
        const result = await updateFlashDeal(productId, existingDeal.id, {
          discountType: formData.discountType || 'PERCENTAGE',
          discountValue: formData.discountValue || 0,
          startsAt: localInputToIso(formData.startsAt || ''),
          endsAt: localInputToIso(formData.endsAt || ''),
        });

        if (result.error) {
          setError(result.error);
        } else if (result.data) {
          onSaved(result.data);
        }
      } else {
        // Creación
        const result = await createFlashDeal(productId, {
          discountType: formData.discountType || 'PERCENTAGE',
          discountValue: formData.discountValue || 0,
          startsAt: localInputToIso(formData.startsAt || ''),
          endsAt: localInputToIso(formData.endsAt || ''),
        });

        if (result.error) {
          if (result.errorCode === 'EXCLUSIVE_OFFER_CONFLICT' && result.conflictingOfferType === 'VOLUME') {
            setHasConflict(true);
          } else {
            setError(result.error);
          }
        } else if (result.data) {
          onSaved(result.data);
        }
      }
    } catch (err) {
      if (err instanceof z.ZodError) {
        setError('Revisa las fechas y valores de la oferta flash');
      } else {
        setError('Error inesperado');
      }
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Confirma el reemplazo tras el conflicto 409: el backend desactiva los
   * tiers de Volumen activos y crea la Flash en el mismo paso.
   */
  const handleReplaceOffer = async () => {
    if (!productId) return;
    setIsReplacing(true);
    setError(null);

    const result = await createFlashDeal(productId, {
      discountType: formData.discountType || 'PERCENTAGE',
      discountValue: formData.discountValue || 0,
      startsAt: localInputToIso(formData.startsAt || ''),
      endsAt: localInputToIso(formData.endsAt || ''),
      replaceActiveOffer: true,
    });

    setIsReplacing(false);

    if (result.error) {
      setError(result.error);
    } else if (result.data) {
      setHasConflict(false);
      onSaved(result.data, true);
    }
  };

  const effectivePrice =
    formData.discountValue && basePrice
      ? formData.discountType === 'PERCENTAGE'
        ? basePrice * (1 - (formData.discountValue || 0) / 100)
        : formData.discountValue
      : undefined;

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="p-4 sm:p-5 bg-surface-alt rounded-xl border border-origen-mandarina/20 shadow-subtle space-y-4">
        <h4 className="text-sm font-medium text-origen-bosque flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5 text-origen-mandarina shrink-0" />
          {existingDeal ? 'Editar oferta flash' : 'Nueva oferta flash'}
        </h4>

        {/* Selector de tipo (2 tiles: PERCENTAGE, FIXED) — 1 columna en móvil:
            mismo motivo que el grid de fechas justo debajo, a 375px cada
            SelectableCard "detailed" (icono+título+descripción) no tiene
            ancho suficiente en media columna. */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <SelectableCard
            layout="detailed"
            icon={<Percent className="h-4 w-4" />}
            label="Porcentaje"
            description="Descuento en %"
            selected={formData.discountType === 'PERCENTAGE'}
            onSelect={() => setFormData({ ...formData, discountType: 'PERCENTAGE' })}
          />
          <SelectableCard
            layout="detailed"
            icon={<DollarSign className="h-4 w-4" />}
            label="Precio fijo"
            description="Precio especial"
            selected={formData.discountType === 'FIXED'}
            onSelect={() => setFormData({ ...formData, discountType: 'FIXED' })}
          />
        </div>

        {/* Campo de valor */}
        <div>
          <Label className="block text-xs font-medium text-origen-bosque mb-1.5">
            {formData.discountType === 'PERCENTAGE' ? 'Descuento (%)' : 'Precio fijo (€)'}
          </Label>
          {formData.discountType === 'PERCENTAGE' ? (
            <PercentageInput
              value={formData.discountValue || 10}
              onChange={(value) => setFormData({ ...formData, discountValue: value })}
              min={0.1}
              max={90}
              className="h-10 w-full rounded-lg"
            />
          ) : (
            <CurrencyInput
              value={formData.discountValue || 0}
              onChange={(value) => setFormData({ ...formData, discountValue: value })}
              min={MIN_PRODUCT_PRICE_EUROS}
              className="h-10 w-full rounded-lg"
            />
          )}
        </div>

        {/* Campos de fecha — fecha y hora en inputs nativos separados (no
            datetime-local combinado) para evitar el desbordamiento del
            widget nativo en móvil; 1 columna en móvil entre Inicio/Fin */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label className="block text-xs font-medium text-origen-bosque mb-1.5">Inicio</Label>
            <div className="grid grid-cols-[1.3fr_1fr] gap-2">
              <Input
                type="date"
                value={splitDateTime(formData.startsAt).date}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setFormData({
                    ...formData,
                    startsAt: combineDateTime(e.target.value, splitDateTime(formData.startsAt).time),
                  })
                }
                className="h-10 w-full rounded-lg text-sm"
                aria-label="Fecha de inicio"
              />
              <Input
                type="time"
                value={splitDateTime(formData.startsAt).time}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setFormData({
                    ...formData,
                    startsAt: combineDateTime(splitDateTime(formData.startsAt).date, e.target.value),
                  })
                }
                className="h-10 w-full rounded-lg text-sm"
                aria-label="Hora de inicio"
              />
            </div>
          </div>
          <div>
            <Label className="block text-xs font-medium text-origen-bosque mb-1.5">Fin</Label>
            <div className="grid grid-cols-[1.3fr_1fr] gap-2">
              <Input
                type="date"
                value={splitDateTime(formData.endsAt).date}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setFormData({
                    ...formData,
                    endsAt: combineDateTime(e.target.value, splitDateTime(formData.endsAt).time),
                  })
                }
                className="h-10 w-full rounded-lg text-sm"
                aria-label="Fecha de fin"
              />
              <Input
                type="time"
                value={splitDateTime(formData.endsAt).time}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setFormData({
                    ...formData,
                    endsAt: combineDateTime(splitDateTime(formData.endsAt).date, e.target.value),
                  })
                }
                className="h-10 w-full rounded-lg text-sm"
                aria-label="Hora de fin"
              />
            </div>
          </div>
        </div>

        {/* Vista previa */}
        {effectivePrice && formData.startsAt && formData.endsAt && (
          <div className="p-3 bg-surface-alt rounded-lg border border-origen-mandarina/40">
            <p className="text-xs text-text-subtle mb-2">Vista previa:</p>
            <p className="text-sm font-semibold text-origen-bosque">
              Precio especial: {effectivePrice.toFixed(2)}€
            </p>
            <p className="text-xs text-text-subtle mt-1">
              Del {new Date(formData.startsAt).toLocaleDateString('es')} al {new Date(formData.endsAt).toLocaleDateString('es')}
            </p>
          </div>
        )}

        {/* Aviso de exclusividad: un producto no puede tener Flash y Volumen activas a la vez */}
        {hasTiers && !hasConflict && (
          <Alert variant="info" className="text-xs">
            <p>
              Este producto ya tiene descuentos por cantidad activos. Un producto no puede
              tener a la vez oferta flash y descuentos por cantidad — si creas esta oferta,
              los descuentos por cantidad se desactivarán.
            </p>
          </Alert>
        )}

        {/* Conflicto 409: ya hay una oferta por Volumen activa — ofrecer reemplazo en un solo paso */}
        {hasConflict && (
          <Alert variant="warning" className="text-xs">
            <div className="space-y-2">
              <p>
                Este producto ya tiene descuentos por cantidad activos y no puede tener
                también una oferta flash a la vez. Puedes reemplazar los descuentos por
                cantidad por esta oferta flash en un solo paso.
              </p>
              <div className="flex gap-2">
                <Button
                  onClick={handleReplaceOffer}
                  disabled={isReplacing}
                  variant="primary"
                  size="sm"
                >
                  {isReplacing ? 'Reemplazando...' : 'Reemplazar oferta'}
                </Button>
                <Button
                  onClick={() => setHasConflict(false)}
                  variant="secondary"
                  size="sm"
                  disabled={isReplacing}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          </Alert>
        )}

        {error && <Alert variant="error" className="text-xs">{error}</Alert>}

        {!hasConflict && (
          <div className="flex gap-2 pt-3 border-t border-border-subtle">
            <Button
              onClick={handleSubmit}
              disabled={isLoading}
              variant="primary"
              className="flex-1"
              size="sm"
            >
              {isLoading ? 'Guardando...' : existingDeal ? 'Guardar cambios' : 'Crear oferta'}
            </Button>
            <Button
              onClick={onCancel}
              variant="secondary"
              size="sm"
              className={TINTED_BUTTON}
              disabled={isLoading}
            >
              Cancelar
            </Button>
          </div>
        )}
      </div>
    </motion.div>
  );
}
