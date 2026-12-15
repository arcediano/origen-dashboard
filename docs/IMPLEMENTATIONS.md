# Registro de Implementaciones - origen-dashboard

## Compra de créditos: condiciones antes del pago

El modal compartido «Añadir créditos» muestra los packs y las condiciones completas en dos columnas en pantallas amplias. En pantallas estrechas ocupa toda la pantalla y «Ver condiciones» abre una vista de lectura sin el formulario de compra. «Volver a los packs» mantiene la selección. Si el alto disponible es insuficiente (por ejemplo, con zoom de accesibilidad), el diálogo permite desplazarse para no recortar el contenido. El flujo de pago no cambia.

## [IMPL-007] KPI card de visitas con período real desde product_view_events

**Fecha**: 2026-05-29  
**Sprint**: N/A  
**Historia de Usuario**: Analytics de visitas — dashboard de productor  
**Proyecto(s) afectado(s)**: `origen-dashboard`  
**Agentes involucrados**: @desarrollador-codigo, @documentador-tecnico

### Resumen

Se reemplazó el contador acumulado `product.views` en la KPI card del expandable de productos por un valor calculado desde `product_view_events` filtrado por los últimos 7 días. La tasa de conversión se recalcula sobre ese mismo valor. Se añadió la función `fetchProductViewCount` al cliente de API.

### Problema previo

- La KPI card "Vistas" mostraba `product.views`: un contador total histórico sin granularidad temporal, inútil para analizar rendimiento reciente.
- `conversionRate` = `sales / product.views` era engañoso: comparaba ventas recientes contra acumulado histórico.

### Cambios realizados

| Archivo | Tipo | Descripción |
|---------|------|-------------|
| `src/lib/api/products.ts` | Modificado | Nueva función `fetchProductViewCount(productId, period)` → `GET /products/:id/views/count?period=`. |
| `src/app/dashboard/products/components/ProductExpandableDetails.tsx` | Modificado | Estado `viewCount` cargado async desde API. KPI card muestra `—` mientras carga y el count real de 7d tras respuesta. `conversionRate` calculado sobre `viewCount`. Label del card actualizado a "Vistas (7 días)". |

### Comportamiento tras el cambio

| Métrica | Antes | Después |
|---|---|---|
| KPI "Vistas" | `product.views` total histórico | Visitantes únicos últimos 7 días |
| Tasa de conversión | `sales / views` (histórico) | `sales / viewCount7d` |
| Carga inicial | Sincrónica (dato del listing) | Asíncrona (fetch propio con `useEffect`) |

### Validaciones realizadas

1. `get_errors` en `ProductExpandableDetails.tsx` → 0 errores TypeScript.
2. `get_errors` en `src/lib/api/products.ts` → 0 errores TypeScript.

### Referencias

- Documentación funcional: `../../documentacion-funcional/control-visitas-perfil-productos/README.md`

---

## [IMPL-006] Follow-up pedidos dashboard: cobertura API de descarga de factura

**Fecha**: 2026-05-28  
**Sprint**: N/A  
**Historia de Usuario**: Pedido/facturacion seller dashboard  
**Proyecto(s) afectado(s)**: origen-dashboard  
**Agentes involucrados**: @desarrollador-codigo, @analista-pruebas

### Resumen

Se extendió la cobertura de tests de la API de pedidos para incluir el endpoint de descarga de factura seller y escenarios de error/permisos.

### Cambios realizados

| Archivo | Tipo | Descripcion |
|---------|------|-------------|
| tests/mocks/handlers/orders.handlers.ts | Modificado | Nuevo handler MSW `GET /orders/seller/:id/invoice` y fixture backend con `invoice` opcional. |
| tests/unit/api/orders.api.test.ts | Modificado | Nueva suite `fetchSellerOrderInvoice` con casos 200, 403, 404 y factura sin PDF. |

### Validaciones realizadas

1. Diagnósticos TypeScript sin errores en tests modificados.
2. Diagnósticos sin errores a nivel de proyecto (`origen-dashboard`).

### Referencias

- Cliente API: src/lib/api/orders.ts

## [IMPL-005] Dashboard pedidos: contrato seller estable + visualizacion/descarga de factura

**Fecha**: 2026-05-28  
**Sprint**: N/A  
**Historia de Usuario**: Pedido/facturacion seller dashboard  
**Proyecto(s) afectado(s)**: origen-dashboard  
**Agentes involucrados**: @desarrollador-codigo

### Resumen

