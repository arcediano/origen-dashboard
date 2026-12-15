import redirects from './portal-redirects.json';

const origin = 'https://portal.invalid';

export function resolvePortalLink(href: string): string | undefined {
  if (!href.startsWith('/') || href.startsWith('//') || /[\\\s]/.test(href.split(/[?#]/, 1)[0])) return undefined;
  const url = new URL(href, origin);
  if (url.origin !== origin) return undefined;
  const pathname = url.pathname.replace(/\/$/, '') || '/';
  const destination = Object.prototype.hasOwnProperty.call(redirects, pathname)
    ? redirects[pathname as keyof typeof redirects]
    : undefined;
  if (!destination) return href;
  const target = new URL(destination, origin);
  const defaults = new URLSearchParams(target.search);
  target.search = url.search;
  defaults.forEach((value, key) => target.searchParams.set(key, value));
  return `${target.pathname}${target.search}${url.hash}`;
}

export function postLoginPath(next: string | null, onboardingCompleted: boolean | null): string {
  const target = next ? resolvePortalLink(next) : undefined;
  const path = target ? new URL(target, origin).pathname : '';
  if (onboardingCompleted === false) return path === '/onboarding' && target ? target : '/onboarding';
  return target && (path === '/dashboard' || path.startsWith('/dashboard/')) ? target : '/dashboard';
}
