'use client';

import Link from 'next/link';
import { ChevronRight, CreditCard, HelpCircle, KeyRound, Megaphone, MonitorCog, Receipt, Settings2, Store } from 'lucide-react';
import { appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD, Card, CardContent, CardHeader, CardTitle, CardIconHeader } from '@arcediano/ux-library';
import { PageHeader } from '@/app/dashboard/components/PageHeader';

export default function AccountPage() {
  const accountSections = [
    {
      title: 'Seguridad',
      description: 'Cambia tu contraseña y activa verificación en dos pasos.',
      href: '/dashboard/account/security',
      icon: KeyRound,
      meta: 'Protección',
    },
    {
      title: 'Cobros',
      description: 'Revisa Stripe, verificacion y estado de tus cobros.',
      href: '/dashboard/account/payments',
      icon: CreditCard,
      meta: 'Pagos',
    },
    {
      title: 'Facturación',
      description: 'Consulta y descarga tus facturas de comisión mensual.',
      href: '/dashboard/account/facturacion',
      icon: Receipt,
      meta: 'Facturación',
    },
    {
      title: 'Publicidad',
      description: 'Reserva puntos de publicidad, consulta su rendimiento y tus facturas.',
      href: '/dashboard/account/publicidad',
      icon: Megaphone,
      meta: 'Publicidad',
    },
    {
      title: 'Perfil comercial',
      description: 'Actualiza la identidad comercial de tu tienda y tus documentos.',
      href: '/dashboard/profile',
      icon: Store,
      meta: 'Perfil comercial',
    },
  ];

  return (
    <div className="w-full">
      <PageHeader
        title="Cuenta"
        description="Gestiona en un único lugar tu seguridad, cobros y preferencias"
        badgeIcon={Settings2}
        badgeText="Cuenta"
        tooltip="Cuenta"
        tooltipDetailed="Este espacio concentra tareas personales y de configuración, sin duplicar notificaciones."
      />

      <div className={`container mx-auto px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8 space-y-6`}>
        <Card variant="section" padding="md">
          <CardIconHeader
            icon={<MonitorCog className="h-5 w-5 text-hoja-tinta" />}
            title="Una sola entrada para toda tu cuenta"
            description="Aquí se concentran tareas personales y configuración. Notificaciones se gestionan desde la campana."
          />
        </Card>

        <Card className="rounded-2xl border border-border-subtle shadow-sm overflow-hidden">
          {accountSections.map((section, index) => {
            const Icon = section.icon;
            return (
              <Link
                key={section.title}
                href={section.href}
                className={`flex items-center gap-4 p-4 hover:bg-surface-alt transition-colors ${index > 0 ? 'border-t border-border-subtle' : ''}`}
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-origen-pradera/10 shrink-0">
                  <Icon className="h-5 w-5 text-hoja-tinta" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-origen-bosque">{section.title}</p>
                  <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{section.description}</p>
                </div>
                <ChevronRight className="h-5 w-5 text-text-subtle shrink-0" />
              </Link>
            );
          })}
        </Card>

        <div>
          <Card className="rounded-2xl border border-border-subtle shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-hoja-tinta" />
                Soporte y ayuda
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link href="/ayuda" className="flex items-center justify-between rounded-xl border border-border-subtle p-4 transition-colors hover:bg-surface-alt">
                <div>
                  <p className="text-sm font-medium text-origen-bosque">Centro de ayuda</p>
                  <p className="mt-1 text-xs text-muted-foreground">Resuelve dudas sobre pedidos, cobros y configuracion.</p>
                </div>
                <ChevronRight className="h-4 w-4 text-text-subtle" />
              </Link>
              <Link href="/dashboard/account/security" className="flex items-center justify-between rounded-xl border border-border-subtle p-4 transition-colors hover:bg-surface-alt">
                <div>
                  <p className="text-sm font-medium text-origen-bosque">Revisar seguridad</p>
                  <p className="mt-1 text-xs text-muted-foreground">Contraseña, 2FA y protección de acceso.</p>
                </div>
                <KeyRound className="h-4 w-4 text-text-subtle" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