Se actualizo la capa API y UI de pedidos para tolerar estado backend `confirmed`, mapear `invoice` opcional y habilitar descarga de factura desde el detalle por URL prefirmada. Tambien se agregaron indicadores de factura en lista desktop/movil.

### Cambios realizados

| Archivo | Tipo | Descripcion |
|---------|------|-------------|
| src/types/order.ts | Modificado | Nuevo tipo `OrderInvoice` y propiedad opcional `invoice` en `Order`. |
| src/lib/api/orders.ts | Modificado | Mapeo de `invoice`, normalizacion de estado `confirmed` y nuevo cliente `fetchSellerOrderInvoice`. |
| src/app/dashboard/orders/[id]/page.tsx | Modificado | Bloque de factura en tarjeta de pago + accion de descarga con manejo de errores. |
| src/app/dashboard/orders/components/OrdersTable.tsx | Modificado | Columna de estado de factura (`Sin factura`, `Borrador`, `Lista`). |
| src/app/dashboard/orders/components/OrderCard.tsx | Modificado | Indicador compacto de factura en tarjeta movil cuando hay PDF. |

### Validaciones realizadas

1. Revision de contrato UI para no romper render si `invoice` es ausente.
2. Integracion de descarga segura solo cuando `hasPdf=true`.
3. Validacion de compilacion TypeScript pendiente de ejecucion de `tsc --noEmit` en esta sesion.

### Referencias

- ADR: ../origen-master-microservices/docs/adr/ADR-013-order-invoices-and-seller-orders-stability.md
- Actividad multiagente: ../../_workspace/docs/actividades/2026-05-28_00-00_implementacion-invoice-por-pedido-dashboard-estabilidad_desarrollador-codigo-analista-pruebas-auditor-seguridad-documentador-tecnico.md

## [IMPL-004] Certificaciones del perfil comercial con estados, descarga y reemplazo con aviso de visibilidad

**Fecha**: 2026-05-28  
**Sprint**: N/A  
**Historia de Usuario**: Perfil comercial / certificaciones  
**Proyecto(s) afectado(s)**: origen-dashboard, origen-master-microservices  
**Agentes involucrados**: @desarrollador-codigo

### Resumen

Se reforzo la pantalla `/dashboard/profile/certifications` para que muestre con mayor claridad el estado de cada certificado y documento legal, permitiendo abrirlos, descargarlos y reemplazarlos con un aviso explicito cuando el archivo actual ya estaba verificado. El cambio de visibilidad publica del productor no se implemento de nuevo en backend porque ya existe en `origen-master-microservices`: al reemplazar un documento verificado, el flujo de onboarding lo lleva a `PENDING_VERIFICATION` y deja `profilePubliclyReady` en `false`.

### Cambios realizados

| Archivo | Tipo | Descripcion |
|---------|------|-------------|
| src/app/dashboard/profile/certifications/page.tsx | Modificado | Se agrego un resumen documental con conteos de validados, en revision, caducados y rechazados, y se aclaro el impacto del reemplazo sobre la visibilidad del productor. |
| src/app/dashboard/profile/certifications/certification-utils.ts | Nuevo | Helper compartido para estados documentales, deteccion de reemplazo y ventana de caducidad. |
| tests/unit/certification-utils.test.ts | Nuevo | Cobertura unitaria del helper compartido para estados y referencias de documento. |

### Validaciones realizadas

1. `get_errors` sin errores en el archivo modificado.
2. `get_errors` sin errores a nivel de `origen-dashboard`.
3. No se ejecutaron suites `vitest` o `playwright` en esta sesion.

### Referencias

- Flujo backend ya existente: `origen-master-microservices/src/modules/producers/producers/producers.service.ts`

## [IMPL-003] Hotfix P1 en alta de producto por categorias/subcategorias no cargadas

**Fecha**: 2026-05-27  
**Sprint**: N/A  
**Historia de Usuario**: N/A  
**Proyecto(s) afectado(s)**: origen-dashboard  
**Agentes involucrados**: @desarrollador-codigo, @analista-pruebas, @documentador-tecnico

### Resumen

Se aplico hotfix en cliente para recuperar resiliencia en la carga de categorias/subcategorias durante el alta de producto, incorporando parsing tolerante de payload, fallback operativo y senalizacion visible de error en UI.

### Cambios realizados

