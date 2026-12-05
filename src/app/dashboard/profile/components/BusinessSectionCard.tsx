'use client';

/**
 * Cabecera común de las tarjetas de «Mi negocio»: icono, título, etiquetas y estado de completitud.
 * Antes el mismo bloque se repetía seis veces con pequeñas diferencias.
 */
import type { ReactNode } from 'react';
import { CheckCircle, type LucideIcon } from 'lucide-react';
import { Badge, CardHeader, CardTitle } from '@arcediano/ux-library';
import type { SectionStatus } from '@/lib/profile/business-form';

export function SectionStatusBadge({ status }: { status: SectionStatus }) {
  if (status.isComplete) {
    return (
      <Badge variant="success" size="xs" className="w-fit gap-1">
        <CheckCircle className="h-3 w-3" aria-hidden="true" />
        Completo
      </Badge>
    );
  }
  return (
    <Badge variant={status.percent >= 50 ? 'warning' : 'outline'} size="xs" className="w-fit">
      {status.percent}% completado
    </Badge>
  );
}

interface SectionHeaderProps {
  icon: LucideIcon;
  title: string;
  /** Etiquetas junto al título («Opcional», «Obligatorio»…). */
  tags?: ReactNode;
  /** Estado de completitud; sin él no se muestra etiqueta de estado. */
  status?: SectionStatus;
  /** Etiqueta fija a la derecha cuando no hay estado (p. ej. «Opcional»). */
  trailing?: ReactNode;
  /** Texto de ayuda bajo el título. */
  children?: ReactNode;
}

export function SectionHeader({ icon: Icon, title, tags, status, trailing, children }: SectionHeaderProps) {
  return (
    <CardHeader>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <CardTitle className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg">
          <Icon className="h-5 w-5 shrink-0 text-hoja-tinta" aria-hidden="true" />
          {title}
          {tags}
        </CardTitle>
        {status ? <SectionStatusBadge status={status} /> : trailing}
      </div>
      {children}
    </CardHeader>
  );
}
