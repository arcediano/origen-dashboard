/**
 * @page PerfilPage
 * @description Página de perfil de usuario — tab raíz mobile.
 * Contiene cabecera con avatar/nombre/email, accesos a Cuenta, Configuraciones,
 * Ayuda y botón de cerrar sesión.
 */

'use client';

import { ADS_ENABLED } from '@/lib/ads-enabled';
import { useMemo } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useLogout } from '@/hooks/useLogout';
import { useReadiness } from '@/contexts/ReadinessContext';
import { mapBlockerToText, splitStatusBlocker } from '@/lib/readiness-blockers';
import { Avatar, AvatarFallback, Badge, appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD } from '@arcediano/ux-library';
import { AlertTriangle, ChevronRight, Eye, EyeOff, HelpCircle, LogOut, Settings2, User } from 'lucide-react';
import { SALES_AREA_SECTION_IDS, isSalesAreaLocked } from '@/lib/store-visibility';
import { DASHBOARD_NAV_SECTIONS, MOBILE_ROOT_TABS, type MenuItem, type SubmenuItem } from '@/constants/sidebar';


// ─── Estructura del menú de la pestaña Cuenta (móvil) ──────────────────────────
// En móvil la barra inferior solo lleva Pedidos, Productos, Inicio, Reseñas y Cuenta; el resto del menú lateral cuelga de
// aquí, con las MISMAS secciones, subsecciones, nombres, iconos y orden que en escritorio (se derivan de DASHBOARD_NAV_SECTIONS,
// así no pueden desajustarse). Solo las descripciones son propias de esta pantalla.

interface PerfilEntry {
  id: string;
  label: string;
  description?: string;
  href: string;
  icon: React.ElementType;
}

interface PerfilGroup {
  /** Subsección (p. ej. «Descuentos» o «Publicidad» dentro de Marketing). */
  title?: string;
  entries: PerfilEntry[];
}

interface PerfilSection {
  id: string;
  label: string;
  groups: PerfilGroup[];
}

const DESCRIPTIONS: Record<string, string> = {
  disputas: 'Conversación con compradores y el equipo de Origen',
  'perfil-productor': 'Tus datos, tu negocio, certificaciones y documentación',
  'cobros-y-pagos': 'Próximos cobros, pagos pendientes e historial',
  facturacion: ADS_ENABLED ? 'Tus facturas de venta y las que Origen te emite por comisión, publicidad y créditos' : 'Tus facturas de venta y las que Origen te emite por comisión y créditos',
  'creditos-rewards': 'Tu saldo, los premios por vender y tus movimientos',
  'oferta-flash': 'Descuentos por tiempo limitado en tus productos',
  'ofertas-cantidad': 'Descuentos al comprar varias unidades',
  'publicidad-campanas': 'Tus campañas, su rendimiento y las facturas de publicidad',
  'publicidad-reservar': 'Reserva un punto de publicidad para tus productos',
};

const rootTabHrefs = new Set(MOBILE_ROOT_TABS.map((tab) => tab.href));

const toEntry = (item: MenuItem | SubmenuItem): PerfilEntry | null =>
  item.href && 'icon' in item && item.icon
    ? { id: item.id, label: item.label, description: DESCRIPTIONS[item.id], href: item.href, icon: item.icon }
    : null;

/** Entradas de una sección del menú lateral que no están ya en la barra inferior, agrupadas por submenú. */
function groupsFor(sectionId: string): PerfilGroup[] {
  const section = DASHBOARD_NAV_SECTIONS.find((s) => s.id === sectionId);
  if (!section) return [];
  const groups: PerfilGroup[] = [];
  const plain: PerfilEntry[] = [];
  for (const item of section.items) {
    if (item.submenu) {
      const entries = item.submenu.map(toEntry).filter((e): e is PerfilEntry => !!e);
      if (entries.length > 0) groups.push({ title: item.label, entries });
    } else if (item.href && !rootTabHrefs.has(item.href)) {
      const entry = toEntry(item);
      if (entry) plain.push(entry);
    }
  }
  return plain.length > 0 ? [{ entries: plain }, ...groups] : groups;
}

const PERFIL_SECTIONS: PerfilSection[] = [
  {
    id: 'cuenta',
    label: 'Cuenta',
    groups: [
      {
        entries: [
          { id: 'cuenta', label: 'Mi cuenta', description: 'Seguridad, cuenta de cobro y perfil comercial', href: '/dashboard/account', icon: User },
          { id: 'configuraciones', label: 'Configuraciones', description: 'Preferencias de notificaciones por email y push', href: '/dashboard/configuracion', icon: Settings2 },
          { id: 'ayuda', label: 'Centro de ayuda', description: 'Resuelve tus dudas y contacta soporte', href: '/ayuda', icon: HelpCircle },
        ],
      },
    ],
  },
  // Secciones del menú lateral que la barra inferior no cubre: Mi tienda (Perfil), Ventas (Disputas), Marketing y Finanzas.
  ...(['tienda', 'ventas', 'rendimiento', 'finanzas', 'creditos'] as const)
    .map((id) => ({
      id,
      label: DASHBOARD_NAV_SECTIONS.find((s) => s.id === id)?.label ?? id,
      groups: groupsFor(id),
    }))
    .filter((section) => section.groups.length > 0),
];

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

  // Ventas, Marketing y Finanzas no se ofrecen hasta que la tienda es visible en la web.
  const sections = isSalesAreaLocked(readinessReport)
    ? PERFIL_SECTIONS.filter((section) => !SALES_AREA_SECTION_IDS.includes(section.id))
    : PERFIL_SECTIONS;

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

        {/* ── Navegación por secciones (las mismas que el menú lateral) ── */}
        {sections.map((section) => (
          <section key={section.id} aria-labelledby={`perfil-${section.id}`} data-testid={`perfil-section-${section.id}`}>
            <h2
              id={`perfil-${section.id}`}
              className="px-1 pb-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted"
            >
              {section.label}
            </h2>
            <div className="rounded-2xl border border-border-subtle bg-surface-alt overflow-hidden shadow-sm">
              {section.groups.map((group, groupIndex) => (
                <div key={group.title ?? groupIndex} className={cn(groupIndex > 0 && 'border-t border-border-subtle')}>
                  {group.title && (
                    <p className="bg-origen-crema/40 px-4 py-2 text-xs font-semibold text-text-subtle">{group.title}</p>
                  )}
                  {group.entries.map((item, index) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        className={cn(
                          'flex items-center gap-3 px-4 py-4 hover:bg-origen-crema/50 active:bg-origen-crema/70 transition-colors group',
                          (index > 0 || group.title) && 'border-t border-border-subtle',
                          group.title && index === 0 && 'border-t-0',
                        )}
                      >
                        <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center group-hover:bg-origen-pradera/10 transition-colors shrink-0">
                          <Icon className="w-5 h-5 text-text-subtle group-hover:text-origen-pradera transition-colors" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-origen-bosque">{item.label}</p>
                          {item.description && <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>}
                        </div>
                        <ChevronRight className="w-4 h-4 text-border group-hover:text-origen-pradera transition-colors shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>
        ))}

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
