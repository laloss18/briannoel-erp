import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Users,
} from "lucide-react";
import { PhotoThumbnail } from "@/components/customers/photo-thumbnail";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ContactActions } from "@/components/ui/contact-actions";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatNumber } from "@/lib/utils/format";
import { DEBT_STATUS_LABELS, DEBT_STATUS_TONES } from "@/lib/utils/labels";
import type { Customer, Order } from "@/types";

export interface OrderInfoHeaderProps {
  pedido?: Order;
  order?: Order;
  cliente?: Customer | null;
  customer?: Customer | null;
  nombrePerfil?: (id: string | null) => string;
  getProfileName?: (id: string | null) => string;
  stockVehiculo?: number | null;
  vehicleStock?: number | null;
}

export function OrderInfoHeader(props: OrderInfoHeaderProps) {
  const pedido = props.order ?? props.pedido!;
  const cliente = props.customer !== undefined ? props.customer : (props.cliente ?? null);
  const nombrePerfil = props.getProfileName ?? props.nombrePerfil ?? (() => "—");
  const stockVehiculo = props.vehicleStock !== undefined ? props.vehicleStock : props.stockVehiculo;
  const { formatearRef } = useCurrencyRef();
  const isUndelivered = pedido.estado === "captado" || pedido.estado === "evaluado";
  const hasSufficientStock =
    stockVehiculo !== null && stockVehiculo !== undefined && stockVehiculo >= pedido.cantidad;

  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-5 bg-surface">
      <div className="flex flex-col gap-3 pb-3 border-b border-border/50">
        <div className="flex items-start gap-3">
          {cliente?.foto_fachada ? (
            <PhotoThumbnail
              path={cliente.foto_fachada}
              className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-xl border border-border/70 shadow-2xs mt-0.5 object-cover"
            />
          ) : null}

          <div className="flex flex-col min-w-0 flex-1 gap-0.5">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">Cliente</span>
            <Link
              href={`/clientes/${pedido.cliente_id}`}
              className="text-base sm:text-lg font-bold text-foreground hover:text-primary transition-colors break-words leading-tight"
            >
              {cliente?.nombre ?? "Cliente"}
            </Link>

            {cliente?.direccion ? (
              <p className="flex items-center gap-1.5 text-xs text-muted font-medium mt-0.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-subtle" aria-hidden="true" />
                <span className="truncate">{cliente.direccion}</span>
              </p>
            ) : null}
          </div>
        </div>

        {cliente ? (
          <ContactActions
            nombre={cliente.nombre}
            telefono={cliente.telefono}
            latitud={cliente.latitud}
            longitud={cliente.longitud}
            className="pt-1"
          />
        ) : null}
      </div>

      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-xl bg-surface-muted/40 border border-border/70 p-3">
        <div className="inline-flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface border border-border/60 text-primary shadow-2xs">
            <Package className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Volumen:
            </span>
            <span className="text-sm sm:text-base font-bold font-mono tabular-nums text-foreground">
              {formatNumber(pedido.cantidad)} {pedido.cantidad === 1 ? "unidad" : "unidades"}
            </span>
          </div>
        </div>

        {stockVehiculo !== null && stockVehiculo !== undefined ? (
          <Badge tone={hasSufficientStock ? "success" : "danger"} size="sm" className="font-bold shrink-0">
            {hasSufficientStock ? (
              <span className="flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Stock en ruta: {formatNumber(stockVehiculo)} disp.
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Stock insuficiente ({formatNumber(stockVehiculo)} disp.)
              </span>
            )}
          </Badge>
        ) : null}
      </div>

      <div className="rounded-xl border border-border/60 bg-surface-muted/30 divide-y divide-border/40 text-xs overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2.5 gap-2">
          <span className="text-muted flex items-center gap-2 font-medium">
            <Calendar className="h-3.5 w-3.5 text-muted/80 shrink-0" aria-hidden="true" />
            Fecha del pedido
          </span>
          <span className="font-bold font-mono tabular-nums text-foreground whitespace-nowrap">
            {formatDate(pedido.fecha_pedido)}
          </span>
        </div>

        <div className="flex items-center justify-between px-3 py-2.5 gap-2">
          <span className="text-muted flex items-center gap-2 font-medium">
            <Clock className="h-3.5 w-3.5 text-muted/80 shrink-0" aria-hidden="true" />
            Vencimiento
          </span>
          <span className="font-bold font-mono tabular-nums text-foreground text-right whitespace-nowrap">
            {formatDate(pedido.fecha_vencimiento)}
          </span>
        </div>

        <div className="flex items-center justify-between px-3 py-2.5 gap-2">
          <span className="text-muted font-medium">Estado de cartera</span>
          {isUndelivered ? (
            <Badge tone="info" size="sm">
              Por entregar
            </Badge>
          ) : (
            <Badge tone={DEBT_STATUS_TONES[pedido.deuda_estado]} size="sm">
              {DEBT_STATUS_LABELS[pedido.deuda_estado]}
            </Badge>
          )}
        </div>

        <div className="flex items-center justify-between px-3 py-2.5 gap-2">
          <span className="text-muted font-medium">
            {pedido.fecha_entrega ? "Entregado por" : "Supervisor asignado"}
          </span>
          <span className="font-bold text-foreground whitespace-nowrap text-right">
            {nombrePerfil(pedido.supervisor_id)}
          </span>
        </div>
      </div>

      {pedido.saldo_condonado_usd && pedido.saldo_condonado_usd > 0 ? (
        <div className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-foreground">
          <p className="font-semibold text-warning">Cuenta cerrada con saldo condonado</p>
          <p className="text-muted mt-0.5">
            Saldo condonado:{" "}
            <strong className="font-mono tabular-nums text-foreground">
              {formatearRef(pedido.saldo_condonado_usd)}
            </strong>
            {pedido.motivo_cierre ? ` · Motivo: "${pedido.motivo_cierre}"` : ""}
          </p>
        </div>
      ) : null}

      {pedido.motivo_rechazo ? (
        <p className="rounded-xl bg-danger-soft p-3 text-xs font-semibold text-danger">
          Motivo del rechazo: {pedido.motivo_rechazo}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 pt-2 border-t border-border/50 text-xs">
        <div className="flex items-center gap-1.5 text-muted">
          <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="text-xs font-bold uppercase tracking-wider">
            Atribución del pedido
          </span>
        </div>

        <div className="rounded-xl border border-border/60 bg-surface-muted/30 divide-y divide-border/40 overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2.5 gap-3">
            <span className="text-muted font-medium">Captado por</span>
            <span
              className="font-bold text-foreground whitespace-nowrap text-right"
              title={nombrePerfil(pedido.promotor_id)}
            >
              {nombrePerfil(pedido.promotor_id)}
            </span>
          </div>

          <div className="flex items-center justify-between px-3 py-2.5 gap-3">
            <span className="text-muted font-medium">Cobrador asignado</span>
            <span
              className={cn(
                "whitespace-nowrap text-right",
                pedido.cobrador_asignado_id
                  ? "font-bold text-foreground"
                  : "font-normal text-muted italic",
              )}
              title={
                pedido.cobrador_asignado_id
                  ? nombrePerfil(pedido.cobrador_asignado_id)
                  : "Sin asignar"
              }
            >
              {pedido.cobrador_asignado_id
                ? nombrePerfil(pedido.cobrador_asignado_id)
                : "Sin asignar"}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}

export type PedidoInfoHeaderProps = OrderInfoHeaderProps;
export const PedidoInfoHeader = OrderInfoHeader;
