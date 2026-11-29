/**
 * @component ProfileBuyerPreview
 * @description "Así lo verá el comprador": una maqueta de cómo quedan en la ficha pública del negocio los textos que
 * el asistente propone (o que ya están aceptados), para decidir con la vista del cliente y no solo leyendo un campo
 * suelto. Es una vista orientativa, no el diseño exacto de la tienda.
 */

import { Store } from 'lucide-react';
import type { ProfileReviewFieldKey } from '@/lib/ai-assist/profile-review';

export function ProfileBuyerPreview({
  businessName,
  values,
}: {
  businessName?: string;
  values: Partial<Record<ProfileReviewFieldKey, string>>;
}) {
  const { tagline, description, productionPhilosophy, animalWelfare } = values;
  const empty = !tagline && !description && !productionPhilosophy && !animalWelfare;

  return (
    <section
      aria-label="Vista previa de cómo lo verá el comprador"
      data-testid="profile-buyer-preview"
      className="rounded-2xl border border-border-subtle bg-white p-4 shadow-sm sm:p-5"
    >
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-text-subtle">Así lo verá el comprador</p>
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-origen-pastel text-origen-bosque">
          <Store className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-origen-bosque">{businessName?.trim() || 'Tu negocio'}</h3>
          {tagline && <p className="text-base italic text-text-subtle">{tagline}</p>}
        </div>
      </div>
      {empty ? (
        <p className="mt-3 text-sm text-text-subtle">Aún no hay textos que mostrar.</p>
      ) : (
        <div className="mt-4 space-y-3 text-sm leading-6 text-origen-oscuro">
          {description && (
            <div>
              <h4 className="font-semibold text-origen-bosque">Nuestra historia</h4>
              <p>{description}</p>
            </div>
          )}
          {productionPhilosophy && (
            <div>
              <h4 className="font-semibold text-origen-bosque">Cómo producimos</h4>
              <p>{productionPhilosophy}</p>
            </div>
          )}
          {animalWelfare && (
            <div>
              <h4 className="font-semibold text-origen-bosque">Bienestar animal</h4>
              <p>{animalWelfare}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
