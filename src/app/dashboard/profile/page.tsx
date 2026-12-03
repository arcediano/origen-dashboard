// 📁 /src/app/dashboard/profile/page.tsx
'use client';

import * as React from 'react';
import Link from 'next/link';
import { 
  User, 
  Store, 
  FileBadge,
  ChevronRight
} from 'lucide-react';
import { motion } from 'framer-motion';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { Avatar, Card, CardContent, CardHeader, CardTitle, PageLoader } from '@arcediano/ux-library';
import { Badge, Button } from '@arcediano/ux-library';
import { Progress } from '@arcediano/ux-library';
import { useProducerProfile } from '@/components/features/dashboard/hooks';
import { useAuth } from '@/contexts/AuthContext';
import { useReadiness } from '@/contexts/ReadinessContext';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { getProducerProfile, type ProducerProfileData } from '@/lib/api/producers';

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring" as const,
      stiffness: 300,
      damping: 25
    }
  }
};

export default function ProfilePage() {
  const { producer, isLoading } = useProducerProfile();
  const { user: authUser } = useAuth();
  const { readiness, isLoading: isReadinessLoading } = useReadiness();

  // Identidad visible del negocio (logo, nombre, eslogan): el mismo dato que ve el cliente en la tienda.
  const [business, setBusiness] = React.useState<ProducerProfileData | null>(null);
  React.useEffect(() => {
    let cancelled = false;
    getProducerProfile()
      .then((res) => {
        if (!cancelled) setBusiness(res.data ?? null);
      })
      .catch(() => {
        // Degradación silenciosa: sin identidad, el resto del perfil sigue funcionando.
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
      ].every((check) => check.passed)
    : Boolean(producer?.categories && producer.categories.length > 0);

  // Certificaciones/documentos legales obligatorios (CIF, SEGURO_RC,
  // MANIPULADOR_ALIMENTOS) — cualquier estado distinto de VERIFIED cuenta
  // como pendiente (PENDING, MISSING o REJECTED).
  const certificationsPending = readiness
    ? Object.values(readiness.documentChecks).filter((status) => status !== 'VERIFIED').length
    : 0;

  // La barra de completitud debe reflejar exactamente las 3 secciones de
  // abajo -- antes usaba producer.profileCompletenessPercent, una métrica
  // de backend independiente de estos 3 checks, y podía marcar 100% con
  // secciones realmente pendientes (p. ej. certificaciones).
  const totalTrackedItems = 3;
  const completedTrackedItems = [personalVerified, businessVerified, certificationsPending === 0]
    .filter(Boolean).length;
  const pendingItems = totalTrackedItems - completedTrackedItems;
  const completion = Math.round((completedTrackedItems / totalTrackedItems) * 100);

  return (
    <div className="w-full">
      <PageHeader
        title="Perfil comercial"
        description="Gestiona la identidad de tu negocio, datos personales y certificaciones"
        badgeIcon={User}
        badgeText="Negocio"
        tooltip="Perfil comercial"
        tooltipDetailed="Administra la identidad comercial de tu tienda, los datos personales del productor y las certificaciones necesarias."
      />

      <div className="container mx-auto px-4 pb-6 sm:px-6 sm:pb-8 lg:px-8 lg:pb-10">

      {/* ── Identidad del negocio: logo + nombre ── */}
      <Card className="mt-4 border-border-subtle bg-surface-alt shadow-sm sm:mt-6" data-testid="profile-identity">
        <CardContent className="flex items-center gap-4 p-4 sm:p-5">
          <Avatar
            src={logoUrl}
            alt={businessName ? `Logo de ${businessName}` : 'Logo del negocio'}
            shape="rounded"
            size="xl"
            className="h-16 w-16 shrink-0 border border-border-subtle bg-white sm:h-20 sm:w-20"
            fallback={<span className="text-xl font-bold text-hoja-tinta">{(businessName || '?').charAt(0).toUpperCase()}</span>}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold text-origen-bosque sm:text-lg">{businessName || 'Tu negocio'}</p>
            {business?.story?.tagline && (
              <p className="truncate text-sm text-text-subtle">{business.story.tagline}</p>
            )}
            {!logoUrl && (
              <Link href="/dashboard/profile/business" className="mt-1 inline-block text-xs font-medium text-origen-pino hover:underline">
                Añade tu logo para que los clientes te reconozcan
              </Link>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ── Barra de completitud ── */}
      <div className="mt-4 mb-5 sm:mt-6 sm:mb-8">

        {/* Móvil: fila compacta */}
        <div className="lg:hidden flex items-center gap-3 p-4 rounded-2xl bg-surface-alt border border-border-subtle">
          <div className="w-10 h-10 rounded-xl bg-origen-pradera/10 flex items-center justify-center shrink-0">
            <User className="w-5 h-5 text-hoja-tinta" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-sm font-medium text-origen-bosque">Completitud del perfil</p>
              <span className="text-sm font-bold text-hoja-tinta">{completion}%</span>
            </div>
            <Progress value={completion} className="h-1.5" />
            <p className="text-xs text-text-subtle mt-1">{pendingItems} elementos por completar</p>
          </div>
        </div>

        {/* Desktop: card completa */}
        <Card className="hidden lg:block border-origen-pradera/20 bg-white">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-origen-pradera/10 flex items-center justify-center">
                  <User className="w-6 h-6 text-hoja-tinta" />
                </div>
                <div>
                  <h3 className="font-semibold text-origen-bosque">Completitud del perfil</h3>
                  <p className="text-sm text-muted-foreground">Te faltan {pendingItems} elementos por completar</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-32"><Progress value={completion} className="h-2" /></div>
                <span className="text-sm font-medium text-origen-bosque">{completion}%</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Móvil: lista de navegación nativa ── */}
      <div className="lg:hidden rounded-2xl border border-border-subtle overflow-hidden bg-surface-alt divide-y divide-border-subtle">

        <Link href="/dashboard/profile/personal" className="flex items-center gap-3 px-4 py-4 active:bg-surface-alt transition-colors">
          <div className="w-10 h-10 rounded-xl bg-origen-pradera/10 flex items-center justify-center shrink-0">
            <User className="w-5 h-5 text-hoja-tinta" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[15px] font-semibold text-origen-bosque leading-tight">Información personal</p>
            <p className="text-xs text-text-subtle mt-0.5">Datos personales, contacto y dirección</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant={personalVerified ? 'success' : 'warning'} size="xs">{personalVerified ? 'Verificado' : 'Pendiente'}</Badge>
            <ChevronRight className="w-4 h-4 text-text-subtle" />
          </div>
        </Link>

        <Link href="/dashboard/profile/business" className="flex items-center gap-3 px-4 py-4 active:bg-surface-alt transition-colors">
          <div className="w-10 h-10 rounded-xl bg-origen-pradera/10 flex items-center justify-center shrink-0">
            <Store className="w-5 h-5 text-hoja-tinta" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[15px] font-semibold text-origen-bosque leading-tight">Mi negocio</p>
            <p className="text-xs text-text-subtle mt-0.5">Empresa, ubicación y datos comerciales</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant={businessVerified ? 'success' : 'warning'} size="xs">{businessVerified ? 'Verificado' : 'Pendiente'}</Badge>
            <ChevronRight className="w-4 h-4 text-text-subtle" />
          </div>
        </Link>

        <Link href="/dashboard/profile/certifications" className="flex items-center gap-3 px-4 py-4 active:bg-surface-alt transition-colors">
          <div className="w-10 h-10 rounded-xl bg-origen-pradera/10 flex items-center justify-center shrink-0">
            <FileBadge className="w-5 h-5 text-hoja-tinta" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[15px] font-semibold text-origen-bosque leading-tight">Certificaciones</p>
            <p className="text-xs text-text-subtle mt-0.5">Certificaciones de calidad y documentos legales</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant={certificationsPending > 0 ? 'warning' : 'success'} size="xs">
              {certificationsPending > 0 ? `${certificationsPending} pendientes` : 'Al día'}
            </Badge>
            <ChevronRight className="w-4 h-4 text-text-subtle" />
          </div>
        </Link>

      </div>

      {/* ── Desktop: grid de cards ── */}
      <div className="hidden lg:grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">

        {/* CARD 1: Información personal */}
        <motion.div variants={itemVariants} initial="hidden" animate="visible" className="flex">
          <Card className="hover:shadow-lg transition-all group flex flex-col w-full">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <User className="w-5 h-5 text-hoja-tinta" />
                  Información personal
                </CardTitle>
                <Badge variant={personalVerified ? 'success' : 'warning'} size="xs">{personalVerified ? 'Verificado' : 'Pendiente'}</Badge>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col">
              <p className="text-sm text-muted-foreground leading-relaxed">
                Gestiona tus datos personales, información de contacto y dirección.
              </p>
              <div className="flex-1" />
              <div className="flex justify-end mt-4">
                <Link href="/dashboard/profile/personal">
                                  <Button variant="secondary" size="sm" className={TINTED_BUTTON}>
                    <span className="flex items-center gap-1">
                      Ver detalles
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* CARD 2: Mi negocio */}
        <motion.div variants={itemVariants} initial="hidden" animate="visible" className="flex">
          <Card className="hover:shadow-lg transition-all group flex flex-col w-full">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Store className="w-5 h-5 text-hoja-tinta" />
                  Mi negocio
                </CardTitle>
                <Badge variant={businessVerified ? 'success' : 'warning'} size="xs">{businessVerified ? 'Verificado' : 'Pendiente'}</Badge>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col">
              <p className="text-sm text-muted-foreground leading-relaxed">
                Administra la información de tu empresa, ubicación, categorías y datos comerciales.
              </p>
              <div className="flex-1" />
              <div className="flex justify-end mt-4">
                <Link href="/dashboard/profile/business">
                                  <Button variant="secondary" size="sm" className={TINTED_BUTTON}>
                    <span className="flex items-center gap-1">
                      Ver detalles
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* CARD 3: Certificaciones y documentos */}
        <motion.div variants={itemVariants} initial="hidden" animate="visible" className="flex">
          <Card className="hover:shadow-lg transition-all group flex flex-col w-full">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <FileBadge className="w-5 h-5 text-hoja-tinta" />
                  Certificaciones
                </CardTitle>
                <Badge variant={certificationsPending > 0 ? 'warning' : 'success'} size="xs">
                  {certificationsPending > 0 ? `${certificationsPending} pendientes` : 'Al día'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col">
              <p className="text-sm text-muted-foreground leading-relaxed">
                Gestiona tus certificaciones de calidad, sellos ecológicos y documentos legales.
              </p>
              <div className="flex-1" />
              <div className="flex justify-end mt-4">
                <Link href="/dashboard/profile/certifications">
                                  <Button variant="secondary" size="sm" className={TINTED_BUTTON}>
                    <span className="flex items-center gap-1">
                      Ver detalles
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </motion.div>

      </div>
      </div>
    </div>
  );
}

