'use client';

import * as React from 'react';
import Link from 'next/link';
import { Sparkles, Pencil } from 'lucide-react';
import { Avatar, Badge, Progress } from '@arcediano/ux-library';
import { BannerHeroPreview } from './BannerHeroPreview';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { cn } from '@/lib/utils';

interface Props {
  businessName: string;
  tagline?: string | null;
  logoUrl?: string;
  bannerUrl?: string | null;
  completion: number;
  pendingItems: number;
}

/** Mide la imagen real para que la vista previa use sus proporciones (no se inventan). */
function useImageSize(src?: string | null) {
  const [size, setSize] = React.useState<{ width: number; height: number } | null>(null);
  React.useEffect(() => {
    setSize(null);
    if (!src) return;
    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      if (!cancelled) setSize({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);
  return size;
}

/**
 * Cabecera del perfil comercial: lo primero que ve el productor es cómo se muestra su tienda (vista previa fiel de
 * la cabecera), con su identidad, lo que le falta y el acceso al asistente IA, en una sola tarjeta.
 */
export function ProfileHubHero({ businessName, tagline, logoUrl, bannerUrl, completion, pendingItems }: Props) {
  const size = useImageSize(bannerUrl);

  return (
    <section
      className="mt-4 overflow-hidden rounded-2xl border border-border-subtle bg-surface-alt shadow-sm sm:mt-6"
      data-testid="profile-identity"
      aria-label="Resumen de tu perfil comercial"
    >
      <div className="grid gap-0 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="p-4 sm:p-5">
          {bannerUrl && size ? (
            <BannerHeroPreview src={bannerUrl} width={size.width} height={size.height} businessName={businessName} />
          ) : (
            <div className="flex aspect-[3/1] items-center justify-center rounded-xl bg-surface px-4 text-center text-sm text-text-subtle">
              {bannerUrl ? 'Cargando vista previa…' : 'Aún no tienes imagen de cabecera. Añádela en Mi negocio.'}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4 p-4 sm:p-5 lg:border-l lg:border-border-subtle">
          <div className="flex items-center gap-3">
            <Avatar
              src={logoUrl}
              alt={businessName ? `Logo de ${businessName}` : 'Logo del negocio'}
              shape="rounded"
              size="xl"
              className="h-14 w-14 shrink-0 border border-border-subtle bg-white"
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

          <div className="space-y-1.5">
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

          <div className="mt-auto flex flex-col gap-2 sm:flex-row">
            <Link
              href="/dashboard/profile/business"
              className={cn(TINTED_BUTTON, 'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold')}
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Editar perfil
            </Link>
            <Link
              href="/dashboard/profile/business"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-origen-bosque px-4 text-sm font-semibold text-white transition-colors hover:bg-origen-pino focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Crear con IA
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
