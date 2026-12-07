"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Radio,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { useConnectivity } from "@/lib/connectivity/connectivity-provider";
import type { MutationAction, MutationEntity } from "@/lib/data/offline/types";
import type { RealtimeStatus } from "@/lib/sync/realtime-manager";
import { useSync } from "@/lib/sync/sync-context";
import { formatDateTime } from "@/lib/utils/format";
import type { Tone } from "@/lib/utils/labels";

export interface SyncStatusDrawerProps {
  open: boolean;
  onClose: () => void;
}

const ENTITY_LABELS: Record<MutationEntity, string> = {
  cliente: "Cliente",
  pedido: "Pedido",
  pedido_detalle: "Detalle de pedido",
  pedido_historial: "Historial de pedido",
  cobro: "Cobro",
  zona: "Zona",
  producto: "Producto",
  stock: "Stock",
  perfil: "Perfil",
  tasa: "Tasa de cambio",
  configuracion: "Configuración",
  visita: "Visita",
  devolucion: "Devolución",
  estado: "Estado",
  municipio: "Municipio",
  caja_cuenta: "Cuenta de caja",
  flujo_caja: "Movimiento de caja",
  categoria_flujo: "Categoría de flujo",
  proveedor: "Proveedor",
  cuenta_por_pagar: "Cuenta por pagar",
  pago_proveedor: "Pago a proveedor",
  nomina_periodo: "Período de nómina",
  nomina_detalle: "Detalle de nómina",
  nomina_adelanto: "Adelanto de nómina",
  premio: "Premio",
  premio_stock: "Movimiento de stock de premio",
  canje_premio: "Canje de premio",
  arqueo_almacen: "Arqueo de almacén",
};

const ACTION_LABELS: Record<MutationAction, string> = {
  create: "Crear",
  update: "Actualizar",
  delete: "Eliminar",
};

const ACTION_TONES: Record<MutationAction, Tone> = {
  create: "success",
  update: "info",
  delete: "danger",
};

const REALTIME_STATUS_CONFIG: Record<RealtimeStatus, { label: string; tone: Tone }> = {
  connected: { label: "Tiempo real activo", tone: "success" },
  connecting: { label: "Conectando", tone: "info" },
  offline: { label: "Pausado sin red", tone: "neutral" },
};

