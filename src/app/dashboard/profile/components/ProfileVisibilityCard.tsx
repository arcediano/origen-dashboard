'use client';

import * as React from 'react';
import Link from 'next/link';
import { Badge, Button, Card, CardIconHeader } from '@arcediano/ux-library';
import { ArrowRight, CheckCircle2, Circle, Sparkles } from 'lucide-react';
import type { ProducerProfileData } from '@/lib/api/producers';
import { buildVisibilityChecklist, STORIES_SECTION_NAME, VISIBILITY_TIPS } from '@/lib/profile/visibility';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { cn } from '@/lib/utils';

interface Props {
  /** `undefined` = cargando; `null` = sin datos (se enseña la lista como pendiente). */
  profile: ProducerProfileData | null | undefined;
  className?: string;
}

/**
 * «Cómo destacar en Productores»: qué debe rellenar el productor para tener más notoriedad en la sección Productores de la web y la
 * app y poder salir en «Historias que merece la pena conocer». La lista marca lo ya hecho con los datos reales del perfil.
 */
export function ProfileVisibilityCard({ profile, className }: Props) {
  if (profile === undefined) {
    return <div className={cn('h-40 animate-pulse rounded-2xl bg-origen-pastel/60', className)} role="status" aria-label="Cargando visibilidad" />;
  }
  const { items, storiesReady, missingForStories, doneCount } = buildVisibilityChecklist(profile);

  return (
    <Card variant="section" padding="md" className={cn('rounded-2xl', className)} data-testid="visibility-card">
      <CardIconHeader
        icon={<Sparkles className="h-5 w-5" />}
        title="Cómo destacar en Productores"
        description="Cuanto más cuentes de ti, más te verán los compradores en la web y en la app."
      />

      <p
        className={cn('mb-3 rounded-xl p-3 text-sm', storiesReady ? 'bg-feedback-success-subtle text-feedback-success-text' : 'bg-feedback-warning-subtle text-feedback-warning-text')}
        data-testid="stories-status"
      >
        {storiesReady ? (
          <>
            <strong>Cumples los requisitos</strong> para salir en «{STORIES_SECTION_NAME}», la zona destacada de la sección Productores.
            Se eligen 3 productores del listado; entre los que cumplen, van primero los de ficha más completa.
          </>
        ) : (
          <>
            Para poder salir en <strong>«{STORIES_SECTION_NAME}»</strong> necesitas, como mínimo,{' '}
            {missingForStories.map((i) => i.label.toLowerCase()).join(' y ')}. Entre los que cumplen, van primero los de ficha más completa.
          </>
        )}
      </p>

      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-origen-bosque">Tu ficha</p>
        <Badge variant={storiesReady ? 'success' : 'warning'} size="xs">
          {doneCount} de {items.length} completado
        </Badge>
      </div>

      <ul className="divide-y divide-border-subtle">
        {items.map((item) => (
          <li key={item.id} className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-3">
            {item.done ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-hoja-tinta" aria-hidden="true" />
            ) : (
              <Circle className="mt-0.5 h-5 w-5 shrink-0 text-text-subtle" aria-hidden="true" />
            )}
              <div className="min-w-0 flex-1">
              <p className={cn('text-sm font-medium', item.done ? 'text-text-subtle' : 'text-origen-oscuro')}>
                <span className="sr-only">{item.done ? 'Hecho: ' : 'Pendiente: '}</span>
                {item.label}
                {item.requiredForStories && !item.done && <span className="ml-2 rounded-full bg-feedback-warning-subtle px-2 py-0.5 text-[11px] font-semibold text-feedback-warning-text">Imprescindible</span>}
              </p>
              {!item.done && <p className="text-xs text-text-subtle">{item.hint}</p>}
              </div>
            </div>
            {!item.done && (
              <Button asChild variant="outline" size="sm" className={cn(TINTED_BUTTON, 'ml-8 w-fit shrink-0 sm:ml-0')}>
                <Link href={item.href}>
                  Completar
                  <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-4 rounded-xl bg-origen-pastel/50 p-3">
        <p className="text-sm font-semibold text-origen-bosque">Y además suma…</p>
        <ul className="mt-1.5 space-y-1.5">
          {VISIBILITY_TIPS.map((tip) => (
            <li key={tip.id} className="text-sm text-origen-oscuro">
              <Link href={tip.href} className="font-medium text-origen-pino underline-offset-2 hover:underline">
                {tip.label}
              </Link>
              <span className="text-text-subtle"> — {tip.hint}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export default ProfileVisibilityCard;
