/**
 * @file sidebar.ts
 * @description Fuente unica de navegacion del dashboard
 */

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
  Store,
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
  '/dashboard/account/publicidad': 'Publicidad',
  '/dashboard/account/publicidad/reservar': 'Reservar publicidad',
  '/dashboard/ofertas-flash': 'Ofertas flash',
  '/dashboard/ofertas-por-cantidad': 'Ofertas por cantidad',
  '/dashboard/perfil': 'Perfil',
  '/dashboard': 'Inicio',
  '/dashboard/orders': 'Pedidos',
  '/dashboard/facturas': 'Facturación',
  '/dashboard/products': 'Productos',
  '/dashboard/products/create': 'Nuevo producto',
  '/dashboard/disputas': 'Disputas',
  '/dashboard/reviews': 'Reseñas',
  '/dashboard/profile': 'Perfil comercial',
  '/dashboard/profile/personal': 'Información personal',
  '/dashboard/profile/business': 'Mi negocio',
  '/dashboard/profile/certifications': 'Certificaciones',
  '/dashboard/profile/verification': 'Documentación y verificación',
  '/dashboard/profile/settings': 'Ajustes de perfil',
  '/dashboard/account': 'Cuenta',
  '/dashboard/account/security': 'Seguridad',
  '/dashboard/account/cobro': 'Cuenta de cobro',
<<<<<<< HEAD
  '/dashboard/finanzas': 'Resumen financiero',
  '/dashboard/finanzas/facturacion': 'Facturación',
  '/dashboard/finanzas/facturas-origen': 'Facturación',
=======
  '/dashboard/finanzas': 'Cobros y pagos',
  '/dashboard/finanzas/facturas-origen': 'Facturas de Origen',
  '/dashboard/finanzas/creditos': 'Créditos y Rewards',
>>>>>>> b8483e954937465ed7f6f227d2004c62bee7a1d4
  '/dashboard/notifications': 'Notificaciones',
  '/dashboard/configuracion': 'Configuraciones',
  '/dashboard/configuracion/notificaciones': 'Notificaciones',
  '/dashboard/configuracion/envios': 'Envíos',
  '/dashboard/configuracion/pagos': 'Cuenta de cobro',
  '/dashboard/configuracion/perfil': 'Ajustes de perfil',
  '/dashboard/business': 'Mi negocio',
};

const SEGMENT_LABELS: Record<string, string> = {
  publicidad: 'Publicidad',
  reservar: 'Reservar',
  'ofertas-flash': 'Ofertas flash',
  'ofertas-por-cantidad': 'Ofertas por cantidad',
  dashboard: 'Inicio',
  orders: 'Pedidos',
  facturas: 'Facturación',
  products: 'Productos',
  create: 'Nuevo producto',
  disputas: 'Disputas',
  reviews: 'Reseñas',
  profile: 'Perfil comercial',
  personal: 'Información personal',
  business: 'Mi negocio',
  certifications: 'Certificaciones',
  verification: 'Documentación',
  account: 'Cuenta',
  settings: 'Ajustes de perfil',
  notifications: 'Notificaciones',
  security: 'Seguridad',
  configuracion: 'Configuraciones',
  notificaciones: 'Notificaciones',
  envios: 'Envíos',
  pagos: 'Cuenta de cobro',
  finanzas: 'Finanzas',
<<<<<<< HEAD
  'facturas-origen': 'Facturación',
  facturacion: 'Facturación',
=======
  'facturas-origen': 'Facturas de Origen',
  creditos: 'Créditos y Rewards',
>>>>>>> b8483e954937465ed7f6f227d2004c62bee7a1d4
  cobro: 'Cuenta de cobro',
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
  {
    id: 'perfil-productor',
    label: 'Perfil del productor',
    icon: Store,
    href: '/dashboard/profile',
    matchPaths: [
      '/dashboard/profile',
      '/dashboard/profile/personal*',
      '/dashboard/profile/business*',
      '/dashboard/profile/certifications*',
      '/dashboard/profile/verification*',
      '/dashboard/business*',
    ],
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
    href: '/dashboard/disputas',
    matchPaths: ['/dashboard/disputas*'],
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
        href: '/dashboard/ofertas-flash',
        icon: Zap,
        matchPaths: ['/dashboard/ofertas-flash*'],
      },
      {
        id: 'ofertas-cantidad',
        label: 'Ofertas por cantidad',
        href: '/dashboard/ofertas-por-cantidad',
        icon: Layers,
        matchPaths: ['/dashboard/ofertas-por-cantidad*'],
      },
    ],
  },
  {
    id: 'publicidad',
    label: 'Publicidad',
    icon: Megaphone,
    submenu: [
      {
        id: 'publicidad-campanas',
        label: 'Campañas y rendimiento',
        href: '/dashboard/account/publicidad',
        icon: BarChart3,
        // Solo la página principal: «Reservar» tiene su propia entrada.
        matchPaths: ['/dashboard/account/publicidad'],
      },
      {
        id: 'publicidad-reservar',
        label: 'Reservar publicidad',
        href: '/dashboard/account/publicidad/reservar',
        icon: CalendarPlus,
        matchPaths: ['/dashboard/account/publicidad/reservar*'],
      },
    ],
  },
];

