/**
 * @file sidebar.ts
 * @description Fuente unica de navegacion del dashboard
 */

import { ADS_ENABLED } from '@/lib/ads-enabled';
import {
  BarChart3,
  CalendarPlus,
  Coins,
  CreditCard,
  LayoutDashboard,
  Receipt,
  Wallet,
  Layers,
  Megaphone,
  Package,
  ShoppingBag,
  Scale,
  Star,
  Tag,
  Truck,
  User,
  Zap,
} from 'lucide-react';

export interface SubmenuItem {
  id: string;
  label: string;
  href: string;
  icon?: React.ElementType;
  badge?: number;
  matchPaths?: string[];
}

export interface MenuItem {
  id: string;
  label: string;
  icon: React.ElementType;
  href?: string;
  badge?: number;
  submenu?: (SubmenuItem | NestedMenuItem)[];
  matchPaths?: string[];
}

export interface NestedMenuItem extends SubmenuItem {
  submenu: SubmenuItem[];
}

export interface NavigationSection {
  id: string;
  label: string;
  items: MenuItem[];
}

export interface RootTabItem {
  id: string;
  label: string;
  icon: React.ElementType;
  href: string;
  badge?: number;
  matchPaths: string[];
  isCentral?: boolean;
}

export interface DashboardBreadcrumbItem {
  href: string;
  label: string;
}

const PAGE_TITLES: Record<string, string> = {
  '/dashboard/account/advertising': 'Publicidad',
  '/dashboard/account/advertising/book': 'Reservar publicidad',
  '/dashboard/flash-deals': 'Ofertas flash',
  '/dashboard/quantity-offers': 'Ofertas por cantidad',
  '/dashboard/profile-menu': 'Perfil',
  '/dashboard': 'Inicio',
  '/dashboard/orders': 'Pedidos',
  '/dashboard/products': 'Productos',
  '/dashboard/products/create': 'Nuevo producto',
  '/dashboard/disputes': 'Disputas',
  '/dashboard/reviews': 'Reseñas',
  '/dashboard/profile': 'Perfil del productor',
  '/dashboard/profile/personal': 'Información personal',
  '/dashboard/profile/business': 'Mi negocio',
  '/dashboard/profile/certifications': 'Certificaciones',
  '/dashboard/profile/verification': 'Documentación y verificación',
  '/dashboard/profile/settings': 'Ajustes de perfil',
  '/dashboard/account': 'Cuenta',
  '/dashboard/account/security': 'Seguridad',
  '/dashboard/settings/payout-account': 'Cuenta de cobro',
  '/dashboard/finances': 'Resumen financiero',
  '/dashboard/finances/billing': 'Facturación',
  '/dashboard/finances/credits': 'Créditos y premios',
  '/dashboard/notifications': 'Notificaciones',
  '/dashboard/settings': 'Configuraciones',
  '/dashboard/settings/notifications': 'Notificaciones',
  '/dashboard/settings/shipping': 'Envíos',
  '/dashboard/business': 'Mi negocio',
};

const SEGMENT_LABELS: Record<string, string> = {
  advertising: 'Publicidad',
  book: 'Reservar',
  'flash-deals': 'Ofertas flash',
  'quantity-offers': 'Ofertas por cantidad',
  'profile-menu': 'Perfil',
  dashboard: 'Inicio',
  orders: 'Pedidos',
  products: 'Productos',
  create: 'Nuevo producto',
  disputes: 'Disputas',
  reviews: 'Reseñas',
  profile: 'Perfil del productor',
  personal: 'Información personal',
  business: 'Mi negocio',
  certifications: 'Certificaciones',
  verification: 'Documentación',
  account: 'Cuenta',
  settings: 'Ajustes de perfil',
  notifications: 'Notificaciones',
  security: 'Seguridad',
  shipping: 'Envíos',
  finances: 'Finanzas',
  billing: 'Facturación',
  credits: 'Créditos y premios',
  'payout-account': 'Cuenta de cobro',
};

const GENERAL_ITEMS: MenuItem[] = [
  {
    id: 'inicio',
    label: 'Inicio',
    icon: LayoutDashboard,
    href: '/dashboard',
    matchPaths: ['/dashboard'],
  },
];

const STORE_ITEMS: MenuItem[] = [
  {
    id: 'productos',
    label: 'Productos',
    icon: Package,
    href: '/dashboard/products',
    matchPaths: ['/dashboard/products*'],
  },
];

const SALES_ITEMS: MenuItem[] = [
  {
    id: 'pedidos',
    label: 'Pedidos',
    icon: ShoppingBag,
    href: '/dashboard/orders',
    matchPaths: ['/dashboard/orders*'],
  },
  {
    id: 'disputas',
    label: 'Disputas',
    icon: Scale,
    href: '/dashboard/disputes',
    matchPaths: ['/dashboard/disputes*'],
  },
  {
    id: 'resenas',
    label: 'Reseñas',
    icon: Star,
    href: '/dashboard/reviews',
    matchPaths: ['/dashboard/reviews*'],
  },
];

