/**
 * Cliente HTTP centralizado para el API Gateway
 *
 * Todos los módulos de API (products, orders, reviews, etc.) deben usar
 * este cliente en lugar de llamar a fetch directamente.
 *
 * Características:
 * - URL base tomada de NEXT_PUBLIC_API_GATEWAY_URL
 * - Envía cookies HttpOnly automáticamente (accessToken / refreshToken)
 *   que el gateway establece en el login
 * - Soporta uso en cliente (browser) y servidor (Server Components / Route Handlers)
 * - Manejo de errores uniforme: lanza GatewayError con status y mensaje
 *
 * Uso básico:
 * ```ts
 * import { gatewayClient } from '@/lib/api/client';
 *
 * // GET público
 * const products = await gatewayClient.get('/products');
 *
 * // POST autenticado (cookie se envía automáticamente en el browser)
 * const created = await gatewayClient.post('/products', body);
 *
 * // Desde un Server Component o Route Handler, pasar las cookies del request:
 * const products = await gatewayClient.get('/products', { cookies: req.headers.get('cookie') });
 * ```
 */

import {
  activateMaintenance,
  detectMaintenanceResponse,
  getMaintenanceMessage,
  getMaintenanceState,
  isMaintenanceResponse,
  redirectToMaintenance,
} from '@/lib/maintenance';

// Browser: usa siempre el origen actual del navegador para que dominios custom
// como producers.origen.delivery sigan haciendo peticiones same-origin y
// aprovechen el rewrite /api/v1/* de Next.js sin CORS.
// Servidor (SSR/Server Components): llama directamente al gateway, sin restricciones CORS.
const BASE_URL =
  typeof window !== 'undefined'
    ? window.location.origin
    : (process.env.NEXT_PUBLIC_API_GATEWAY_URL ?? 'http://localhost:3000');
const API_VERSION = 'v1';

// Declaración global para debounce de sesión expirada
declare global {
  interface Window {
    lastSessionExpiredTime?: number;
  }
}

let _refreshPromise: Promise<boolean> | null = null;

/**
 * Despacha el evento 'session:expired' con debounce de 1 segundo
 * para evitar múltiples disparos en cascada cuando varias peticiones
 * simultáneas reciben 401.
 *
 * Se llama solo cuando un 401 persiste TRAS intentar renovar el access
 * token (ver `tryRefreshToken`, usado tanto aquí como en `media.ts` para
 * las subidas de archivo) — no en cuanto llega el primer 401. El comentario
 * anterior ("esta app NO renueva tokens automáticamente") ya no reflejaba
 * el código: el refresco reactivo ante 401 existe desde hace tiempo en
 * `request()` más abajo; lo que faltaba era que `media.ts` lo reutilizara
 * en vez de desloguear directamente (hallazgo del humano, 2026-10-15: el
 * onboarding expulsaba a login al subir una foto/documento tras varios
 * minutos redactando, con el access token (15 min) ya caducado pero el
 * refresh token (30 días) todavía válido).
 */
export function dispatchSessionExpired() {
  if (typeof window === 'undefined') return;

  if (!window.lastSessionExpiredTime) {
    window.lastSessionExpiredTime = 0;
  }
  const now = Date.now();
  const SESSION_EXPIRED_DEBOUNCE = 1000; // ms

  if (now - (window.lastSessionExpiredTime as number) > SESSION_EXPIRED_DEBOUNCE) {
    window.lastSessionExpiredTime = now;
    window.dispatchEvent(new CustomEvent('session:expired'));
  }
}

/**
 * Intenta renovar el access token llamando a `POST /auth/refresh` (el
 * refresh token, válido 30 días, viaja en una cookie HttpOnly separada).
 * Exportada para que otros clientes HTTP que no pasan por `request()` más
 * abajo — como las subidas de archivo en `media.ts` — puedan intentar
 * renovar antes de desloguear en vez de duplicar (e inevitablemente
 * desincronizar) su propia lógica de 401.
 */
export async function tryRefreshToken(): Promise<boolean> {
  if (_refreshPromise) return _refreshPromise;
  _refreshPromise = (async () => {
    try {
      const res = await fetch(
        window.location.origin + "/api/v1/auth/refresh",
        { method: "POST", credentials: "include" },
      );
      if (!res.ok) await detectMaintenanceResponse(res);
      return res.ok;
    } catch {
      return false;
    } finally {
      setTimeout(() => { _refreshPromise = null; }, 0);
    }
  })();
  return _refreshPromise;
}

// ─── TIPOS ────────────────────────────────────────────────────────────────────

export interface RequestOptions {
  /**
   * Timeout de la petición en ms (por defecto 20 s). Solo para llamadas
   * legítimamente lentas, p. ej. la lectura de etiqueta con IA.
   */
  timeoutMs?: number;

  /**
   * Headers extra a incluir en la petición.
   * 'Content-Type' y 'Accept' ya están establecidos por defecto.
   */
  headers?: Record<string, string>;

  /**
   * Cookies a reenviar manualmente.
   * Necesario en Server Components / Route Handlers donde las cookies
   * del browser no se envían automáticamente.
   *
   * @example
   * // En un Route Handler:
   * const cookieHeader = request.headers.get('cookie') ?? '';
   * await gatewayClient.get('/products', { cookies: cookieHeader });
   */
  cookies?: string;

  /**
   * Query params como objeto — se serializan automáticamente.
   * @example { page: 1, limit: 20, search: 'queso' }
   */
  params?: Record<string, string | number | boolean | undefined | null>;

