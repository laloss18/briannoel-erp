import { ExternalLink, IdCard, MapPin, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { FotoMiniatura } from "@/components/clientes/foto-miniatura";
import { ScoreEstrellas } from "@/components/clientes/score-estrellas";
import { numero, usd } from "@/lib/format";
import {
  DEUDA_ESTADO_LABELS,
  UBICACION_FUENTE_LABELS,
} from "@/lib/labels";
import type { Cliente } from "@/types";

export interface ClienteInfoHeaderProps {
  cliente: Cliente;
  score: number;
  resumen: {
    pedidos: number;
    deudaUsd: number;
    deudaEstado: "pendiente" | "pagando" | "vencido" | "pagado" | null;
  };
  verMontos: boolean;
}

export function ClienteInfoHeader({
  cliente,
  score,
  resumen,
  verMontos,
}: ClienteInfoHeaderProps) {
  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex items-start gap-3">
        <FotoMiniatura path={cliente.foto_fachada} className="h-16 w-16" />
        <div className="flex flex-1 flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <ScoreEstrellas score={score} />
            <Badge tone={cliente.activo ? "success" : "neutral"}>
              {cliente.activo ? "Activo" : "Inactivo"}
            </Badge>
          </div>
          <p className="flex items-start gap-1 text-sm text-muted">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            {cliente.direccion}
          </p>
          <a
            href={`tel:${cliente.telefono}`}
            className="flex items-center gap-1 text-sm font-medium text-primary"
          >
            <Phone className="h-3.5 w-3.5" aria-hidden />
            {cliente.telefono}
          </a>
          <p className="flex items-center gap-1 text-sm text-muted">
            <IdCard className="h-3.5 w-3.5" aria-hidden />
            {cliente.cedula_tipo}-{cliente.cedula_numero}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-surface-muted p-3">
          <p className="text-xs text-muted">Pedidos</p>
          <p className="text-lg font-bold text-foreground">{numero(resumen.pedidos)}</p>
        </div>
        <div className="rounded-xl bg-surface-muted p-3">
          <p className="text-xs text-muted">Deuda</p>
          {resumen.deudaEstado ? (
            <>
              <p className="text-lg font-bold text-foreground">
                {verMontos && resumen.deudaUsd > 0
                  ? usd(resumen.deudaUsd)
                  : DEUDA_ESTADO_LABELS[resumen.deudaEstado]}
              </p>
              {verMontos && resumen.deudaUsd > 0 ? (
                <p className="text-xs text-muted">
                  {DEUDA_ESTADO_LABELS[resumen.deudaEstado]}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-lg font-bold text-success">Sin deuda</p>
          )}
        </div>
      </div>

      {verMontos ? (
        <div className="flex items-center justify-between pt-1 text-sm">
          <span className="text-muted">Límite de crédito</span>
          <span className="font-semibold text-foreground">{usd(cliente.limite_credito)}</span>
        </div>
      ) : null}

      <div className="flex flex-col gap-2.5 rounded-2xl border border-border/80 bg-surface-muted/60 p-3.5 text-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary shadow-2xs">
              <MapPin className="h-4 w-4" aria-hidden />
            </span>
            <span className="font-bold text-foreground text-xs sm:text-sm">
              Ubicación del cliente
            </span>
          </div>
          <Badge tone="neutral" size="sm">
            {UBICACION_FUENTE_LABELS[cliente.ubicacion_fuente]}
          </Badge>
        </div>
        <div className="flex items-baseline justify-between text-xs text-muted">
          <span className="font-medium text-foreground/80 truncate pr-2">{cliente.direccion}</span>
          <span className="font-mono text-[11px] text-muted shrink-0">
            {cliente.latitud.toFixed(4)}, {cliente.longitud.toFixed(4)}
          </span>
        </div>
        <a
          href={`https://www.google.com/maps?q=${cliente.latitud},${cliente.longitud}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-surface border border-border/80 px-3.5 py-2 text-xs font-bold text-primary shadow-2xs transition-[background-color,border-color,transform] duration-160 hover:bg-primary-soft hover:border-primary/30 active:scale-[0.98]"
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          Abrir en Google Maps
        </a>
      </div>
    </Card>
  );
}