const ANALYTICS_ITEMS: MenuItem[] = [
  {
    id: 'descuentos',
    label: 'Descuentos',
    icon: Tag,
    submenu: [
      {
        id: 'oferta-flash',
        label: 'Oferta flash',
        href: '/dashboard/flash-deals',
        icon: Zap,
        matchPaths: ['/dashboard/flash-deals*'],
      },
      {
        id: 'ofertas-cantidad',
        label: 'Ofertas por cantidad',
        href: '/dashboard/quantity-offers',
        icon: Layers,
        matchPaths: ['/dashboard/quantity-offers*'],
      },
    ],
  },
  // Publicidad aparcada en la primera fase (ver `lib/ads-enabled`).
  ...(ADS_ENABLED
    ? [
        {
          id: 'publicidad',
          label: 'Publicidad',
          icon: Megaphone,
          submenu: [
            {
              id: 'publicidad-campanas',
              label: 'Campañas y rendimiento',
              href: '/dashboard/account/advertising',
              icon: BarChart3,
              // Solo la página principal: «Reservar» tiene su propia entrada.
              matchPaths: ['/dashboard/account/advertising'],
            },
            {
              id: 'publicidad-reservar',
              label: 'Reservar publicidad',
              href: '/dashboard/account/advertising/book',
              icon: CalendarPlus,
              matchPaths: ['/dashboard/account/advertising/book*'],
            },
          ],
        },
      ]
    : []),
];

// Finanzas: el dinero del negocio (qué cobro, qué me facturan, qué facturo). Fuera de «Cuenta», que queda para quién eres y
// cómo accedes (seguridad, perfil del productor). Petición del humano, 2026-12-02.
const FINANCE_ITEMS: MenuItem[] = [
  {
    id: 'cobros-y-pagos',
    label: 'Resumen financiero',
    icon: Wallet,
    href: '/dashboard/finances',
    matchPaths: ['/dashboard/finances'],
  },
  {
    // Único acceso a las facturas: «Mis ventas» y «Comisiones y servicios» son pestañas dentro (petición del humano, 2026-12-04).
    id: 'facturacion',
    label: 'Facturación',
    icon: Receipt,
    href: '/dashboard/finances/billing',
    matchPaths: ['/dashboard/finances/billing*'],
  },
];

// Créditos y premios: recursos de Origen (asistente de IA, premios por vender); no son dinero del negocio, por eso van
// fuera de Finanzas.
const CREDITS_ITEMS: MenuItem[] = [
  {
    id: 'creditos-rewards',
    label: 'Créditos y premios',
    icon: Coins,
    href: '/dashboard/finances/credits',
    matchPaths: ['/dashboard/finances/credits*'],
  },
];

// @deprecated Sección "Negocio" removida del sidebar (consolidada en header avatar menu "Mi cuenta").
// Mantener como referencia para futuras features si es necesario reintroducir navegación de negocio.
// const BUSINESS_ITEMS: MenuItem[] = [
//   {
//     id: 'perfil-comercial',
//     label: 'Perfil comercial',
//     icon: User,
//     href: '/dashboard/profile',
//     matchPaths: ['/dashboard/profile', '/dashboard/profile/personal*', '/dashboard/profile/business*', '/dashboard/profile/certifications*', '/dashboard/business*'],
//   },
//   {
//     id: 'envios',
//     label: 'Logistica',
//     icon: Truck,
//     href: '/dashboard/settings/shipping',
//     matchPaths: ['/dashboard/settings/shipping*'],
//   },
//   {
//     id: 'cobros',
//     label: 'Cobros',
//     icon: CreditCard,
//     href: '/dashboard/settings/payout-account',
//     matchPaths: ['/dashboard/settings/payout-account*'],
//   },
// ];

// Orden por actividad del productor: Inicio, Mi tienda, Ventas, Marketing, Finanzas y Créditos y recompensas.
export const DASHBOARD_NAV_SECTIONS: NavigationSection[] = [
  { id: 'general', label: 'Inicio', items: GENERAL_ITEMS },
  { id: 'tienda', label: 'Mi tienda', items: STORE_ITEMS },
  { id: 'ventas', label: 'Ventas', items: SALES_ITEMS },
  { id: 'rendimiento', label: 'Marketing', items: ANALYTICS_ITEMS },
  { id: 'finanzas', label: 'Finanzas', items: FINANCE_ITEMS },
  { id: 'creditos', label: 'Créditos y recompensas', items: CREDITS_ITEMS },
];

export const MENU_ITEMS: MenuItem[] = DASHBOARD_NAV_SECTIONS.flatMap((section) => section.items);

