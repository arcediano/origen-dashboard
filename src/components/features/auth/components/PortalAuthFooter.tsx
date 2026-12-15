'use client';

import type { ComponentProps } from 'react';
import Link from 'next/link';
import { AuthFooter } from '@arcediano/ux-library';
import { resolvePortalLink } from '@/lib/portal-links';

function PortalFooterLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
  // La biblioteca sirve también al marketplace; sus rutas no se cambian allí.
  if (href === '/casos-exito') return null; // No existe esta página en el portal.
  return <Link href={href === '/como-funciona' ? '/help' : resolvePortalLink(href) ?? href} {...props} />;
}

export function PortalAuthFooter(props: Omit<ComponentProps<typeof AuthFooter>, 'linkComponent'>) {
  return <AuthFooter {...props} linkComponent={PortalFooterLink} />;
}
