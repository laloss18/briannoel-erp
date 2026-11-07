import { useMemo, useState } from "react";
import { AlertTriangle, Search, UserCheck, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { summarizeCustomer } from "@/lib/domain/customers";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import type { Customer, Order } from "@/types";

export interface CustomerQuickSelectorProps {
  clientes?: Customer[];
  customers?: Customer[];
  pedidos?: Order[];
  orders?: Order[];
  clienteSeleccionado?: Customer | null;
  selectedCustomer?: Customer | null;
  onSelectCliente?: (customer: Customer | null) => void;
  onSelectCustomer?: (customer: Customer | null) => void;
  onCrearNuevo?: () => void;
  onCreateNew?: () => void;
}

const EMPTY_CUSTOMERS: Customer[] = [];
const EMPTY_ORDERS: Order[] = [];

export function CustomerQuickSelector({
  clientes,
  customers,
  pedidos,
  orders,
  clienteSeleccionado,
  selectedCustomer,
  onSelectCliente,
  onSelectCustomer,
  onCrearNuevo,
  onCreateNew,
}: CustomerQuickSelectorProps) {
  const customerList = customers ?? clientes ?? EMPTY_CUSTOMERS;
  const orderList = orders ?? pedidos ?? EMPTY_ORDERS;
  const selected = selectedCustomer !== undefined ? selectedCustomer : (clienteSeleccionado ?? null);
  const handleSelect = onSelectCustomer ?? onSelectCliente ?? (() => {});
  const handleCreate = onCreateNew ?? onCrearNuevo ?? (() => {});

  const { formatearRef } = useCurrencyRef();
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCustomers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return EMPTY_CUSTOMERS;
    return customerList
      .filter((c) => c.deleted_at === null)
      .filter(
        (c) =>
          c.nombre.toLowerCase().includes(query) ||
          c.cedula_numero.includes(query) ||
          c.telefono.includes(query),
      )
      .slice(0, 10);
  }, [customerList, searchQuery]);

  const summary = selected
    ? summarizeCustomer(selected.id, orderList)
    : null;

  return (
    <div className="flex flex-col gap-3">
      {selected ? (
        <Card className="flex flex-col gap-3 p-4 bg-surface shadow-2xs border-2 border-primary/30">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-base font-bold text-foreground">
                  {selected.nombre}
                </span>
                <Badge tone={selected.activo ? "success" : "warning"} size="sm">
                  {selected.activo ? "Activo" : "Inactivo"}
                </Badge>
              </div>
              <span className="text-xs text-muted">
                {selected.cedula_tipo}-{selected.cedula_numero} ·{" "}
                {selected.telefono}
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="compact"
              onClick={() => handleSelect(null)}
              className="text-xs font-semibold text-primary shrink-0 h-auto p-1"
            >
              Cambiar
            </Button>
          </div>

          {summary ? (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/50 text-xs">
              <div className="flex flex-col">
                <span className="text-muted">Deuda actual:</span>
                <span
                  className={`font-bold ${summary.deudaUsd > 0 ? "text-danger" : "text-foreground"}`}
                >
                  {formatearRef(summary.deudaUsd)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted">Límite de crédito:</span>
                <span className="font-semibold text-foreground">
                  {formatearRef(selected.limite_credito)}
                </span>
              </div>
            </div>
          ) : null}

          {!selected.activo && summary && summary.deudaUsd <= 0 ? (
            <div className="rounded-xl bg-danger-soft p-2.5 text-xs text-danger flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Cliente inactivo y solvente. No se pueden registrar pedidos nuevos.</span>
            </div>
          ) : null}
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 top-3.5 h-4 w-4 text-muted pointer-events-none" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar cliente por nombre, cédula…"
                className="pl-9"
                autoFocus
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={handleCreate}
              className="shrink-0 text-xs font-bold gap-1.5 px-3 min-h-11"
              title="Registrar nuevo cliente"
            >
              <UserPlus className="h-4 w-4 text-primary" aria-hidden />
              <span>Nuevo</span>
            </Button>
          </div>

          {searchQuery.trim().length > 0 ? (
            <div className="flex flex-col gap-1 max-h-56 overflow-y-auto rounded-xl border border-border/70 bg-surface p-1 shadow-xs animate-in fade-in duration-150">
              {filteredCustomers.map((customer) => (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() => {
                    handleSelect(customer);
                    setSearchQuery("");
                  }}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg text-left hover:bg-surface-muted transition-colors cursor-pointer"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-semibold text-foreground truncate">
                      {customer.nombre}
                    </span>
                    <span className="text-xs text-muted">
                      {customer.cedula_tipo}-{customer.cedula_numero} · {customer.telefono}
                    </span>
                  </div>
                  <UserCheck className="h-4 w-4 text-primary shrink-0" />
                </button>
              ))}

              {filteredCustomers.length === 0 ? (
                <div className="p-3 text-center text-xs text-muted">
                  No encontramos ningún cliente que coincida.
                  <Button
                    type="button"
                    variant="ghost"
                    size="compact"
                    onClick={handleCreate}
                    className="mx-auto mt-1.5 text-xs font-bold text-primary h-auto p-1"
                  >
                    + Registrar &quot;{searchQuery.trim()}&quot; como nuevo cliente
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

export type ClienteSelectorRapidoProps = CustomerQuickSelectorProps;
export const ClienteSelectorRapido = CustomerQuickSelector;
