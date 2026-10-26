import { Pencil, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { cobradoPorId } from "@/lib/cobros";
import { fechaHora, usd, ves } from "@/lib/format";
import { METODO_PAGO_LABELS } from "@/lib/labels";
import type { Cobro, Pedido } from "@/types";

export interface PedidoCobrosListProps {
  pedido: Pedido;
  cobros: Cobro[];
  nombrePerfil: (id: string | null) => string;
  editaCobros: boolean;
  verificaCobros: boolean;
  onEditarCobro: (cobro: Cobro) => void;
  onAlternarVerificado: (cobro: Cobro) => void;
  mostrarTodos: boolean;
  onToggleMostrarTodos: () => void;
  pagosVisibles?: number;
}

export function PedidoCobrosList({
  pedido,
  cobros,
  nombrePerfil,
  editaCobros,
  verificaCobros,
  onEditarCobro,
  onAlternarVerificado,
  mostrarTodos,
  onToggleMostrarTodos,
  pagosVisibles = 10,
}: PedidoCobrosListProps) {
  const cobrosVisibles = mostrarTodos ? cobros : cobros.slice(0, pagosVisibles);

  if (cobros.length === 0) {
    return (
      <Card className="p-4">
        <p className="text-sm text-muted">
          Aún no se ha registrado ningún pago para este pedido.
        </p>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {cobrosVisibles.map((c) => {
          const menuItems: CardAction[] = editaCobros
            ? [
                {
                  key: "editar",
                  label: "Editar",
                  icon: Pencil,
                  ariaLabel: "Editar pago",
                  onSelect: () => onEditarCobro(c),
                },
              ]
            : [];

          return (
            <li key={c.id}>
              <Card className="flex flex-col gap-2.5 p-3.5 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985]">
                {/* Fila 1: Monto destacado USD + equivalente Bs a la izquierda; Menú de opciones a la derecha */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-extrabold text-success tracking-tight">
                      {usd(c.monto_usd)}
                    </span>
                    {c.moneda === "VES" && c.monto > 0 ? (
                      <span className="text-xs font-semibold text-muted">
                        ({ves(c.monto)})
                      </span>
                    ) : c.tasa_aplicada > 0 ? (
                      <span className="text-xs font-semibold text-muted">
                        ({ves(c.monto_usd * c.tasa_aplicada)})
                      </span>
                    ) : pedido.tasa_bcv > 0 ? (
                      <span className="text-xs font-semibold text-muted">
                        ({ves(c.monto_usd * pedido.tasa_bcv)})
                      </span>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {c.numero_recibo ? (
                      <span className="font-mono text-[11px] font-bold text-primary bg-primary-soft/80 px-2 py-0.5 rounded-md border border-primary/20">
                        {c.numero_recibo}
                      </span>
                    ) : null}
                    {menuItems.length > 0 ? <CardMenu items={menuItems} /> : null}
                  </div>
                </div>

                {/* Fila 2: Fecha y hora en su propia fila */}
                <div className="text-xs text-muted font-medium">
                  {fechaHora(c.fecha_cobro)}
                </div>

                {/* Fila 3: Chips de Método de pago + Banco / Transacción */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="primary" size="sm">
                    {METODO_PAGO_LABELS[c.metodo_pago]}
                  </Badge>
                  {c.banco_emisor ? (
                    <span className="text-xs text-muted font-medium bg-surface-muted px-2 py-0.5 rounded border border-border/50">
                      {c.banco_emisor}
                    </span>
                  ) : null}
                  {c.numero_transaccion ? (
                    <span className="font-mono text-[11px] text-muted font-medium bg-surface-muted px-1.5 py-0.5 rounded border border-border/50">
                      Ref: {c.numero_transaccion}
                    </span>
                  ) : null}
                </div>

                {/* Fila 4: Auditoría (Cobrado por) */}
                <div className="text-xs text-muted">
                  Cobrado por <strong className="text-foreground/90 font-semibold">{nombrePerfil(cobradoPorId(c))}</strong>
                  {c.registrado_por !== cobradoPorId(c) ? (
                    <span> · Registró {nombrePerfil(c.registrado_por)}</span>
                  ) : null}
                </div>

                {/* Fila 5: Estado de verificación y Botón */}
                <div className="pt-2 border-t border-border/50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {c.verificado ? (
                      <Badge tone="success" size="sm">
                        <ShieldCheck className="h-3 w-3 mr-0.5 inline-block" aria-hidden />
                        Verificado
                      </Badge>
                    ) : (
                      <Badge tone="neutral" size="sm">Sin verificar</Badge>
                    )}
                    {c.editado_en ? <Badge tone="warning" size="sm">Editado</Badge> : null}
                  </div>

                  {verificaCobros ? (
                    <Button
                      variant={c.verificado ? "secondary" : "success"}
                      size="sm"
                      className="min-h-[44px] px-3.5 text-xs font-bold"
                      aria-label={c.verificado ? "Sin verificar pago" : "Verificar pago"}
                      onClick={() => onAlternarVerificado(c)}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                      {c.verificado ? "Sin Verificar" : "Verificar"}
                    </Button>
                  ) : null}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      {cobros.length > pagosVisibles ? (
        <Button
          variant="secondary"
          fullWidth
          aria-expanded={mostrarTodos}
          onClick={onToggleMostrarTodos}
        >
          {mostrarTodos
            ? "Ver menos"
            : `Ver más (${cobros.length - pagosVisibles} ${cobros.length - pagosVisibles === 1 ? "restante" : "restantes"})`}
        </Button>
      ) : null}
    </div>
  );
}
