/**
 * @page PerfilPage
 * @description Página de perfil de usuario — tab raíz mobile.
 * Contiene cabecera con avatar/nombre/email, accesos a Cuenta, Configuraciones,
 * Ayuda y botón de cerrar sesión.
 */

'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useLogout } from '@/hooks/useLogout';
import { useReadiness } from '@/contexts/ReadinessContext';
import { mapBlockerToText, splitStatusBlocker } from '@/lib/readiness-blockers';
import { Avatar, AvatarFallback, Badge, appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD } from '@arcediano/ux-library';
import { AlertTriangle, BarChart3, CalendarPlus, ChevronRight, Eye, EyeOff, FileText, HelpCircle, Layers, LogOut, Receipt, Scale, Settings2, User, Wallet, Zap } from 'lucide-react';

export default function PerfilPage() {
  const { user } = useAuth();
  const { logout } = useLogout();
  const { readiness: readinessReport } = useReadiness();

  const userName = useMemo(() => {
    const full = `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim();
    return full || 'Tu cuenta';
  }, [user?.firstName, user?.lastName]);

  const userInitials = useMemo(() => {
    return `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toUpperCase() || 'OR';
  }, [user?.firstName, user?.lastName]);

  const menuItems = [
    {
      id: 'cuenta',
      label: 'Mi cuenta',
      description: 'Seguridad, cuenta de cobro y perfil comercial',
      href: '/dashboard/account',
      icon: User,
    },
    {
      id: 'disputas',
      label: 'Disputas',
      description: 'Conversación con compradores y el equipo de Origen',
      href: '/dashboard/disputas',
      icon: Scale,
    },
    // Finanzas: en escritorio es una sección del menú lateral; en móvil se llega desde aquí, con las mismas entradas y el mismo orden.
    {
      id: 'cobros-y-pagos',
      label: 'Cobros y pagos',
      description: 'Próximos cobros, pagos pendientes e historial',
      href: '/dashboard/finanzas',
      icon: Wallet,
    },
    {
      id: 'facturas-venta',
      label: 'Facturas de venta',
      description: 'Las facturas que tú emites a tus clientes',
      href: '/dashboard/facturas',
      icon: FileText,
    },
    {
      id: 'facturas-origen',
      label: 'Facturas de Origen',
      description: 'Comisión mensual, publicidad y créditos de IA que Origen te factura',
      href: '/dashboard/finanzas/facturas-origen',
      icon: Receipt,
    },
    // Marketing (Descuentos y Publicidad): en escritorio viven en el menú lateral; en móvil la barra inferior no los incluye, así que se llega desde aquí, con las mismas entradas y el mismo orden que el menú lateral.
    {
      id: 'oferta-flash',
      label: 'Oferta flash',
      description: 'Descuentos por tiempo limitado en tus productos',
      href: '/dashboard/ofertas-flash',
      icon: Zap,
    },
    {
      id: 'ofertas-cantidad',
      label: 'Ofertas por cantidad',
      description: 'Descuentos al comprar varias unidades',
      href: '/dashboard/ofertas-por-cantidad',
      icon: Layers,
    },
    {
      id: 'publicidad-campanas',
      label: 'Campañas de publicidad',
      description: 'Tus campañas, su rendimiento y las facturas de publicidad',
      href: '/dashboard/account/publicidad',
      icon: BarChart3,
    },
    {
      id: 'publicidad-reservar',
      label: 'Reservar publicidad',
      description: 'Reserva un punto de publicidad para tus productos',
      href: '/dashboard/account/publicidad/reservar',
      icon: CalendarPlus,
    },
    {
      id: 'configuraciones',
      label: 'Configuraciones',
      description: 'Preferencias de notificaciones por email y push',
      href: '/dashboard/configuracion',
      icon: Settings2,
    },
    {
      id: 'ayuda',
      label: 'Centro de ayuda',
      description: 'Resuelve tus dudas y contacta soporte',
      href: '/ayuda',
      icon: HelpCircle,
    },
  ] as const;

  return (
    <div className={`w-full ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)}`}>

      {/* ── Page title ── */}
      <div className="px-4 pt-6 pb-2 sm:px-6">
        <h1 className="text-xl font-semibold text-origen-bosque">Cuenta</h1>
      </div>

      <div className="container mx-auto px-4 py-3 sm:px-6 space-y-4 max-w-lg">

        {/* ── User header card ── */}
        <div className="rounded-2xl border border-origen-pradera/20 bg-surface-alt p-5 shadow-sm">
          <div className="flex items-center gap-4">
            <Avatar className="w-16 h-16 ring-2 ring-white shadow-lg shrink-0">
              <AvatarFallback className="bg-origen-bosque text-white text-xl font-semibold">
                {userInitials}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-lg font-semibold text-origen-bosque truncate">{userName}</p>
              <p className="text-sm text-muted-foreground truncate mt-0.5">{user?.email ?? ''}</p>
              <div className="mt-2">
                <Badge variant="leaf" size="xs" className="px-2 py-0.5">
                  Productor
                </Badge>
              </div>
            </div>
          </div>
        </div>

        {/* ── Visibilidad en marketplace ──
            Equivalente móvil del bloque de UserMenu.tsx (cabecera desktop,
            líneas ~183-245) — mismo dato (readinessReport de
            useReadiness()) y mismos helpers de readiness-blockers.ts, para
            que un productor sin visibilidad en el marketplace tenga el
            mismo aviso persistente en móvil que ya tenía en escritorio. */}
        {readinessReport && (
          <div className="rounded-2xl border border-border-subtle bg-surface-alt p-4 shadow-sm">
            <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider mb-2">
              Visibilidad en marketplace
            </p>
            {readinessReport.canSubmitProducts ? (
              <div className="flex items-center gap-2 text-feedback-success-text">
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span className="text-xs font-medium">Visible — productos publicados</span>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-feedback-danger-text">
                  <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-xs font-medium">Perfil no visible en el marketplace</span>
                </div>
                {(() => {
                  const { statusBlocker, fieldBlockers } = splitStatusBlocker(
                    readinessReport.blockers,
                  );
                  // Si el único motivo es el estado del productor (gate de
                  // revisión manual, no un campo que pueda rellenar), se
                  // muestra igualmente — ver misma nota en UserMenu.tsx.
                  const reasons =
                    fieldBlockers.length > 0
                      ? fieldBlockers.slice(0, 2)
                      : statusBlocker
                        ? [statusBlocker]
                        : [];
                  return reasons.map((blocker) => (
                    <p key={blocker} className="text-[11px] text-text-muted pl-5">
                      · {mapBlockerToText(blocker)}
                    </p>
                  ));
                })()}
              </div>
            )}
            {readinessReport.blockers.some((b) => b.startsWith('DOCUMENT_EXPIRED') || b.startsWith('DOCUMENT_MISSING') || b.startsWith('DOCUMENT_REJECTED') || b.startsWith('DOCUMENT_PENDING')) && (
              <Link
                href="/dashboard/profile/certifications"
                className="mt-2 flex items-center gap-1.5 text-[11px] text-hoja-tinta hover:underline"
              >
                <AlertTriangle className="w-3 h-3" />
                Revisar documentos requeridos →
              </Link>
            )}
          </div>
        )}

        {/* ── Navigation options ── */}
        <div className="rounded-2xl border border-border-subtle bg-surface-alt overflow-hidden shadow-sm">
          {menuItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 px-4 py-4 hover:bg-origen-crema/50 active:bg-origen-crema/70 transition-colors group',
                  index > 0 && 'border-t border-border-subtle',
                )}
              >
                <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center group-hover:bg-origen-pradera/10 transition-colors shrink-0">
                  <Icon className="w-5 h-5 text-text-subtle group-hover:text-origen-pradera transition-colors" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-origen-bosque">{item.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-border group-hover:text-origen-pradera transition-colors shrink-0" />
              </Link>
            );
          })}
        </div>

        {/* ── Logout ── */}
        <div className="rounded-2xl border border-border-subtle bg-surface-alt overflow-hidden shadow-sm">
          <button
            onClick={() => { void logout(); }}
            className="w-full flex items-center gap-3 px-4 py-4 hover:bg-red-50 active:bg-red-100 transition-colors group"
            type="button"
          >
            <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center group-hover:bg-red-100 transition-colors shrink-0">
              <LogOut className="w-5 h-5 text-red-500" />
            </div>
            <div className="flex-1 text-left">
              <p className="text-sm font-medium text-red-600">Cerrar sesión</p>
              <p className="text-xs text-muted-foreground mt-0.5">Salir de tu cuenta de forma segura</p>
            </div>
          </button>
        </div>

      </div>
    </div>
  );
}