| Archivo | Tipo | Descripcion |
|---------|------|-------------|
| src/lib/api/categories.ts | Modificado | `unwrap` de respuesta (`[]` o `{ data: [] }`), fallback `/categories/tree` -> `/categories` y reconstruccion de arbol desde lista plana. |
| src/app/dashboard/products/components/steps/StepBasic.tsx | Modificado | Estado `categoriesError` y aviso visible cuando falla la carga o no hay categorias. |
| docs/runbooks/2026-05-27-origen-dashboard-categorias-producto-postmortem.md | Nuevo | Postmortem P1 con timeline, causa raiz, impacto, fix y acciones preventivas. |

### Validaciones realizadas

1. `get_errors` reportado sin errores en los archivos modificados.
2. Revision de happy-path por agente de pruebas.
3. En esta sesion no se ejecutaron suites `vitest` ni `playwright`.

### Referencias

- Runbook: ./runbooks/2026-05-27-origen-dashboard-categorias-producto-postmortem.md

## [IMPL-002] Limpieza de scripts de package.json para build/deploy

**Fecha**: 2026-05-27  
**Sprint**: N/A  
**Historia de Usuario**: N/A  
**Proyecto(s) afectado(s)**: origen-dashboard  
**Agentes involucrados**: @desarrollador-codigo, @documentador-tecnico

### Resumen

Se simplifico `package.json` para conservar un set minimo de scripts orientados a build y deploy del dashboard.

### Cambios realizados

| Archivo | Tipo | Descripcion |
|---------|------|-------------|
| package.json | Modificado | Scripts reducidos a `dev`, `build`, `start`, `lint`, `type-check`. |

### Validaciones realizadas

1. Verificacion documental del alcance de limpieza de scripts reportado para el proyecto.
2. En esta sesion no se ejecutaron comandos de tests ni build.

### Referencias

- Solicitud de actualizacion documental: 2026-05-27 (limpieza de scripts orientada a build/deploy).

## [IMPL-001] Postmortem P1 por error 500 en registro via /auth/register

**Fecha**: 2026-05-22  
**Sprint**: N/A  
**Historia de Usuario**: N/A  
**Proyecto(s) afectado(s)**: origen-dashboard, origen-gateway, origen-master-microservices  
**Agentes involucrados**: @documentador-tecnico

### Resumen

Se documento el incidente P1 donde origen-dashboard recibia 500 al consumir `POST /auth/register` a traves de gateway. Se registro causa raiz en auth-service por `JWT_EMAIL_VERIFY_SECRET` faltante/invalido y hotfix temporal aplicado en backend para no interrumpir `register()`.

### Cambios realizados

| Archivo | Tipo | Descripcion |
|---------|------|-------------|
| docs/runbooks/2026-05-22-origen-dashboard-auth-register-500-postmortem.md | Nuevo | Postmortem completo con timeline, causa raiz, impacto, fix aplicado y acciones preventivas. |
| docs/CONTEXTO-PROYECTO.md | Nuevo | Contexto actualizado del incidente, estado y proximos pasos. |

### Tests

| Archivo de test | Suite | Estado |
|----------------|-------|--------|
| N/A | N/A | No aplica (actualizacion documental) |

### Decisiones tomadas

- Registrar hotfix como mitigacion temporal y explicitar riesgo residual de alta sin verify-email.
- Definir retiro del hotfix condicionado a correccion y validacion de entorno para `JWT_EMAIL_VERIFY_SECRET`.

### Referencias

- Actividad: ../../_workspace/docs/actividades/2026-05-22_12-10_postmortem-p1-auth-register_documentador-tecnico.md
- Runbook: ./runbooks/2026-05-22-origen-dashboard-auth-register-500-postmortem.md

---

## [IMPL-008] Rediseño UX de detalle de pedido alineado con patrón canónico de producto

**Fecha**: 2025-07-22
**Sprint**: N/A
**Historia de Usuario**: Rediseño dashboard — coherencia visual entre pantallas de detalle
**Proyecto(s) afectado(s)**: `origen-dashboard`
**Agentes involucrados**: @diseñador-ux, @documentador-tecnico

### Cambios realizados

| Archivo | Tipo | Descripción |
|---------|------|-------------|
| `src/app/dashboard/orders/[id]/page.tsx` | Modificado | Rediseño completo: hero card unificado (siempre visible, gradiente producto), layout columnas sin `lg:order-*`, sub-componentes `InfoRow` y `SectionAccordion`, eliminación de `OrderStatusCard`, secciones migradas a acordeón, card de gestión inline, botón "Descargar factura" en PageHeader actions |

### Tests

| Archivo de test | Suite | Estado |
|----------------|-------|--------|
| N/A | Validación TypeScript | ✅ Sin errores (`get_errors` limpio) |

### Decisiones tomadas

