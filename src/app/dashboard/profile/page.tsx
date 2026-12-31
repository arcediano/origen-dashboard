// 📁 /src/app/dashboard/profile/page.tsx
'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { PageLoader } from '@arcediano/ux-library';
import { PROFILE_STEPS, useProfileDone } from './components/ProfileStepper';

/**
 * El perfil son cinco pasos, cada uno en su pantalla. Esta ruta no muestra nada propio:
 * lleva al primer paso que falta (o al primero, si ya está todo al día).
 */
export default function ProfilePage() {
  const router = useRouter();
  const { done, isLoading } = useProfileDone();

  React.useEffect(() => {
    if (isLoading) return;
    const target = PROFILE_STEPS.find((step) => !done[step.key]) ?? PROFILE_STEPS[0];
    router.replace(target.href);
  }, [isLoading, done, router]);

  return <PageLoader message="Abriendo tu perfil..." />;
}
