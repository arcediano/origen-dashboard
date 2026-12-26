import * as React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Badge } from '@arcediano/ux-library';

export interface ProfileSection {
  href: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;
  title: string;
  description: string;
  done: boolean;
  doneLabel: string;
  pendingLabel: string;
}

/** Secciones del perfil: lista de navegación en móvil, tarjetas en escritorio (un solo marcado, sin duplicar). */
export function ProfileSectionList({ sections }: { sections: ProfileSection[] }) {
  return (
    <ul
      className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface-alt lg:grid lg:grid-cols-3 lg:gap-6 lg:divide-y-0 lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent"
      data-testid="profile-sections"
    >
      {sections.map(({ href, icon: Icon, title, description, done, doneLabel, pendingLabel }) => (
        <li key={href} className="lg:flex">
          <Link
            href={href}
            className="flex min-h-16 items-center gap-3 px-4 py-4 transition-colors hover:bg-origen-pastel/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera lg:w-full lg:flex-col lg:items-stretch lg:gap-4 lg:rounded-2xl lg:border lg:border-border-subtle lg:bg-surface-alt lg:p-5 lg:shadow-subtle lg:hover:shadow-md"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-origen-pastel/70">
              <Icon className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-body font-semibold leading-tight text-origen-bosque">{title}</span>
              <span className="mt-0.5 block text-sm text-text-subtle">{description}</span>
            </span>
            <span className="flex shrink-0 items-center gap-2 lg:justify-between">
              <Badge variant={done ? 'success' : 'warning'} size="xs">{done ? doneLabel : pendingLabel}</Badge>
              <ChevronRight className="h-4 w-4 text-text-subtle lg:hidden" aria-hidden="true" />
              <span className="hidden items-center gap-1 text-sm font-semibold text-origen-bosque lg:inline-flex">
                {done ? 'Revisar' : 'Completar'}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