- `OrderStatusCard` eliminado e integrado directamente en hero card + card de gestión inline para evitar duplicidad visual.
- Tokens `text-amber-700` y `text-red-700` en `statusConfig` no sustituidos: requieren definir `text-origen-mandarina` y `text-feedback-danger` en `origen-UXLibrary` antes de poder referenciarlos.
- Sub-componentes `InfoRow` y `SectionAccordion` reproducidos idénticos a `products/[id]` por no estar extraídos aún en la UX Library.

### Referencias

- Actividad: ../../_workspace/docs/actividades/2025-07-22_10-30_redesign-order-detail_disenador-ux.md
- Referencia canónica: `src/app/dashboard/products/[id]/page.tsx`

---

## Estrategia de Carga (Loading Strategy)

Ultima actualizacion: 2026-06-17
Referencia de implementacion: profile/, profile/personal/, profile/business/, profile/certifications/

### Regla general

| Situacion | Componente | Hook auxiliar |
|---|---|---|
| Carga INICIAL de pantalla (primera navegacion) | PageLoader de @arcediano/ux-library | useDelayedLoading |
| Refetch dentro de pantalla ya cargada | Skeleton inline o isLoading prop en componente de lista | No necesario |
| Pantalla sin datos remotos | Nada, render directo | No necesario |

Regla de oro: PageLoader bloquea la pantalla completa. Solo se usa cuando el usuario NO
tiene nada que ver todavia. En cualquier otro caso, la pantalla ya esta renderizada y el
indicador de progreso debe ser inline (skeleton o spinner dentro del componente afectado).

### Hook useDelayedLoading

Archivo: origen-dashboard/src/hooks/useDelayedLoading.ts
Firma: useDelayedLoading(isLoading: boolean, delay?: number): boolean
Delay por defecto: 200 ms.

El hook retrasa la activacion del indicador de carga. Si los datos llegan antes del umbral,
el indicador nunca se muestra y el usuario no percibe parpadeo. Siempre usar este hook al
envolver PageLoader.

### Patron: pantalla con lista y filtros

```typescript
const [items, setItems] = useState([]);
const [isLoading, setIsLoading] = useState(true);        // carga inicial
const [isTableLoading, setIsTableLoading] = useState(false); // refetch
const isFirstLoad = useRef(true);
const showPageLoader = useDelayedLoading(isFirstLoad.current && isLoading);

const loadData = async (isInitialLoad = false) => {
  if (isInitialLoad) { setIsLoading(true); }
  else { setIsTableLoading(true); }  // no bloquea la pantalla
  // ...fetch...
  setIsLoading(false); setIsTableLoading(false);
  isFirstLoad.current = false;
};

useEffect(() => {
  if (isFirstLoad.current) { isFirstLoad.current = false; loadData(true); return; }
  loadData(false);
}, [filters, page]);

if (showPageLoader) return <PageLoader message="Cargando..." />;
if (error) return <PageError ... />;
// El skeleton/spinner de isTableLoading va DENTRO del componente tabla
return <Table isLoading={isTableLoading} items={items} />;
```

### Patron: pantalla de detalle sin refetch

```typescript
const [data, setData] = useState(null);
const [isLoading, setIsLoading] = useState(true);
const isFirstLoad = useRef(true);
const showPageLoader = useDelayedLoading(isFirstLoad.current && isLoading);

const loadData = async () => {
  setIsLoading(true);
  // ...fetch...
  setIsLoading(false);
  isFirstLoad.current = false;
};

useEffect(() => { loadData(); }, [id]);
if (showPageLoader) return <PageLoader message="Cargando..." />;
```

### Anti-patrones prohibidos

```typescript
// MAL: PageLoader en cada recarga (sin isFirstLoad)
if (isLoading) return <PageLoader />;

// MAL: PageLoader sin useDelayedLoading (parpadeo en cargas rapidas)
if (isFirstLoad.current && isLoading) return <PageLoader />;

// MAL: Spinner global overlay para refetch de tabla
if (isTableLoading) return <div className="fixed inset-0"><Spinner /></div>;
```

### Regla sin excepciones

PageLoader es el unico mecanismo de carga inicial de pantalla en todo el dashboard.
La seccion profile/ (personal, business, certifications) fue migrada en 2026-06-17 al mismo
patron: if (isLoading) return <PageLoader message="..." /> como early return.

El skeleton que existia en BusinessPageSkeleton fue eliminado. No se crean nuevos skeletons
de pantalla completa — si una pantalla necesita un indicador de carga inicial, usa PageLoader.
