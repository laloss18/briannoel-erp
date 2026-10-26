import { useMemo, useState } from "react";
import { Search, UserCheck, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { resumenCliente } from "@/lib/clientes";
import { usd } from "@/lib/format";
import type { Cliente, Pedido } from "@/types";

export interface ClienteSelectorRapidoProps {
  clientes: Cliente[];
  pedidos: Pedido[];
  clienteSeleccionado: Cliente | null;
  onSelectCliente: (cliente: Cliente | null) => void;
  onCrearNuevo: () => void;
}

export function ClienteSelectorRapido({
  clientes,
  pedidos,
  clienteSeleccionado,
  onSelectCliente,
  onCrearNuevo,
}: ClienteSelectorRapidoProps) {
  const [busqueda, setBusqueda] = useState("");

  const clientesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return clientes.slice(0, 8);
    return clientes
      .filter((c) => c.deleted_at === null)
      .filter(
        (c) =>
          c.nombre.toLowerCase().includes(q) ||
          c.cedula_numero.includes(q) ||
          c.telefono.includes(q),
      )
      .slice(0, 10);
  }, [clientes, busqueda]);

  const resumen = clienteSeleccionado
    ? resumenCliente(clienteSeleccionado.id, pedidos)
    : null;

  return (
    <div className="flex flex-col gap-3">
      {clienteSeleccionado ? (
        <Card className="flex flex-col gap-3 p-4 bg-surface shadow-2xs border-2 border-primary/30">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-base font-bold text-foreground">
                  {clienteSeleccionado.nombre}
                </span>
                <Badge tone={clienteSeleccionado.activo ? "success" : "warning"} size="sm">
                  {clienteSeleccionado.activo ? "Activo" : "Inactivo"}
                </Badge>
              </div>
              <span className="text-xs text-muted">
                {clienteSeleccionado.cedula_tipo}-{clienteSeleccionado.cedula_numero} · {clienteSeleccionado.telefono}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectCliente(null)}
              className="text-xs font-semibold text-primary hover:underline shrink-0"
            >
              Cambiar
            </button>
          </div>

          {resumen ? (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/50 text-xs">
              <div className="flex flex-col">
                <span className="text-muted">Deuda actual:</span>
                <span className={`font-bold ${resumen.deudaUsd > 0 ? "text-danger" : "text-foreground"}`}>
                  {usd(resumen.deudaUsd)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted">Límite de crédito:</span>
                <span className="font-semibold text-foreground">
                  {usd(clienteSeleccionado.limite_credito)}
                </span>
              </div>
            </div>
          ) : null}

          {!clienteSeleccionado.activo && resumen && resumen.deudaUsd <= 0 ? (
            <div className="rounded-xl bg-danger-soft p-2.5 text-xs text-danger flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Cliente inactivo y solvente. No se pueden registrar pedidos nuevos.</span>
            </div>
          ) : null}
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-muted pointer-events-none" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar cliente por nombre, cédula o teléfono…"
              className="pl-9"
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto rounded-xl border border-border/60 bg-surface p-1 shadow-inner">
            {clientesFiltrados.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onSelectCliente(c);
                  setBusqueda("");
                }}
                className="flex items-center justify-between gap-2 p-2.5 rounded-lg text-left hover:bg-surface-muted transition-colors"
              >
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-foreground truncate">
                    {c.nombre}
                  </span>
                  <span className="text-xs text-muted">
                    {c.cedula_tipo}-{c.cedula_numero} · {c.telefono}
                  </span>
                </div>
                <UserCheck className="h-4 w-4 text-muted shrink-0" />
              </button>
            ))}

            {clientesFiltrados.length === 0 ? (
              <div className="p-3 text-center text-xs text-muted">
                No encontramos ningún cliente que coincida.
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onCrearNuevo}
            className="text-xs font-semibold text-primary hover:underline text-left pl-1"
          >
            + Registrar cliente nuevo si no está en la lista
          </button>
        </div>
      )}
    </div>
  );
}