export const MOBILE_ROOT_TABS: RootTabItem[] = [
  {
    id: 'pedidos',
    label: 'Pedidos',
    icon: ShoppingBag,
    href: '/dashboard/orders',
    matchPaths: ['/dashboard/orders*'],
  },
  {
    id: 'productos',
    label: 'Productos',
    icon: Package,
    href: '/dashboard/products',
    matchPaths: ['/dashboard/products*'],
  },
  {
    id: 'inicio',
    label: '',
    icon: LayoutDashboard,
    href: '/dashboard',
    matchPaths: ['/dashboard'],
    isCentral: true,
  },
  {
    id: 'resenas',
    label: 'Reseñas',
    icon: Star,
    href: '/dashboard/reviews',
    matchPaths: ['/dashboard/reviews*'],
  },
  {
    id: 'perfil',
    label: 'Cuenta',
    icon: User,
    href: '/dashboard/profile-menu',
    matchPaths: [
      '/dashboard/profile-menu*',
      '/dashboard/account*',
      '/dashboard/settings*',
      '/dashboard/profile/settings*',
    ],
  },
];

function matchesPattern(pathname: string, pattern: string): boolean {
  if (pattern.endsWith('*')) {
    const base = pattern.slice(0, -1);
    return pathname === base || pathname.startsWith(`${base}/`);
  }
  return pathname === pattern;
}

export function matchesNavigationItem(pathname: string, item: { href?: string; matchPaths?: string[] }): boolean {
  const patterns = item.matchPaths && item.matchPaths.length > 0
    ? item.matchPaths
    : item.href
      ? [item.href]
      : [];

  return patterns.some((pattern) => matchesPattern(pathname, pattern));
}

export function getDashboardSectionLabel(pathname: string): string | null {
  for (const section of DASHBOARD_NAV_SECTIONS) {
    if (section.items.some((item) => matchesNavigationItem(pathname, item))) {
      return section.label;
    }
  }
  return null;
}

export function getDashboardPageTitle(pathname: string): string {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  if (pathname.startsWith('/dashboard/products/') && pathname.endsWith('/edit')) return 'Editar producto';
  if (pathname.startsWith('/dashboard/products/') && pathname !== '/dashboard/products/create') return 'Detalle del producto';
  if (pathname.startsWith('/dashboard/orders/') && pathname !== '/dashboard/orders') return 'Detalle del pedido';
  return 'Dashboard';
}

export function isRootMobileTab(pathname: string): boolean {
  return MOBILE_ROOT_TABS.some((tab) => matchesNavigationItem(pathname, { matchPaths: tab.matchPaths }) && pathname === tab.href);
}

const CRUMB_LOGICAL_PARENT: Record<string, DashboardBreadcrumbItem> = {
  '/dashboard/account/security': { href: '/dashboard/account', label: 'Cuenta' },
  '/dashboard/notifications': { href: '/dashboard/account', label: 'Cuenta' },
  '/dashboard/profile': { href: '/dashboard/account', label: 'Cuenta' },
};

const CRUMB_HREF_OVERRIDE: Record<string, string> = {};

export function getDashboardBreadcrumbs(pathname: string): DashboardBreadcrumbItem[] {
  const segments = pathname.split('/').filter(Boolean);
  const breadcrumbs: DashboardBreadcrumbItem[] = [{ href: '/dashboard', label: 'Inicio' }];

  let accumulated = '';
  for (let index = 1; index < segments.length; index += 1) {
    const segment = segments[index];
    accumulated += `/${segment}`;
    const rawHref = `/dashboard${accumulated}`;
    const href = CRUMB_HREF_OVERRIDE[rawHref] ?? rawHref;

    let label = SEGMENT_LABELS[segment] || segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, ' ');

    if (/^\d+$/.test(segment) || /^[a-f0-9-]{8,}$/i.test(segment)) {
      if (segments[index - 1] === 'orders') label = 'Detalle del pedido';
      if (segments[index - 1] === 'products') label = 'Detalle del producto';
    }

    if (index === 1 && CRUMB_LOGICAL_PARENT[rawHref]) {
      breadcrumbs.push(CRUMB_LOGICAL_PARENT[rawHref]);
    }

    breadcrumbs.push({
      href,
      label,
    });
  }

  // Publicidad vive en Marketing (menú lateral), no bajo «Cuenta»: sin el escalón «Cuenta» en la ruta de migas.
  if (pathname.startsWith('/dashboard/account/advertising')) {
    return breadcrumbs.filter((crumb) => crumb.href !== '/dashboard/account');
  }

  if (pathname.startsWith('/dashboard/products/') && pathname.endsWith('/edit')) {
    breadcrumbs[breadcrumbs.length - 1] = {
      href: pathname,
      label: 'Editar producto',
    };
  }

  return breadcrumbs;
}
