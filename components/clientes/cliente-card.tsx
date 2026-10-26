"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { numero, usd } from "@/lib/format";
import { DEUDA_ESTADO_LABELS, DEUDA_ESTADO_TONE } from "@/lib/labels";
import { resumenCliente, type ResumenCliente } from "@/lib/clientes";
import { calcularScore } from "@/lib/score";
import type { Cliente, Pedido, Zona } from "@/types";
import { FotoMiniatura } from "./foto-miniatura";
import { ScoreEstrellas } from "./score-estrellas";

export interface ClienteCardProps {
  cliente: Cliente;
  pedidos?: Pedido[];
  resumen?: ResumenCliente;
  score?: number;
  zona: Zona | null;
  verMontos: boolean;
  /** Acciones secundarias del menú contextual (⋯). */
  menuItems?: CardAction[];
}

export function ClienteCard({
  cliente,
  pedidos = [],
  resumen: resumenProp,
  score: scoreProp,
  zona,
  verMontos,
  menuItems = [],
}: ClienteCardProps) {
  const resumen = resumenProp ?? resumenCliente(cliente.id, pedidos);
  const score = scoreProp ?? calcularScore(cliente.id, pedidos);
  const nuevo = resumen.pedidos === 0;

  // Si tiene pedidos previos pero el más reciente tiene >15 días, destacar para seguimiento comercial
  const sinPedidosRecientes =
    !nuevo && resumen.diasUltimoPedido !== null && resumen.diasUltimoPedido > 15;

  return (
    <Card className="group relative flex items-start justify-between gap-3 p-3.5 sm:p-4 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985]">
      <Link href={`/clientes/${cliente.id}`} className="flex min-w-0 flex-1 items-start gap-3.5">
        <FotoMiniatura path={cliente.foto_fachada} className="h-14 w-14 shrink-0 rounded-xl border border-border/70 shadow-2xs mt-0.5 object-cover" />

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {/* Nombre y estado activo */}
          <div className="flex items-start justify-between gap-2 pr-6">
            <p className="truncate text-base sm:text-lg font-bold text-foreground tracking-[-0.01em] group-hover:text-primary transition-colors">
              {cliente.nombre}
            </p>
            {cliente.activo ? null : (
              <Badge tone="neutral" size="sm" className="shrink-0">
                Inactivo
              </Badge>
            )}
          </div>

          {/* Ubicación y zona */}
          <p className="flex items-center gap-1.5 truncate text-xs text-muted font-medium">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-subtle" aria-hidden />
            <span className="truncate">
              {zona ? <strong className="text-foreground/90 font-semibold">{zona.nombre} · </strong> : ""}
              {cliente.direccion}
            </span>
          </p>

          {/* Bloque de indicadores estructurado en 2 zonas con jerarquía clara */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-border/60 text-xs mt-0.5">
            {/* Columna Izquierda: Score y conteo de pedidos */}
            <div className="flex items-center gap-2">
              <ScoreEstrellas score={score} />
              <span className="text-muted text-[11px] font-semibold">
                {nuevo
                  ? "Sin pedidos"
                  : `${numero(resumen.pedidos)} ${resumen.pedidos === 1 ? "pedido" : "pedidos"}`}
              </span>
            </div>

            {/* Columna Derecha: Estado de cartera y saldo pendiente */}
            <div className="flex items-center gap-1.5 ml-auto">
              {sinPedidosRecientes ? (
                <Badge tone="warning" size="sm">
                  Inactivo
                </Badge>
              ) : null}

              {resumen.deudaEstado ? (
                <Badge tone={DEUDA_ESTADO_TONE[resumen.deudaEstado]} size="sm">
                  {DEUDA_ESTADO_LABELS[resumen.deudaEstado]}
                </Badge>
              ) : null}

              {verMontos && resumen.deudaUsd > 0 ? (
                <span className="font-extrabold text-danger text-xs pl-1">
                  {usd(resumen.deudaUsd)}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </Link>

      {menuItems.length > 0 ? (
        <div className="shrink-0 -mr-1 -mt-1">
          <CardMenu items={menuItems} />
        </div>
      ) : null}
    </Card>
  );
}