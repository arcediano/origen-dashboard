'use client';

import * as React from 'react';
import Link from 'next/link';
import { Avatar, Badge, Progress } from '@arcediano/ux-library';

interface Props {
  businessName: string;
  tagline?: string | null;
  logoUrl?: string;
  completion: number;
  pendingItems: number;
}

/**
 * Resumen del perfil comercial: identidad del negocio y qué falta por completar, en una franja compacta.
 * La edición, la vista previa de la cabecera y el asistente IA viven en Mi negocio; aquí no se duplican.
 */
export function ProfileHubHero({ businessName, tagline, logoUrl, completion, pendingItems }: Props) {
  return (
    <section
      className="mt-4 flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-alt p-4 shadow-sm sm:mt-6 sm:flex-row sm:items-center sm:gap-6 sm:p-5"
      data-testid="profile-identity"
      aria-label="Resumen de tu perfil comercial"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar
          src={logoUrl}
          alt={businessName ? `Logo de ${businessName}` : 'Logo del negocio'}
          shape="rounded"
          size="xl"
          className="h-14 w-14 shrink-0 border border-border-subtle bg-surface-alt"
          fallback={<span className="text-lg font-bold text-hoja-tinta">{(businessName || '?').charAt(0).toUpperCase()}</span>}
        />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-origen-bosque sm:text-lg">{businessName || 'Tu negocio'}</p>
          {tagline ? <p className="line-clamp-2 text-sm text-text-subtle">{tagline}</p> : null}
          {!logoUrl && (
            <Link href="/dashboard/profile/business" className="text-xs font-medium text-origen-pino hover:underline">
              Añade tu logo para que los clientes te reconozcan
            </Link>
          )}
        </div>
      </div>

      <div className="w-full space-y-1.5 sm:w-72 sm:shrink-0">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-origen-bosque">Completitud del perfil</p>
          <Badge variant={pendingItems === 0 ? 'success' : 'warning'} size="xs">
            {pendingItems === 0 ? 'Completo' : `${pendingItems} por completar`}
          </Badge>
        </div>
        <div className="flex items-center gap-3">
          <Progress value={completion} className="h-2 flex-1" />
          <span className="text-sm font-bold text-hoja-tinta">{completion}%</span>
        </div>
      </div>
    </section>
  );
}

