# Appflow — Mapa de Fases y Flujos de Navegación

> El cronograma refleja **`PRD.md §10`**, que es la fuente de verdad.

## 1. Fases del Proyecto

### Fase 1 — MVP (8 semanas)
| Semana | Hito | Entregable |
|--------|------|------------|
| 1-2 | Auth + Roles | Supabase Auth (JWT), tabla `profiles`, roles |
| 1-3 | PWA base + offline | Serwist, manifest, IndexedDB (`pending`/`synced`/`blobs`) |
| 2-4 | Captación de clientes | `clientes`, fotos opcionales, geolocalización con override manual, zonas |
| 3-5 | Gestión de pedidos | `pedidos` (venta, cantidad variable), evaluación (aprueba/rechaza), entrega |
| 4-6 | Stock de vehículo | `stock_vehiculo` (carga/entrega/devolución/ajuste/transferencia) |
| 5-7 | Cobros y cobro de deudas | `cobros` append-only (edición/borrado lógico dueño/admin auditada), múltiples métodos, USD normalizado, cierre |
| 6-8 | Sync automático + KPIs básicos | `POST /v1/sync` (LWW+409), triggers + Realtime |
| 8 | Testing + Deployment | E2E con simulación offline, CI/CD |

### Fase 2 — Mejoras (6 semanas)
| Semana | Hito | Entregable |
|--------|------|------------|
| 1-2 | Visitas programadas | `visitas_programadas` (cobro/cambio/devolución), recordatorios |
| 1-3 | Recompensas / Tabuladores | `recompensas` (puntos por desempeño) |
| 2-3 | Nóminas | `nominas` (generación y pago) |
| 3-4 | KPIs avanzados | Cartera vencida, eficiencia de ruta, devoluciones, **índice de recaudación por cohortes (BPP)** con modos base/total y dimensión cobrador/supervisor (ADR-31, ADR-32) |
| 5-6 | Notificaciones push | Web Push (cobro, entrega, alertas de deuda) |
| 5-6 | Exportación de rutas | Listado de paradas con pluscode/geolocalización para Optiroute |

### Fase 3 — Complejidad (4 semanas)
| Semana | Hito | Entregable |
|--------|------|------------|
| 1-2 | Facturación digital | PDF de facturas, envío por WhatsApp (share sheet) |
| 3-4 | Integración SENIAT (futuro) | API de facturación electrónica |

### Fase 4 — Salida y Exportación (Opcional)
| Semana | Hito | Entregable |
|--------|------|------------|
| 1-2 | Backup y exportación | Backup periódico del DB y API REST para migración externa |
| 3-4 | Dashboard ejecutivo | KPIs de alto nivel para dueño |

## 2. Flujos de Navegación (User Journeys)

### Journey 1: Captación de Cliente
1. Promotor abre la app → "Capturar cliente"
2. Registra nombre, teléfono, dirección y **fotos opcionales** (fachada, doc ID frontal, cliente)
3. Ubicación: GPS automático; si falla, ingreso/ajuste **manual** (`ubicacion_fuente`)
4. Sugiere **zona** y **cobrador**; el supervisor aprueba la asignación de ruta
5. Promotor guarda en `clientes` (offline si es necesario)

### Journey 2: Gestión de Pedido
1. El promotor registra el pedido con `promotor_id` = él mismo. Si lo crea owner/admin, elige “Captado por” (ADR-32)
2. Supervisor ve el nuevo pedido en su bandeja (badge in-app; push en Fase 2)
3. Revisa estado del cliente (activo/inactivo)
4. Evalúa: **aprueba** (`evaluado`) o **rechaza** (`rechazado`, `motivo_rechazo` opcional)
5. Confirma o reasigna `supervisor_id`
6. Registra entrega → estado `entregado` + movimiento de stock. Owner/admin eligen “Supervisor que entregó”; el supervisor se atribuye a sí mismo
7. Si entregado → registra cobro

### Journey 3: Cobro y Deuda
1. Cobrador trabaja su **cartera de deudas vencidas asignadas al pedido** (`pedidos.cobrador_asignado_id`)
2. Registra cobro con método (efectivo Bs/USD, Zelle, Binance, Pago Móvil, Transferencia). `registrado_por` guarda al operador; `cobrador_id`/`supervisor_id` a quién cobró realmente (ADR-32)
3. Si el pago es en USD → el usuario puede **aplicar manualmente** el descuento al pedido
4. Al completar el total → estado `pagado_total` (`deuda_estado = pagado`)
5. Si deuda vencida → cobrador programa visita

