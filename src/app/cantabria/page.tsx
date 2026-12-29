/** Landing de captación de productores de toda Cantabria (/cantabria). Ver `landing-territorio`. */

import type { Metadata } from 'next';
import { TerritoryLanding } from '@/components/features/landing-territorio/TerritoryLanding';
import { CANTABRIA as config } from '@/components/features/landing-territorio/config';

export const metadata: Metadata = {
  title: config.metadataTitle,
  description: config.metadataDescription,
  openGraph: { title: config.ogTitle, description: config.ogDescription, type: 'website' },
};

export default function CantabriaPage() {
  return <TerritoryLanding config={config} />;
}
