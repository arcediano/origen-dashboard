/**
 * Landing de captación de productores de un territorio. Página independiente de /auth/register: NO enlaza al alta.
 * Solo recoge datos básicos de contacto y lo que produce el productor para contactarle (formulario o WhatsApp).
 */

import { RegisterFooter } from '@/components/features/registration/RegisterFooter';
import { TerritoryHero } from './TerritoryHero';
import { TerritoryFacts } from './TerritoryFacts';
import { TerritoryContact, TerritoryFaq, TerritoryFlow, TerritoryIncludes, TerritoryPreview, TerritorySteps, TerritoryWhy } from './TerritorySections';
import { WhatsAppFloat } from './WhatsAppFloat';
import type { TerritoryLandingConfig } from './config';

export function TerritoryLanding({ config }: { config: TerritoryLandingConfig }) {
  return (
    <main className="min-h-screen overflow-x-clip bg-origen-crema/30">
      <TerritoryHero config={config} />
      <TerritoryFacts />
      <TerritoryWhy config={config} />
      <TerritoryFlow config={config} />
      <TerritoryPreview config={config} />
      <TerritoryIncludes />
      <TerritorySteps config={config} />
      <TerritoryFaq config={config} />
      <TerritoryContact config={config} />
      <RegisterFooter />
      <WhatsAppFloat config={config} />
    </main>
  );
}
