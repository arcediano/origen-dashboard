import { notFound } from 'next/navigation';
import { ADS_ENABLED } from '@/lib/ads-enabled';

/** Publicidad aparcada en la primera fase (decisión del humano, 2026-12-12): sin `NEXT_PUBLIC_ADS_ENABLED=true`, estas pantallas no existen. */
export default function AdsSectionLayout({ children }: { children: React.ReactNode }) {
  if (!ADS_ENABLED) notFound();
  return <>{children}</>;
}