### Journey 4: Visita y Devolución
1. Supervisor identifica cliente con pedido vencido
2. Crea visita programada (`incluye_cobro`/`incluye_cambio`/`incluye_devolucion`)
3. En la visita el cobrador puede **cobrar, cambiar y/o devolver** en un mismo registro
4. La devolución actualiza stock y/o deuda; `estado = devuelto` solo si es total

### Journey 5: Stock de Vehículo
1. Supervisor registra carga del vehículo (`carga`)
2. Al entregar un pedido → movimiento `entrega` (reducción)
3. Al devolver mercadería → movimiento `devolucion` (reintegración)
4. Supervisor consulta stock actual en cualquier momento

### Journey 6: Recompensas y Tabuladores
1. Dueño configura tabuladores (condición + puntos por tipo)
2. Sistema calcula puntos según desempeño (unidades vendidas, asistencia derivada de pedidos, volumen cobrado)
3. Supervisor/admin consulta historial de recompensas de un usuario

## 3. Mapa de Fases (High-Level)

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  Fase 1     │───▶│  Fase 2     │───▶│  Fase 3     │───▶│  Fase 4     │
│  MVP        │    │  Mejoras    │    │  Complejidad│    │  Opcional   │
│  - Captación│    │  - Visitas  │    │  - Facturación│  │  - Backup    │
│  - Pedidos  │    │  - KPIs adv │    │  - SENIAT   │    │  - Dashboard │
│  - Cobros   │    │  - Push     │    │             │    │  - Export    │
│  - Sync     │    │  - Recomp.  │    │             │    │              │
│  - Stock    │    │  - Nóminas  │    │             │    │              │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
```

## 4. Personas

| Persona | Rol | Necesidades Principales |
|---------|-----|------------------------|
| **Promotor** | Vendedor de campo | Capturar clientes, registrar pedidos (no entrega mercadería) |
| **Supervisor** | Gerente de zona | Evaluar pedidos, entregar mercadería, gestionar cobros, stock y asignación de cartera |
| **Cobrador** | Recogedor de cobros | Registrar cobros de su cartera, gestionar deudas vencidas, procesar devoluciones |
| **Administrador** | Backoffice | Gestionar usuarios, asignaciones, reportes financieros, nóminas |
| **Dueño del Proyecto** | Administrador | Supervisar todo, KPIs financieros, configurar recompensas y parámetros |

## 5. Métricas de Éxito por Fase

| Fase | KPI Principal | Meta |
|------|---------------|------|
| Fase 1 | Clientes capturados/día | ≥ 5 clientes/día |
| Fase 1 | Pedidos registrados | 100% de pedidos capturados |
| Fase 1 | Tasa de cobro exitoso | ≥ 90% |
| Fase 2 | Tiempo de sincronización offline→online | < 10 segundos |
| Fase 2 | Tasa de devoluciones | < 10% (control de calidad) |

## 6. Herramientas y Tecnologías

- **Frontend:** Next.js 16.3 + TypeScript + PWA (Serwist)
- **Backend:** Node.js 20.x + Express + Supabase (PostgreSQL + Auth + Storage)
- **Autenticación:** Supabase Auth (JWT + Refresh Tokens)
- **Sincronización:** IndexedDB + Service Workers + Auto-sync (LWW + 409)
- **Notificaciones:** Push notifications (Web Push, Fase 2); badge in-app en Fase 1
- **Jobs:** pg_cron (vencidos, conversión contado→crédito, recargo único, inactivación, KPIs/BPP)
- **Hosting:** Vercel / Netlify (frontend) + Node.js/Express (Render/Railway/Fly.io) + Supabase (BD/Auth/Storage)
- **Testing:** Jest + Vitest + Playwright (offline simulation)

## 7. Riesgos y Mitigaciones

| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|--------------|---------|------------|
| Fallo de sincronización offline | Media | Alto | LWW (`version`) + 409 con ganador + reintentos con backoff |
| Conflictos de datos en offline | Baja | Medio | `version` primario (`updated_at` solo desempate) + RLS |
| Pérdida de pagos por política LWW | Baja | Alto | `cobros` append-only salvo edición/borrado lógico dueño/admin auditado (ADR-24, ADR-27) |
| Cortes eléctricos/de red prolongados | Alta | Medio | Operación local sin token válido; refresh silencioso al reconectar (ADR-05) |
| Privacidad de PII (fotos) | Media | Alto | Cifrado en reposo + RLS en Storage + URLs firmadas + consentimiento obligatorio |
| Pérdida de dispositivo antes del sync | Baja | Alto | Cifrado en reposo, sync frecuente, backups (Fase 4) |
| Escalabilidad de la base de datos | Baja | Medio | Supabase escalable + indexación (ver `Backend_Schema.md`) |

---
*Documento Appflow para el proyecto ERP de Venta de Campo en Ruta*
*Versión: 2.0*
*Fecha: Octubre 2026*
