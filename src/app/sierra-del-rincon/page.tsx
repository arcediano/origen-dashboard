/**
 * Landing de captación de productores de la Sierra del Rincón (/sierra-del-rincon).
 * Página independiente de /auth/register: no comparte ni modifica sus secciones; solo enlaza a ese alta (con `?origen=`).
 */

import type { Metadata } from 'next';
import { RegisterFooter } from '@/components/features/registration/RegisterFooter';
import { SierraHero } from '@/components/features/landing-sierra/SierraHero';
import { SierraFacts } from '@/components/features/landing-sierra/SierraFacts';
import {
  SierraContact, SierraFaq, SierraFlow, SierraIncludes, SierraPreview, SierraSteps, SierraWhy,
} from '@/components/features/landing-sierra/SierraSections';
import { WhatsAppFloat } from '@/components/features/landing-sierra/WhatsAppFloat';

export const metadata: Metadata = {
  title: 'Vende tus productos de la Sierra del Rincón en Origen',
  description:
    'Un escaparate para los productores de la Sierra del Rincón: muestra tus productos a toda España y consigue ventas extra, con alta gratuita y acompañamiento personal por WhatsApp.',
  openGraph: {
    title: 'Productores de la Sierra del Rincón: vuestro escaparate en Origen',
    description: 'Alta gratuita, sin permanencia y con acompañamiento personal. Te ayudo a mostrar tus productos y a conseguir alguna venta extra.',
    type: 'website',
  },
};

export default function SierraDelRinconPage() {
  return (
    <main className="min-h-screen overflow-x-clip bg-origen-crema/30">
      <SierraHero />
      <SierraFacts />
      <SierraWhy />
      <SierraFlow />
      <SierraPreview />
      <SierraIncludes />
      <SierraSteps />
      <SierraFaq />
      <SierraContact />
      <RegisterFooter />
      <WhatsAppFloat />
    </main>
  );
}
