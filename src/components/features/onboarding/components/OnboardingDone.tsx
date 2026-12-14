'use client';

import * as React from 'react';
import Link from 'next/link';
import { Button, Card, CardIconHeader } from '@arcediano/ux-library';
import { ReadinessProvider } from '@/contexts/ReadinessContext';
import { SellChecklistCard } from '@/components/features/verification/SellChecklistCard';
import { ProfileVisibilityCard } from '@/app/dashboard/profile/components/ProfileVisibilityCard';
import { getProducerProfile, type ProducerProfileData } from '@/lib/api/producers';
import { BookOpen, PackagePlus, PartyPopper } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';

interface OnboardingDoneProps {
  businessName?: string;
}

/**
 * Pantalla final del alta: lo que falta para vender (con enlace directo a cada paso: la documentación y los cobros se piden en el
 * panel, no aquí) y los siguientes pasos útiles.
 */
export function OnboardingDone(props: OnboardingDoneProps) {
  // La pantalla final se muestra en /onboarding, fuera del layout del panel que provee la readiness: sin este proveedor
  // `SellChecklistCard` lanzaba un error de renderizado al completar el alta.
  return (
    <ReadinessProvider>
      <OnboardingDoneContent {...props} />
    </ReadinessProvider>
  );
}

function OnboardingDoneContent({ businessName }: OnboardingDoneProps) {
  // Perfil real para marcar qué ya está hecho en «Cómo destacar en Productores».
  const [profile, setProfile] = React.useState<ProducerProfileData | null | undefined>(undefined);
  React.useEffect(() => {
    let active = true;
    getProducerProfile().then((res) => active && setProfile(res.data ?? null)).catch(() => active && setProfile(null));
    return () => { active = false; };
  }, []);

  return (
    <div className="mx-auto max-w-2xl space-y-4" data-testid="onboarding-done">
      <div className="rounded-[28px] border border-origen-pradera/25 bg-surface-alt p-5 text-center shadow-sm sm:p-8">
        <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-origen-pradera/15 text-hoja-tinta">
          <PartyPopper className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="text-h2 font-bold text-origen-bosque">
          {businessName ? `¡Bien hecho, ${businessName}!` : '¡Bien hecho!'}
        </h1>
        <p className="mt-2 text-sm text-text-subtle sm:text-base">
          Tu tienda ya está creada. Para que se vea en la web te faltan unos pasos, que puedes hacer ahora o cuando quieras desde tu panel.
        </p>
      </div>

      <SellChecklistCard />

      <ProfileVisibilityCard profile={profile} />

      <Card variant="section" padding="md" className="rounded-2xl">
        <CardIconHeader icon={<PackagePlus className="h-5 w-5" />} title="Siguientes pasos" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Button asChild variant="primary" className="w-full">
            <Link href="/dashboard/products/create">
              <PackagePlus className="mr-2 h-4 w-4" aria-hidden="true" />
              Crear mi primer producto
            </Link>
          </Button>
          <Button asChild variant="outline" className={cn(TINTED_BUTTON, 'w-full')}>
            <Link href="/dashboard/profile/business#historia">
              <BookOpen className="mr-2 h-4 w-4" aria-hidden="true" />
              Completar mi perfil
            </Link>
          </Button>
        </div>
        <div className="mt-3 text-center">
          <Button asChild variant="ghost" size="sm" className={TINTED_BUTTON}>
            <Link href="/dashboard">Ir a mi panel</Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}

export default OnboardingDone;
