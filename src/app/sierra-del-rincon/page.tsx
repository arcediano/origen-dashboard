/** Landing de captación de productores de la Sierra del Rincón (/sierra-del-rincon). Ver `landing-territorio`. */

import type { Metadata } from 'next';
import { TerritoryLanding } from '@/components/features/landing-territorio/TerritoryLanding';
import { SIERRA_DEL_RINCON as config } from '@/components/features/landing-territorio/config';

export const metadata: Metadata = {
  title: config.metadataTitle,
  description: config.metadataDescription,
  openGraph: { title: config.ogTitle, description: config.ogDescription, type: 'website' },
};

export default function SierraDelRinconPage() {
  return <TerritoryLanding config={config} />;
}
