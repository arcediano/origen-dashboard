// /src/app/dashboard/components/header/UserMenu.tsx
'use client';

import * as React from 'react';
import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@arcediano/ux-library';
import { Badge } from '@arcediano/ux-library';
import { User, LogOut, ChevronRight, HelpCircle, Settings2, Eye, EyeOff, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLogout } from '@/hooks/useLogout';
import type { ProducerReadinessReport } from '@/lib/api/onboarding';
import { mapBlockerToText, splitStatusBlocker } from '@/lib/readiness-blockers';
import { DASHBOARD_NAV_SECTIONS } from '@/constants/sidebar';
import { isSalesAreaLocked } from '@/lib/store-visibility';

// Sección «Finanzas» del menú lateral: el menú del avatar reutiliza la misma fuente (mismas entradas, mismo orden e iconos)
// para que ambos menús no se desincronicen.
const FINANCE_SECTION = DASHBOARD_NAV_SECTIONS.find((section) => section.id === 'finanzas');

interface UserMenuProps {
  userName: string;
  userEmail: string;
  userInitials: string;
  userAvatar?: string;
  userType?: 'producer' | 'customer';
  /** Informe de requisitos del productor — opcional, solo para role=PRODUCER */
  readinessReport?: ProducerReadinessReport | null;
}