  /**
   * Opciones nativas de fetch (cache, next, signal, etc.)
   * Útil para controlar el caché de Next.js en Server Components.
   * @example { next: { revalidate: 60 } }
   */
  fetchOptions?: RequestInit;
}

/**
 * Error lanzado por el cliente cuando el gateway responde con un status de error.
 * Incluye el status HTTP y el mensaje del servicio.
 */
export class GatewayError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly data?: unknown,
  ) {
    super(message);
    this.name = 'GatewayError';
  }
}

// ─── CLIENTE ──────────────────────────────────────────────────────────────────

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  options: RequestOptions = {},
): Promise<T> {
  // Construir URL con query params
  const url = new URL(`/api/${API_VERSION}${path}`, BASE_URL);
  if (options.params) {
    for (const [key, value] of Object.entries(options.params)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  // Construir headers
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    ...options.headers,
  };

  // Reenvío manual de cookies (Server Components / Route Handlers)
  if (options.cookies) {
    headers['Cookie'] = options.cookies;
  }

  // Crear un AbortController para timeout explícito (~20 segundos)
  const controller = new AbortController();
  const REQUEST_TIMEOUT_MS = options.timeoutMs ?? 20000; // 20 segundos por defecto
  const timeoutHandle = setTimeout(() => {
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      // Enviar cookies HttpOnly del browser automáticamente en el cliente
      credentials: 'include',
      signal: controller.signal,
      ...options.fetchOptions,
    });
  } catch (err) {
    clearTimeout(timeoutHandle);
    // Si fue un abort por timeout, lanzar error con mensaje descriptivo
    if (err instanceof Error && err.name === 'AbortError') {
      throw new GatewayError(
        0,
        'Tiempo de espera agotado. El servidor puede estar reiniciándose, inténtalo de nuevo en unos segundos.',
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutHandle);
  }

  // Intentar parsear la respuesta como JSON
  let data: unknown;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    // Modo mantenimiento: NUNCA es una sesión caducada → navega a /maintenance,
    // sin refresco de token, sin dispatchSessionExpired y sin reintentos.
    if (isMaintenanceResponse(response.status, data)) {
      if (typeof window !== 'undefined') {
        activateMaintenance(getMaintenanceMessage(data));
        redirectToMaintenance();
      }
      throw new GatewayError(503, getMaintenanceMessage(data), data);
    }

    const raw = (data as { message?: string | string[] })?.message;
    const message = Array.isArray(raw)
      ? raw.join(', ')
      : (raw ?? `Error ${response.status} en ${method} ${path}`);

    // Token refresh interceptor: intenta renovar si recibe 401.
    if (response.status === 401 && typeof window !== "undefined") {
      const isAuthPage = window.location.pathname.startsWith("/auth/");
      if (!isAuthPage) {
        const refreshed = await tryRefreshToken();
        if (refreshed) {
          const retryResponse = await fetch(url.toString(), {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined,
            credentials: "include",
            ...options.fetchOptions,
          });
          let retryData: unknown;
          const retryContentType = retryResponse.headers.get("content-type") ?? "";
          if (retryContentType.includes("application/json")) {
            retryData = await retryResponse.json();
          }
          if (retryResponse.ok) {
            return retryData as T;
          }
          if (isMaintenanceResponse(retryResponse.status, retryData)) {
            activateMaintenance(getMaintenanceMessage(retryData));
            redirectToMaintenance();
            throw new GatewayError(503, getMaintenanceMessage(retryData), retryData);
          }
          // La sesión se renovó bien: si el reintento falla por otro motivo (400 de validación, 403, 500…) ese es
          // el error real. Antes se cerraba la sesión y se devolvía el 401 original, tapando el fallo verdadero.
          if (retryResponse.status !== 401) {
            const retryRaw = (retryData as { message?: string | string[] })?.message;
            const retryMessage = Array.isArray(retryRaw)
              ? retryRaw.join(', ')
              : (retryRaw ?? `Error ${retryResponse.status} en ${method} ${path}`);
            throw new GatewayError(retryResponse.status, retryMessage, retryData);
          }
        }
        // Si el refresh (o el reintento) chocó con el mantenimiento, no es sesión caducada
        if (!getMaintenanceState().active) dispatchSessionExpired();
      }
    }

    throw new GatewayError(response.status, message, data);
  }

  return data as T;
}

// ─── API PÚBLICA ──────────────────────────────────────────────────────────────

export const gatewayClient = {
  /**
   * GET /api{path}
   * @example gatewayClient.get<Product[]>('/products', { params: { page: 1 } })
   */
  get<T>(path: string, options?: RequestOptions): Promise<T> {
    return request<T>('GET', path, undefined, options);
  },

  /**
   * POST /api{path}
   * @example gatewayClient.post('/auth/login', { email, password })
   */
  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return request<T>('POST', path, body, options);
  },

  /**
   * PUT /api{path}
   * @example gatewayClient.put(`/products/${id}`, updatedData)
   */
  put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return request<T>('PUT', path, body, options);
  },

  /**
   * PATCH /api{path}
   * @example gatewayClient.patch(`/products/${id}/stock`, { stock: 10 })
   */
  patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return request<T>('PATCH', path, body, options);
  },

  /**
   * DELETE /api{path}
   * @example gatewayClient.delete(`/products/${id}`)
   */
  delete<T>(path: string, options?: RequestOptions): Promise<T> {
    return request<T>('DELETE', path, undefined, options);
  },
};
