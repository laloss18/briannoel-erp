---
title: TRD — Technical Requirements Document
status: Active (Production Ready)
backend: Supabase (PostgreSQL + Auth + Storage) + Modular Providers (lib/data/supabase/* & offline/*)
database: PostgreSQL + Supabase (30 tablas en migraciones 0001–0012)
frontend: Next.js 16.4.6 + React 19.3.1 + PWA (Serwist)
---

# TRD — Technical Requirements Document

> El **esquema de base de datos, índices y políticas de seguridad** NO se duplican aquí: la fuente de verdad es [`Backend_Schema.md`](Backend_Schema.md). Las decisiones transversales están en [`docs/decisions/DECISIONES.md`](../decisions/DECISIONES.md).

## 1. Arquitectura General

### 1.1 Visión General
La arquitectura sigue un patrón **client-server** con enfoque **offline-first**. La aplicación es una PWA que funciona sin conexión durante **horas** (cortes eléctricos/de red son normales) y sincroniza automáticamente al recuperar conectividad.

### 1.2 Componentes Principales

| Componente | Tecnología | Descripción |
|------------|------------|-------------|
| **Frontend** | **Next.js 16.4.6** + React 19.3.1 + TypeScript `^6.0.3` | Web progresiva responsive mobile-first con Serwist (`@serwist/next`) |
| **Provider Producción (Supabase)** | `SupabaseOfflineProvider` (`lib/data/supabase/*`) | Persistencia en Supabase + caché SWR `MemoryCache` + IndexedDB; `@/data/mocks` excluido vía Webpack (`lib/data/empty-provider.ts`) |
| **Provider Local / Tests** | `IndexedDbDataProvider` sobre `MockDataProvider` | Persistencia local en `lib/data/` para demos, Vitest y Playwright E2E |
| **Base de Datos** | PostgreSQL (vía Supabase) | Relacional (**30 tablas** en `supabase/migrations/0001`–`0012`) + RLS endurecida + Realtime. Esquema en `Backend_Schema.md` |
| **Storage** | Supabase Storage | Fotos (clientes y comprobantes) cifradas en reposo |
| **Auth** | Supabase Auth | JWT con refresh tokens |
| **Sincronización** | IndexedDB (`idb`) + Serwist Service Worker | Almacenamiento local offline-first con auto-sync LWW |

### 1.3 Flujo de Datos
```
Dispositivo Móvil (PWA)
         │
         ├───► IndexedDB ('briannoel-erp-v1': synced, pending, blobs)
         │       │
         │       └───► Sincronización LWW al recuperar conectividad
         │
         ├───► API REST (Node.js/Express, /v1)  ──► PostgreSQL (Supabase)
         │                                              │
         │                                              └──► Realtime (KPIs)
         │
         └───► Supabase Storage (subida de fotos vía URL firmada)
```

---

## 2. Stack Tecnológico

### 2.1 Frontend (Next.js 16.4.6 + React 19.3.1)
- **Framework:** Next.js 16.4.6 (`--webpack` en build) + React 19.3.1 + TypeScript `^6.0.3` (App Router)
- **PWA Support:** **Serwist** (`@serwist/next`) con Webpack worker en `app/sw.ts` y manifest PWA (ADR-40)
- **Offline Storage & Cache:** `idb` (IndexedDB wrapper, **28 colecciones**), `MemoryCache` SWR (`lib/data/cache.ts`, LRU max 150) + warmup por rol, y Serwist diferenciado (`app/sw.ts`)
- **State Management:** React Context API (`SessionProvider`, `ConnectivityProvider`, `SyncContext`) + hooks por vista en `lib/hooks/*`
- **PDF Generation:** Motor client-side (`lib/domain/portfolio-pdf.ts`) con `@media print`
- **UI Library:** Tailwind CSS `v4.3.5` + primitivos propios en `components/ui/` (`DESIGN.md`)
- **Geolocation:** Browser Geolocation API (`navigator.geolocation`) con fallback de ingreso manual
- **Validación:** Funciones puras en `lib/domain/*` (sin dependencia de React Hook Form en formularios Fintech)

### 2.2 Backend (Escogido)
- **Runtime:** Node.js 20.x (LTS)
- **Framework:** Express 4.18
- **Database Access:** `@supabase/supabase-js` con **`service_role`** (ADR-01). La autorización de negocio se aplica en **middleware Express**; RLS queda como red de seguridad (ver `Backend_Schema.md`).
- **Authentication:** valida el JWT de Supabase (JWT secret) como middleware; resuelve el rol de `profiles`.
- **Validation:** Zod
- **Rate Limiting:** express-rate-limit
- **CORS:** Configurado para dominio propio
- **Environment:** dotenv + configuración por entorno

### 2.3 Base de Datos (Supabase/PostgreSQL)
- **Acceso:** Supabase Client (service_role) o driver `postgres` (Postgres.js). Ver esquema en `Backend_Schema.md`.
- **Migrations:** Supabase Migration Tool
- **RLS:** políticas estrictas por rol (fuente de verdad: `Backend_Schema.md`)
- **Realtime:** suscripciones para KPIs
- **Jobs:** `pg_cron` (vencidos, conversión contado→crédito a los 3 días, recargo único a los **6 días vencido / +21d desde entrega**, inactivación de clientes, consolidación de KPIs/BPP)

---

## 3. Modelo de Datos

El esquema completo (**30 tablas** en `supabase/migrations/0001`–`0012`), relaciones, índices y políticas RLS vive en **`Backend_Schema.md`**. Resumen:

`profiles`, `estados`, `municipios`, `zonas`, `clientes`, `productos`, `pedidos`, `pedido_detalles`, `pedidos_historial`, `cobros`, `visitas_programadas`, `recompensas`, `kpis_diarios`, `stock_vehiculo`, `devoluciones`, `tasas_cambio`, `configuracion`, `cajas_cuentas`, `flujo_caja_movimientos`, `categorias_flujo`, `proveedores`, `cuentas_por_pagar`, `pagos_proveedores`, `nominas_periodos`, `nominas_detalles`, `nominas_adelantos`, `premios`, `premios_stock_movimientos`, `canjes_premios`, `arqueos_almacen`.

Puntos clave de diseño:
- **USD referencial**: `pedidos.monto_total_usd`, `cobros.monto_usd` (ADR-03).
- **Desglose del pedido**: `tipo_venta`, `tipo_venta_original`, `convertido_a_credito_at`, `precio_unitario_usd`, `subtotal_usd`, `descuento_usd`, `iva_pct`, `iva_usd`, `recargo_mora_usd` (ADR-03/17/18/19/30).
- **5 Estados Operativos de Pedidos (ADR-38):** `captado`, `evaluado`, `entregado`, `cerrado`, `cancelado` (la deuda corre en `deuda_estado`).
- **Cierre Manual con Umbral Residual (ADR-38):** tolerancia configurable de hasta **$1.00 USD** por defecto para condonar centavos (`saldo_condonado_usd`), con override autorizado (`asumir_perdida`).
- **Billetera de Cliente / Saldo a Favor (ADR-39):** `clientes.saldo_a_favor_usd` acumula excedentes de pago para amortizar pedidos futuros.
- **Recargo único**: 16% al cumplir **6 días vencido** (+21 días desde la entrega, ADR-34), sobre el total sin recargo; no sobre el saldo (ADR-18).
- **Contado → crédito**: ventana de 3 días; impago total convierte a crédito con vencimiento entrega + 15 (ADR-30).
- **Dinero server-authority**: `subtotal_usd`, `iva_usd`, `monto_total_usd`, `monto_pagado_usd`, `deuda_estado` se calculan en servidor.
- **Cobros append-only** salvo edición y borrado lógico `owner`/`admin` auditada (ADR-24, ADR-27).
- **`version`** en tablas sincronizables; **soft-delete** con `deleted_at`.
- **Auditoría** de estados en `pedidos_historial`.
- **Atribución**: `pedidos.promotor_id` (captador), `pedidos.supervisor_id` (asignado/entregó) y `cobros.registrado_por` (operador) vs `cobros.cobrador_id`/`supervisor_id` (quién cobró). Ver ADR-32.
- **Geografía jerárquica**: `estados` → `municipios` → `zonas` (ADR-20).

---

## 4. Flujos y Endpoints API

> Prefijo de versión `/v1`. Respuestas paginadas (`?page`, `?limit`) y contrato de errores uniforme (ver §4.17).

### 4.1 Auth Endpoints
- `POST /v1/auth/signin` - Iniciar sesión (JWT)
- `POST /v1/auth/signout` - Cerrar sesión
- `POST /v1/auth/refresh` - Refrescar token
- `GET /v1/auth/me` - Perfil actual
- `PUT /v1/auth/me` - Editar perfil propio (nombre, teléfono, correo; **no** el rol — ADR-21)
- _(No hay `signup` público: los usuarios los crea un admin — C12a)_

### 4.2 Pedidos Endpoints
- `GET /v1/pedidos` - Listar pedidos (filtrado por rol, paginado)
- `GET /v1/pedidos/:id` - Ver detalle
- `POST /v1/pedidos` - Crear pedido (promotor/staff); owner/admin envían `promotor_id` (captador) elegido, el resto se atribuye a sí mismo (ADR-32)
- `PUT /v1/pedidos/:id` - Actualizar campos editables (ej. `descuento_usd`, `iva_pct`, `precio_unitario_usd`; `recargo_mora_usd` **no** se edita a mano; servidor recalcula `subtotal_usd`/`iva_usd`/`monto_total_usd`)
- `PUT /v1/pedidos/:id/evaluar` - Supervisor aprueba/rechaza
- `PUT /v1/pedidos/:id/entregar` - Registra entrega; owner/admin envían `supervisor_id` (quien entregó), el supervisor se atribuye a sí mismo (ADR-32)
- `PUT /v1/pedidos/:id/cancelar` - Cancela (supervisor/admin)
- `PUT /v1/pedidos/:id/cerrar-manual` - Cierre manual con saldo residual (solo `owner`/`admin`, ADR-38)
- `DELETE /v1/pedidos/:id` - Soft-delete (admin/owner)

### 4.3 Clientes Endpoints
- `GET /v1/clientes` - Listar clientes por rol (paginado)
- `POST /v1/clientes` - Crear cliente (con fotos opcionales)
- `PUT /v1/clientes/:id` - Actualizar cliente (admin/supervisor/owner)
- `DELETE /v1/clientes/:id` - Soft-delete (admin/owner)

### 4.4 Zonas y Catálogo de Productos
- `GET /v1/zonas` - Listar zonas
- `POST /v1/zonas` - Crear zona (supervisor/admin/owner)
- `GET /v1/productos` - Listar catálogo de productos (SKU, precios de venta base crédito/contado)
- `POST /v1/productos` - Crear producto (admin/owner)
- `PUT /v1/productos/:id` - Actualizar precios y detalles (admin/owner)

### 4.5 Cobros Endpoints (append-only salvo edición/borrado owner/admin)
- `POST /v1/cobros` - Registrar cobro (múltiples métodos; anti-duplicados; cálculo de vuelto y saldo a favor); owner/admin envían `cobrador_id`/`supervisor_id` (quién cobró), `registrado_por` se deriva del JWT (ADR-32)
- `GET /v1/cobros` - Listar cobros de la cartera del usuario (paginado)
- `GET /v1/cobros/historial/:cliente_id` - Historial de pagos del cliente
- `GET /v1/cobros/resumen/:periodo` - Resumen de cobros por período
- `POST /v1/cobros/conciliacion-lote` - Conciliación y verificación masiva por lote (ADR-37)
- `PATCH /v1/cobros/:id` - Editar cobro (solo `owner`/`admin`; requiere `editado_por`, invalida verificación; el editor puede re-marcarla, ADR-27). No cambia la atribución de quién cobró (ADR-32).
- `POST /v1/cobros/:id/verificar` - Marcar/desmarcar verificación (solo `owner`/`admin`)
- `DELETE /v1/cobros/:id` - Borrar cobro (solo `owner`/`admin`; **soft-delete** `deleted_at` + recálculo de deuda, ADR-27)

### 4.6 Visitas Programadas
- `GET /v1/visitas` - Listar visitas
- `POST /v1/visitas` - Crear visita (acciones combinables)
- `PUT /v1/visitas/:id` - Actualizar estado
- `DELETE /v1/visitas/:id` - Soft-delete

### 4.7 Recompensas
- `GET /v1/recompensas/historial/:usuario_id` - Historial
- `POST /v1/recompensas` - Otorgar recompensa (admin/owner)

### 4.8 KPIs (Realtime)
- `GET /v1/kpis/actuales` - KPIs en tiempo real (suscripción Realtime)
- `GET /v1/kpis/periodo` - KPIs por período
- `GET /v1/kpis/bpp?desde&hasta&corte&modo&dimension` - Índice de recaudación por cohorte y por persona (BPP); `modo=base|total` y `dimension=cobrador|supervisor`; incluye pedidos, facturado, cobrado, ticket promedio, tasa de cobro a tiempo, recuperación posterior, % verificado y recaudado real en Bs/USD (ADR-31)

### 4.9 Sync (offline-first)
- `POST /v1/sync` - Envía lote de registros `pending`; resuelve conflictos con **LWW + 409** (ADR-02)
- `GET /v1/sync/estado` - Última sincronización por entidad
- `POST /v1/uploads/presign` - URL firmada para subir foto (ADR-15)

### 4.10 Stock de Vehículo
- `GET /v1/stock/:supervisor_id` - Stock actual
- `POST /v1/stock/movimientos` - Registra carga/entrega/devolución/ajuste
- `GET /v1/stock/movimientos` - Historial

### 4.11 Devoluciones
- `POST /v1/devoluciones` - Registra devolución (ajusta stock y/o deuda)
- `GET /v1/devoluciones/historial/:pedido_id` - Devoluciones por pedido

### 4.12 Tasas de Cambio
- `GET /v1/tasas/actual` - Tasa referencial vigente
- `GET /v1/tasas/historial` - Histórico
- `POST /v1/tasas` - Registra/actualiza tasa (admin/owner)

### 4.13 Configuración y Usuarios
- `GET /v1/configuracion` - Parámetros del sistema
- `PUT /v1/configuracion/:clave` - Actualiza parámetro (owner/admin)
- `POST /v1/usuarios` - Creación de usuarios por admin (no self-signup)

### 4.14 Nóminas y Compensaciones (ADR-43)
- `GET /v1/nominas/periodos` - Listar ciclos de nómina (`semanal`, `quincenal`)
- `POST /v1/nominas/periodos` - Apertura de nuevo ciclo
- `POST /v1/nominas/periodos/:id/calcular` - Computa comisiones automáticas de ventas y cobranzas
- `PUT /v1/nominas/periodos/:id/aprobar` - Aprobación por dirección
- `PUT /v1/nominas/periodos/:id/pagar` - Dispersión: genera movimientos de egreso en el Flujo de Caja
- `GET /v1/nominas/adelantos` - Listar adelantos de sueldo
- `POST /v1/nominas/adelantos` - Solicitar adelanto
- `PUT /v1/nominas/adelantos/:id/aprobar` - Aprobar y descontar en próxima nómina
- `GET /v1/nominas/recibo/:colaborador_id` - Consulta y descarga de recibo digital personal

### 4.15 Flujo de Efectivo, Tesorería y Cuentas por Pagar (ADR-42)
- `GET /v1/cajas` - Consulta de saldos por caja (`Caja USD`, `Caja Bs`, `Bancos Bs`, `Cuentas USD`)
- `POST /v1/cajas` - Creación de nueva cuenta/caja (admin/owner)
- `PUT /v1/cajas/:id` - Edición auditada de cuenta/caja (admin/owner)
- `GET /v1/flujo-caja/categorias` - Listado de categorías operativas (`categorias_flujo`)
- `POST /v1/flujo-caja/categorias` - Crear categoría (admin/owner)
- `PUT /v1/flujo-caja/categorias/:id` - Actualizar/activar categoría (admin/owner)
- `GET /v1/flujo-caja/movimientos` - Listado filtrable de movimientos de tesorería
- `POST /v1/flujo-caja/movimientos` - Registro de egreso o traspaso (supervisores registran con foto)
- `PUT /v1/flujo-caja/movimientos/:id/aprobar` - Aprobación de gasto de ruta por administración
- `GET /v1/flujo-caja/arqueo-diario` - Balance y consolidación de jornada
- `GET /v1/proveedores` - Listar proveedores (`proveedores`)
- `POST /v1/proveedores` - Registrar proveedor (admin/owner)
- `GET /v1/cuentas-por-pagar` - Listar facturas y obligaciones (`cuentas_por_pagar`)
- `POST /v1/cuentas-por-pagar` - Registrar obligación con proveedor (admin/owner)
- `POST /v1/cuentas-por-pagar/:id/abonar` - Registrar abono a proveedor (`pagos_proveedores`)

### 4.16 Hoja de Ruta / PDF de Cartera de Cobro (ADR-41)
- **Generación:** 100% Client-side en el dispositivo a partir del store IndexedDB.
- **Acceso:** Botón de 1-tap en `/cobros` con selector de Cobrador, Zona y filtro de Solo Vencidos.
- **Salida:** Vista previa en pantalla, vista limpia en pestaña independiente y optimización para impresión/PDF (`@media print`) en papel A4/Carta.

### 4.17 Contrato de respuestas
- **Éxito:** `{ "data": ..., "meta": { "page", "limit", "total" } }`
- **Error:** `{ "error": { "code", "message", "details?" } }`
- **Conflictos de sync:** `409` con `{ "error": { "code": "VERSION_CONFLICT" }, "data": <registro ganador> }`
- Códigos HTTP: `400` validación, `401` no autenticado, `403` sin permiso, `404`, `409` conflicto, `422` regla de negocio.

---

## 5. Estrategia de Sincronización Offline-First

### 5.1 Almacenamiento Local (IndexedDB)
```javascript
const db = await idb.openDB('briannoel-erp-v1', 1, {
  upgrade(db) {
    db.createObjectStore('pending');   // cola de cambios por sincronizar
    db.createObjectStore('synced');    // datos locales vigentes (28 colecciones MutationEntity)
    db.createObjectStore('blobs');     // fotos pendientes de subir (binarios)
  }
});
```

*(Nota técnica: `SyncEngine` en `lib/sync/sync-engine.ts` actualmente simula la confirmación local sin conectar todavía con un endpoint remoto `POST /v1/sync`; ver brechas pendientes en [`2026-11-28_DRIFT_REPORT.md`](../decisions/2026-11-28_DRIFT_REPORT.md)).*

### 5.2 Flujo de Sincronización
1. **Usuario opera offline:** los cambios se guardan en IndexedDB (`pending`), con `version` local incrementada.
2. **Detectar conectividad:** `navigator.onLine` + verificación real contra el backend.
3. **Refrescar sesión** de forma silenciosa (ADR-05) antes del flush.
4. **Auto-sync:** enviar registros `pending` en lote por `POST /v1/sync`.
5. **Conflictos:** LWW — gana mayor `version`; el perdedor recibe `409` con el registro ganador y adopta ese estado.
6. **Fotos:** subir por separado a Storage vía URL firmada (ADR-15).
7. **Éxito:** mover a `synced`; **fallos:** mantener en `pending` para reintentar con backoff.

### 5.3 "Último Cambio Guardado" (LWW)
- Cada registro sincronizable tiene `version` (entero) y `updated_at`.
- **`version` es primario**; `updated_at` solo desempata. Se confía en `version` porque con cortes largos el reloj del dispositivo puede estar desajustado (ADR-02).
- El servidor incrementa `version` en cada aceptación. `cobros` es append-only salvo edición/borrado lógico `owner`/`admin` (conflicto imposible salvo ese caso, ADR-24, ADR-27).
- UI muestra "sincronizado" o "pendiente de sincronizar".

### 5.4 Identidad, borrados y concurrencia
- **IDs en cliente (UUID v4)** al crear offline.
- **Soft-delete** (`deleted_at`): se propaga en la sincronización.
- **Concurrencia optimista** con `version`: conflicto → `409` + registro ganador (no se pierde trabajo silenciosamente).
- **Server-authority en dinero**: `monto_total_usd`, `monto_pagado_usd` y `deuda_estado` se recalculan en servidor.

### 5.5 Sesión y cifrado
- **Sesión (ADR-05):** operar offline no requiere token válido; al reconectar se refresca en silencio. Re-login solo si se agota el refresh token.
- **Cifrado (ADR-16):** cifrado en reposo de Supabase + RLS estricto en Storage + URLs firmadas de corta vida. **No hay cifrado en el cliente** (impedía que el supervisor vieran las fotos del promotor).

### 5.6 Sincronización de fotos (ADR-15)
- Los blobs se guardan en IndexedDB (`blobs`) cifrados por el SO del dispositivo.
- Al reconectar: pedir URL firmada → subir a Storage → guardar la **ruta del archivo** en el registro → sincronizar el registro.
- Reintentos independientes del sync de datos; política de cuota y limpieza tras confirmación.

---

## 6. Seguridad y Permisos

### 6.1 Row Level Security (PostgreSQL/Supabase)
El conjunto completo de políticas está en `Backend_Schema.md`. Notas de implementación:
- Backend con `service_role` (bypassa RLS); RLS como red de seguridad para Realtime/Storage/acceso directo (ADR-01).
- El rol de negocio se resuelve con `public.app_current_role()` (evita colisión con la palabra reservada `CURRENT_ROLE`).
- RLS habilitado en todas las tablas.
- La cartera del cobrador se filtra con `public.is_my_client()`.

### 6.2 JWT Claims
- El **rol se resuelve desde `profiles`** (no se confía en claims custom, que Supabase no inyecta por defecto).
- `exp`: expiración del access token (15 min) + refresh token de larga vida.
- La noción de zona se modela en BD (`zonas`), no como claim.

### 6.3 Cifrado
- Cifrado en reposo de Supabase para datos y almacenamiento.
- HTTPS obligatorio para todas las comunicaciones.
- URLs firmadas de corta vida para acceso a fotos.

---

## 7. Consideraciones de Despliegue

### 7.1 Entorno de Desarrollo
- Node.js 20.x
- PostgreSQL via Supabase
- Next.js 16.4.6 (frontend)
- Supabase Dashboard para gestión de BD

### 7.2 Entorno de Producción
- **Frontend:** Vercel, Netlify o Cloudflare Pages (configuración PWA/Serwist)
- **Backend:** Node.js/Express en Render, Railway o Fly.io (Supabase provee DB, Auth, Storage y Realtime)
- **Domain:** Custom domain con SSL
- **Monitoring:** Supabase Analytics + Sentry

### 7.3 CI/CD Pipeline
```yaml
name: CI/CD
on: [push, pull_request]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
      - run: npm run build
      - name: Deploy frontend (Vercel)
        if: github.ref == 'refs/heads/main'
        run: npx vercel deploy --prod --token=${{ secrets.VERCEL_TOKEN }}
```

---

## 8. Testing Strategy

### 8.1 Unitario
- **Backend:** Jest + Supertest
- **Frontend:** Vitest + React Testing Library
- **E2E:** Playwright (flujos completos + simulación offline)

### 8.2 Integración
- Flujos completos (pedido → evaluación → entrega → cobro)
- Escenarios offline/online

### 8.3 Offline
- Simular sin conexión; verificar guardado local y sincronización al reconectar (incl. conflicto `409`).

### 8.4 Seguridad
- Pruebas de permisos por rol (RLS + middleware).
- Validación de inputs (XSS, inyección SQL).
- Validación de JWT.

---

## 9. Migración de Datos desde Fuentes Actuales

### 9.1 Datos a Migrar
- Clientes (nombre, teléfono, ubicación, fotos)
- Historial de pagos, pedidos y ubicaciones

### 9.2 Scripts de Migración
- Scripts SQL para datos históricos; mapeo desde Excel/AppSheet.
- **Siembra de derivados:** calcular `monto_pagado_usd`, `deuda_estado` y `monto_usd` de pagos legados; normalizar monedas de cobros históricos con la tasa correspondiente.
- Validación de integridad post-migración.

---

## 10. Referencias y Recursos

1. Supabase Documentation: https://supabase.com/docs
2. Serwist: https://serwist.pages.dev/
3. IndexedDB API: https://developer.mozilla.org/es/docs/Web/API/IndexedDB_API
4. PostgreSQL RLS: https://supabase.com/docs/guides/security/row-level-security
5. Express Best Practices: https://expressjs.com/en/guide/basic-routing.html

---
*Documento para la fase de implementación técnica. Versión: 2.1. Última actualización: Diciembre 2026.*