export function SyncStatusDrawer({ open, onClose }: SyncStatusDrawerProps) {
  const { online } = useConnectivity();
  const {
    pendingMutations = [],
    pendingBlobsCount = 0,
    sincronizando = false,
    ultimoSync = null,
    realtimeStatus = "offline",
    conflictHistory = [],
    limpiarHistorialConflictos,
    descartarMutacion,
    sincronizarAhora,
  } = useSync();

  const [discardingId, setDiscardingId] = useState<string | null>(null);

  const realtimeInfo = REALTIME_STATUS_CONFIG[realtimeStatus] ?? REALTIME_STATUS_CONFIG.offline;
  const lastSyncFormatted = ultimoSync ? formatDateTime(ultimoSync.toISOString()) : "Sin sincronizar aún";

  async function handleDiscard(id: string) {
    if (!descartarMutacion || discardingId === id) return;
    setDiscardingId(id);
    try {
      await descartarMutacion(id);
    } finally {
      setDiscardingId((prev) => (prev === id ? null : prev));
    }
  }

  return (
    <SheetDrawer open={open} onClose={onClose} title="Estado de sincronización">
      <div className="flex flex-col gap-5 pb-4">
        {/* Section 1: Connection & Realtime summary card */}
        <Card>
          <CardContent className="flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted">
                {online ? (
                  <Wifi className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-4 w-4 text-warning shrink-0" aria-hidden="true" />
                )}
                <span>Red</span>
              </div>
              <Badge tone={online ? "success" : "warning"}>
                {online ? "En línea" : "Sin conexión"}
              </Badge>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted">
                <Radio className="h-4 w-4 text-muted shrink-0" aria-hidden="true" />
                <span>Canal en vivo</span>
              </div>
              <Badge tone={realtimeInfo.tone}>{realtimeInfo.label}</Badge>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted">
                <Clock className="h-4 w-4 text-muted shrink-0" aria-hidden="true" />
                <span>Última sincronización</span>
              </div>
              <span className="font-mono text-xs font-medium text-foreground tabular-nums text-right">
                {lastSyncFormatted}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted">
                <ImageIcon className="h-4 w-4 text-muted shrink-0" aria-hidden="true" />
                <span>Fotos pendientes</span>
              </div>
              <span className="font-mono text-xs font-bold text-foreground tabular-nums">
                {pendingBlobsCount}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Section 2: Primary action */}
        <div className="flex flex-col gap-2">
          <Button
            variant="primary"
            size="md"
            fullWidth
            onClick={() => void sincronizarAhora()}
            disabled={!online || sincronizando}
            isLoading={sincronizando}
          >
            {!sincronizando ? (
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : null}
            {sincronizando ? "Sincronizando…" : "Sincronizar ahora"}
          </Button>
          {!online ? (
            <p className="text-xs text-muted text-center">
              La sincronización se reanudará automáticamente al recuperar conexión.
            </p>
          ) : null}
        </div>

        {/* Section 3: Pending queue */}
        <section className="flex flex-col gap-2.5" aria-label="Cola de cambios pendientes">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground">Cola pendiente</h3>
            <Badge tone={pendingMutations.length > 0 ? "primary" : "neutral"} className="tabular-nums">
              {pendingMutations.length}
            </Badge>
          </div>

          {pendingMutations.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="Sin cambios pendientes"
              description="Todos los cambios locales están al día con el servidor."
              className="border border-border py-8 shadow-none"
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {pendingMutations.map((mutation) => {
                const entityLabel = ENTITY_LABELS[mutation.entidad] ?? mutation.entidad;
                const actionLabel = ACTION_LABELS[mutation.accion] ?? mutation.accion;
                const actionTone = ACTION_TONES[mutation.accion] ?? "neutral";
                const isDiscarding = discardingId === mutation.id;

                return (
                  <li
                    key={mutation.id}
                    className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-surface p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-foreground">
                            {entityLabel}
                          </span>
                          <Badge tone={actionTone} size="sm">
                            {actionLabel}
                          </Badge>
                        </div>
                        <span className="font-mono text-xs text-muted tabular-nums">
                          {formatDateTime(mutation.timestamp)}
                        </span>
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDiscard(mutation.id)}
                        disabled={isDiscarding || sincronizando}
                        className="min-h-[44px] shrink-0 text-danger hover:bg-danger-soft hover:text-danger"
                        aria-label={`Descartar cambio pendiente en ${entityLabel}`}
                      >
                        <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{isDiscarding ? "Descartando…" : "Descartar"}</span>
                      </Button>
                    </div>

                    {mutation.ultimoError ? (
                      <div className="flex items-start gap-2 rounded-lg border border-danger-border bg-danger-soft px-2.5 py-2 text-xs text-danger">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span className="break-words">{mutation.ultimoError}</span>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Section 4: Recent LWW conflicts */}
        <section className="flex flex-col gap-2.5" aria-label="Conflictos recientes">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground">Conflictos recientes (LWW)</h3>
            {conflictHistory.length > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={limpiarHistorialConflictos}
                className="min-h-[44px] text-xs font-semibold text-muted"
              >
                Limpiar historial
              </Button>
            ) : null}
          </div>

          {conflictHistory.length === 0 ? (
            <div className="rounded-[var(--radius-card)] border border-border bg-surface-muted/50 px-3.5 py-3 text-xs text-muted">
              No hay conflictos LWW recientes en esta sesión.
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {conflictHistory.map((conflict, idx) => {
                const entityLabel = ENTITY_LABELS[conflict.entidad] ?? conflict.entidad;
                return (
                  <li
                    key={`${conflict.entidad}-${conflict.registroId}-${conflict.timestamp}-${idx}`}
                    className="flex flex-col gap-1.5 rounded-[var(--radius-card)] border border-warning-border bg-warning-soft/50 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-xs font-bold text-foreground">{entityLabel}</span>
                      <div className="flex items-center gap-1.5">
                        <Badge tone="warning" size="sm">
                          Servidor prevaleció
                        </Badge>
                        <span className="font-mono text-xs text-muted tabular-nums">
                          v{conflict.versionLocal} → v{conflict.versionServidor}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-foreground">{conflict.mensaje}</p>
                    <span className="font-mono text-xs text-muted tabular-nums">
                      {formatDateTime(conflict.timestamp)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </SheetDrawer>
  );
}