// Finanzas: el dinero del negocio (qué cobro, qué me facturan, qué facturo). Fuera de «Cuenta», que queda para quién eres y
// cómo accedes (seguridad, cuenta de cobro de Stripe, perfil comercial). Petición del humano, 2026-12-02.
const FINANCE_ITEMS: MenuItem[] = [
  {
    id: 'cobros-y-pagos',
    label: 'Resumen financiero',
    icon: Wallet,
    href: '/dashboard/finanzas',
    matchPaths: ['/dashboard/finanzas'],
  },
  {
<<<<<<< HEAD
    // Único acceso a las facturas: «Mis ventas» y «Comisiones y servicios» son pestañas dentro (petición del humano, 2026-12-04).
    id: 'facturacion',
    label: 'Facturación',
=======
    id: 'facturas-venta',
    label: 'Facturas de venta',
    icon: FileText,
    href: '/dashboard/facturas',
    matchPaths: ['/dashboard/facturas*'],
  },
  {
    id: 'creditos-rewards',
    label: 'Créditos y Rewards',
    icon: Coins,
    href: '/dashboard/finanzas/creditos',
    matchPaths: ['/dashboard/finanzas/creditos*'],
  },
  {
    id: 'facturas-origen',
    label: 'Facturas de Origen',
>>>>>>> b8483e954937465ed7f6f227d2004c62bee7a1d4
    icon: Receipt,
    href: '/dashboard/finanzas/facturacion',
    matchPaths: ['/dashboard/finanzas/facturacion*', '/dashboard/facturas*', '/dashboard/finanzas/facturas-origen*'],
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
//     href: '/dashboard/configuracion/envios',
//     matchPaths: ['/dashboard/configuracion/envios*'],
//   },
//   {
//     id: 'cobros',
//     label: 'Cobros',
//     icon: CreditCard,
//     href: '/dashboard/configuracion/pagos',
//     matchPaths: ['/dashboard/configuracion/pagos*'],
//   },
// ];

// Orden por actividad del productor: Inicio, Mi tienda, Ventas, Marketing y Finanzas. Créditos de IA y Rewards no tienen
// página propia (se gestionan en el asistente al crear productos), por lo que no hay sección de navegación para ellos.
export const DASHBOARD_NAV_SECTIONS: NavigationSection[] = [
  { id: 'general', label: 'Inicio', items: GENERAL_ITEMS },
  { id: 'tienda', label: 'Mi tienda', items: STORE_ITEMS },
  { id: 'ventas', label: 'Ventas', items: SALES_ITEMS },
  { id: 'rendimiento', label: 'Marketing', items: ANALYTICS_ITEMS },
  { id: 'finanzas', label: 'Finanzas', items: FINANCE_ITEMS },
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
    href: '/dashboard/perfil',
    matchPaths: [
      '/dashboard/perfil*',
      '/dashboard/account*',
      '/dashboard/configuracion*',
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
  '/dashboard/account/cobro': { href: '/dashboard/account', label: 'Cuenta' },
  '/dashboard/notifications': { href: '/dashboard/account', label: 'Cuenta' },
  '/dashboard/profile': { href: '/dashboard/account', label: 'Cuenta' },
};

const CRUMB_HREF_OVERRIDE: Record<string, string> = {};

export function getDashboardBreadcrumbs(pathname: string): DashboardBreadcrumbItem[] {
  const segments = pathname.split('/').filter(Boolean);
  const breadcrumbs: DashboardBreadcrumbItem[] = [{ href: '/dashboard', label: 'Inicio' }];
  const isPaymentsPath = pathname.startsWith('/dashboard/configuracion/pagos') || pathname.startsWith('/dashboard/account/cobro');

  let accumulated = '';
  for (let index = 1; index < segments.length; index += 1) {
    const segment = segments[index];
    accumulated += `/${segment}`;
    const rawHref = `/dashboard${accumulated}`;
    const href = CRUMB_HREF_OVERRIDE[rawHref] ?? rawHref;

    let label = SEGMENT_LABELS[segment] || segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, ' ');

    if (isPaymentsPath && rawHref === '/dashboard/configuracion') {
      label = 'Mi cuenta';
    }

    if (/^\d+$/.test(segment) || /^[a-f0-9-]{8,}$/i.test(segment)) {
      if (segments[index - 1] === 'orders') label = 'Detalle del pedido';
      if (segments[index - 1] === 'products') label = 'Detalle del producto';
    }

    if (index === 1 && CRUMB_LOGICAL_PARENT[rawHref]) {
      breadcrumbs.push(CRUMB_LOGICAL_PARENT[rawHref]);
    }

    breadcrumbs.push({
      href: isPaymentsPath && rawHref === '/dashboard/configuracion' ? '/dashboard/account' : href,
      label,
    });
  }

  // Publicidad vive en Marketing (menú lateral), no bajo «Cuenta»: sin el escalón «Cuenta» en la ruta de migas.
  if (pathname.startsWith('/dashboard/account/publicidad')) {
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
