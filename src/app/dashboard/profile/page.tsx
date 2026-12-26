// 📁 /src/app/dashboard/profile/page.tsx
'use client';

import * as React from 'react';
import { 
  User, 
  Store, 
  FileBadge,
} from 'lucide-react';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { PageLoader } from '@arcediano/ux-library';
import { SellChecklistCard } from '@/components/features/verification/SellChecklistCard';
import { ProfileVisibilityCard } from './components/ProfileVisibilityCard';
import { ProfileHubHero } from './components/ProfileHubHero';
import { ProfileSectionList, type ProfileSection } from './components/ProfileSectionList';
import { useProducerProfile } from '@/components/features/dashboard/hooks';
import { useAuth } from '@/contexts/AuthContext';
import { useReadiness } from '@/contexts/ReadinessContext';
import { getPublicStoreUrl } from '@/lib/store-url';
import { getProducerProfile, type ProducerProfileData } from '@/lib/api/producers';

export default function ProfilePage() {
  const { producer, isLoading } = useProducerProfile();
  const { user: authUser } = useAuth();
  const { readiness, isLoading: isReadinessLoading } = useReadiness();

  // Identidad visible del negocio (logo, nombre, eslogan): el mismo dato que ve el cliente en la tienda.
  const [business, setBusiness] = React.useState<ProducerProfileData | null>(null);
  const [businessLoaded, setBusinessLoaded] = React.useState(false);
  React.useEffect(() => {
    let cancelled = false;
    getProducerProfile()
      .then((res) => {
        if (!cancelled) { setBusiness(res.data ?? null); setBusinessLoaded(true); }
      })
      .catch(() => {
        // Degradación silenciosa: sin identidad, el resto del perfil sigue funcionando.
        if (!cancelled) setBusinessLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const businessName = business?.fiscal?.businessName || business?.story?.businessName || '';
  const logoUrl = business?.visual?.logoUrl && /^https?:\/\//i.test(business.visual.logoUrl) ? business.visual.logoUrl : undefined;

  if (isLoading || isReadinessLoading) return <PageLoader message="Cargando perfil..." />;

  // "Información personal" edita nombre/apellidos y teléfono del usuario
  // autenticado (ver profile/personal/page.tsx) — no del productor.
  const personalVerified = Boolean(authUser?.firstName && authUser?.lastName && authUser?.phone);

  // Mismos campos que exige profile/business/page.tsx (businessName, taxId,
  // entityType, location, categories, logo). La historia/descripción de marca
  // es opcional (decisión del humano, 2026-09-30) y ya no cuenta.
  // deliveryOption y stripeConnected quedan fuera: se gestionan en Envíos y
  // Cobros respectivamente, no en "Mi negocio".
  const businessChecks = readiness?.profileChecks;
  const businessVerified = businessChecks
    ? [
        businessChecks.businessName,
        businessChecks.taxId,
        businessChecks.entityType,
        businessChecks.location,
        businessChecks.categories,
        businessChecks.logo,
        // Eslogan obligatorio; `undefined` si el backend aún no lo envía.
        businessChecks.tagline ?? { passed: true },
      ].every((check) => check.passed)
    : Boolean(producer?.categories && producer.categories.length > 0);

  // Documentación y verificación: el estado real es el de la verificación del vendedor (los bloqueos del backend),
  // no el de los documentos sueltos (CIF, seguro…), que ya no son obligatorios para vender.
  const docsPending = (readiness?.blockers ?? []).some(
    (b) => b.startsWith('VERIFICATION_NOT_COMPLETE') || b.startsWith('DOCUMENT_'),
  );
  const docsDone = !docsPending;

  // La barra de completitud refleja exactamente las 3 secciones de abajo.
  const totalTrackedItems = 3;
  const completedTrackedItems = [personalVerified, businessVerified, docsDone].filter(Boolean).length;
  const pendingItems = totalTrackedItems - completedTrackedItems;
  const completion = Math.round((completedTrackedItems / totalTrackedItems) * 100);

  const sections: ProfileSection[] = [
    {
      href: '/dashboard/profile/personal',
      icon: User,
      title: 'Información personal',
      description: 'Datos personales, contacto y dirección.',
      done: personalVerified,
      doneLabel: 'Completo',
      pendingLabel: 'Pendiente',
    },
    {
      href: '/dashboard/profile/business',
      icon: Store,
      title: 'Mi negocio',
      description: 'Empresa, ubicación, categorías, logo y cabecera de tu tienda.',
      done: businessVerified,
      doneLabel: 'Completo',
      pendingLabel: 'Pendiente',
    },
    {
      href: '/dashboard/profile/verification',
      icon: FileBadge,
      title: 'Documentación y verificación',
      description: 'Registros sanitarios, certificaciones y declaración responsable.',
      done: docsDone,
      doneLabel: 'Al día',
      pendingLabel: 'Pendiente',
    },
  ];

  return (
    <div className="w-full">
      <PageHeader
        title="Perfil del productor"
        description="Gestiona la identidad de tu negocio, tus datos personales y tu documentación"
        badgeIcon={User}
        badgeText="Negocio"
        tooltip="Perfil del productor"
        tooltipDetailed="Administra la identidad comercial de tu tienda, los datos personales del productor y la documentación necesaria para vender."
      />

      <div className="container mx-auto px-4 pb-6 sm:px-6 sm:pb-8 lg:px-8 lg:pb-10">

      {/* ── Identidad del negocio: logo + nombre ── */}
      <ProfileHubHero
        businessName={businessName}
        tagline={business?.story?.tagline}
        logoUrl={logoUrl}
        completion={completion}
        pendingItems={pendingItems}
        storeUrl={readiness?.producerStatus === 'ACTIVE' ? getPublicStoreUrl(authUser?.producerCode) : null}
      />
      <div className="mb-5 sm:mb-6" />

      {/* ── Cómo destacar en la sección Productores y en «Historias que merece la pena conocer» ── */}
      <ProfileVisibilityCard profile={business ?? (businessLoaded ? null : undefined)} className="mb-5 sm:mb-6" />

      {/* ── Lo que falta para vender, con acción directa (el mismo bloque que la home) ── */}
      <SellChecklistCard hideWhenVisible className="mb-5 sm:mb-6" />

      {/* ── Secciones del perfil: lista en móvil, tarjetas en escritorio (un solo marcado, sin duplicar) ── */}
      <ProfileSectionList sections={sections} />
      </div>
    </div>
  );
}