export function UserMenu({
  userName,
  userEmail,
  userInitials,
  userAvatar,
  userType = 'producer',
  readinessReport,
}: UserMenuProps) {
  const { logout } = useLogout();
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const menuId = React.useId();

  const closeMenu = () => {
    setIsOpen(false);
    buttonRef.current?.focus();
  };

  const toggleMenu = () => {
    setIsOpen((prev) => !prev);
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggleMenu();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || dropdownRef.current?.contains(target)) return;
      closeMenu();
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMenu();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  // Navegación por teclado dentro del menú (Arrow Up/Down, Home, End)
  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      dropdownRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []
    );
    const idx = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(idx + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  // Mover foco al primer menuitem cuando el menú se abre
  useEffect(() => {
    if (isOpen && dropdownRef.current) {
      const first = dropdownRef.current.querySelector<HTMLElement>('[role="menuitem"]');
      first?.focus();
    }
  }, [isOpen]);

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        onClick={toggleMenu}
        onKeyDown={handleTriggerKeyDown}
        className="relative focus:outline-none group"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
        aria-label="Abrir menú de usuario"
        type="button"
      >
        <Avatar
          className={cn(
            'w-10 h-10 ring-2 transition-all cursor-pointer',
            isOpen
              ? 'ring-hoja-tinta ring-offset-2 scale-105'
              : 'ring-white group-hover:ring-origen-pradera shadow-md',
          )}
        >
          {userAvatar ? (
            <AvatarImage src={userAvatar} alt={userName} />
          ) : (
            <AvatarFallback className="bg-origen-bosque text-white text-sm font-semibold">
              {userInitials}
            </AvatarFallback>
          )}
        </Avatar>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={dropdownRef}
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-3 w-72 bg-surface-alt rounded-2xl shadow-xl border border-border-subtle overflow-hidden z-50"
            id={menuId}
            role="menu"
            aria-label="Opciones de cuenta"
            onKeyDown={handleMenuKeyDown}
          >
            <div className="px-5 py-5 bg-origen-crema/40 border-b border-border-subtle">
              <div className="flex items-start gap-4">
                <Avatar className="w-14 h-14 ring-2 ring-surface-alt shadow-lg">
                  <AvatarFallback className="bg-origen-bosque text-white text-lg font-semibold">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-lg font-semibold text-origen-bosque truncate">{userName}</p>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{userEmail}</p>
                  <div className="flex items-center gap-2 mt-3">
                    <Badge variant="leaf" size="xs" className="px-2 py-0.5">
                      {userType === 'producer' ? 'Productor' : 'Comprador'}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Visibilidad en marketplace (solo productores) ── */}
            {userType === 'producer' && readinessReport && (
              <div className="px-4 py-3 border-b border-border-subtle bg-surface">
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
                      // muestra igualmente — dejar la lista vacía aquí ocultaba
                      // el único motivo real y solo quedaba el titular genérico,
                      // que un productor con productos activos podía confundir
                      // con "no tienes productos".
                      const reasons =
                        fieldBlockers.length > 0
                          ? fieldBlockers.slice(0, 2)
                          : statusBlocker
                            ? [statusBlocker]
                            : [];
                      return reasons.map((blocker) => (
                        <p key={blocker} className="text-[11px] text-text-muted pl-5">
                          · {mapBlockerToText(blocker, readinessReport.payment?.status)}
                        </p>
                      ));
                    })()}
                  </div>
                )}
                {/* Documentos próximos a vencer */}
                {(() => {
                  const now = Date.now();
                  const in30 = now + 30 * 24 * 60 * 60 * 1000;
                  const docs = readinessReport.documentChecks;
                  // Warnings shown only if we have expiry data in the readiness
                  // (documentChecks only contains status strings, not dates — show warning when EXPIRING_SOON is possible)
                  const expiring = Object.entries(docs).filter(([, status]) => status === 'VERIFIED');
                  return expiring.length > 0 && !readinessReport.canSubmitProducts ? null : null;
                })()}
                {readinessReport.blockers.some((b) => b.startsWith('DOCUMENT_EXPIRED') || b.startsWith('DOCUMENT_MISSING') || b.startsWith('DOCUMENT_REJECTED') || b.startsWith('DOCUMENT_PENDING')) && (
                  <Link
                    href="/dashboard/profile/certifications"
                    onClick={closeMenu}
                    className="mt-2 flex items-center gap-1.5 text-[11px] text-hoja-tinta hover:underline"
                  >
                    <AlertTriangle className="w-3 h-3" />
                    Revisar documentos requeridos →
                  </Link>
                )}
              </div>
            )}

            <div className="py-2">
              <Link href="/dashboard/account" onClick={closeMenu} role="menuitem">
                <div className="flex items-center gap-3 px-4 py-3 hover:bg-origen-crema/50 transition-colors group">
                  <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center group-hover:bg-origen-pradera/10">
                    <User className="w-5 h-5 text-text-subtle group-hover:text-origen-pradera" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-origen-bosque">Mi cuenta</p>
                    <p className="text-xs text-muted-foreground">
                      <span className="lg:hidden">Seguridad, cuenta de cobro y perfil comercial</span>
                      <span className="hidden lg:inline">Seguridad y cuenta de cobro</span>
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-border group-hover:text-origen-pradera" />
                </div>
              </Link>
            </div>

            {/* ── Finanzas (solo productores): solo en móvil/tablet; en escritorio (lg+) ya está en el menú lateral ── */}
            {userType === 'producer' && FINANCE_SECTION && !isSalesAreaLocked(readinessReport) && (
              <div className="py-2 border-t border-border-subtle lg:hidden" role="group" aria-label={FINANCE_SECTION.label} data-testid="user-menu-finance">
                <p className="px-5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  {FINANCE_SECTION.label}
                </p>
                {FINANCE_SECTION.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link key={item.id} href={item.href as string} onClick={closeMenu} role="menuitem">
                      <div className="flex items-center gap-3 px-4 py-2.5 hover:bg-origen-crema/50 transition-colors group">
                        <div className="w-8 h-8 rounded-lg bg-surface flex items-center justify-center group-hover:bg-origen-pradera/10">
                          <Icon className="w-4 h-4 text-text-subtle group-hover:text-origen-pradera" />
                        </div>
                        <p className="flex-1 text-sm font-medium text-origen-bosque">{item.label}</p>
                        <ChevronRight className="w-4 h-4 text-border group-hover:text-origen-pradera" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}

            <div className="py-2 border-t border-border-subtle">
              <Link href="/dashboard/configuracion" onClick={closeMenu} role="menuitem">
                <div className="flex items-center gap-3 px-4 py-3 hover:bg-origen-crema/50 transition-colors group">
                  <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center group-hover:bg-origen-pradera/10">
                    <Settings2 className="w-5 h-5 text-text-subtle group-hover:text-origen-pradera" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-origen-bosque">Configuraciones</p>
                    <p className="text-xs text-muted-foreground">Notificaciones y métodos de envío</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-border group-hover:text-origen-pradera" />
                </div>
              </Link>
            </div>

            <div className="px-5 py-3 bg-surface border-y border-border-subtle">
              <Link href="/ayuda" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-origen-pradera" onClick={closeMenu} role="menuitem">
                <HelpCircle className="w-4 h-4" />
                <span>Centro de ayuda</span>
              </Link>
            </div>

            <div className="py-2">
              <button onClick={() => { setIsOpen(false); void logout(); }} className="w-full px-4 py-3 hover:bg-red-50 transition-colors group" type="button" role="menuitem">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center group-hover:bg-red-100 transition-colors">
                    <LogOut className="w-5 h-5 text-red-500" />
                  </div>
                  <div className="flex-1 text-left">
                    <p className="text-sm font-medium text-red-600">Cerrar sesion</p>
                    <p className="text-xs text-muted-foreground">Salir de tu cuenta</p>
                  </div>
                </div>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
