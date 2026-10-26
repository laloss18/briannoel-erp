"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ContactActions } from "@/components/ui/contact-actions";
import { IdChip } from "@/components/ui/id-chip";
import { resumenCliente, type ResumenCliente } from "@/lib/clientes";
import { numero, usd } from "@/lib/format";
import { DEUDA_ESTADO_LABELS, DEUDA_ESTADO_TONE } from "@/lib/labels";
import { idCorto } from "@/lib/pedidos";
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
  // Solo aplica si el cliente está formalmente activo, para no duplicar el badge de inactivo.
  const sinPedidosRecientes =
    cliente.activo && !nuevo && resumen.diasUltimoPedido !== null && resumen.diasUltimoPedido > 15;

  return (
    <Card className="group flex flex-col justify-between gap-3 p-3.5 sm:p-4 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985]">
      <div className="flex flex-col gap-2.5">
        {/* Piso 1: Foto, Nombre, ID, Badges y Menú */}
        <div className="flex items-start justify-between gap-3">
          <Link href={`/clientes/${cliente.id}`} className="flex min-w-0 flex-1 items-start gap-3">
            <FotoMiniatura
              path={cliente.foto_fachada}
              className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-xl border border-border/70 shadow-2xs mt-0.5 object-cover"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="truncate text-base sm:text-lg font-bold text-foreground tracking-[-0.01em] group-hover:text-primary transition-colors">
                  {cliente.nombre}
                </span>
                <IdChip>{idCorto(cliente.id)}</IdChip>
                {!cliente.activo ? (
                  <Badge tone="neutral" size="sm" className="shrink-0">
                    Inactivo
                  </Badge>
                ) : sinPedidosRecientes ? (
                  <Badge tone="warning" size="sm" className="shrink-0">
                    &gt;15d sin compra
                  </Badge>
                ) : null}
              </div>

              {/* Ubicación y zona */}
              <p className="flex items-center gap-1.5 truncate text-xs text-muted font-medium">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-subtle" aria-hidden />
                <span className="truncate">
                  {zona ? <strong className="text-foreground/90 font-semibold">{zona.nombre} · </strong> : ""}
                  {cliente.direccion}
                </span>
              </p>
            </div>
          </Link>

          {menuItems.length > 0 ? (
            <CardMenu items={menuItems} className="-mr-1 -mt-1 shrink-0" />
          ) : null}
        </div>

        {/* Piso 2: Métricas cuantitativas */}
        <Link
          href={`/clientes/${cliente.id}`}
          className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs"
        >
          {/* Score y pedidos */}
          <div className="flex items-center gap-2">
            <ScoreEstrellas score={score} />
            <span className="text-muted text-xs font-semibold">
              {nuevo
                ? "Sin pedidos"
                : `${numero(resumen.pedidos)} ${resumen.pedidos === 1 ? "pedido" : "pedidos"}`}
            </span>
          </div>

          {/* Cartera y deuda */}
          <div className="flex items-center gap-1.5 ml-auto">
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
        </Link>

        {/* Piso 3: Contacto 1-tap */}
        <ContactActions
          nombre={cliente.nombre}
          telefono={cliente.telefono}
          latitud={cliente.latitud}
          longitud={cliente.longitud}
          className="pt-1"
        />
      </div>
    </Card>
  );
}
