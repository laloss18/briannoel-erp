import { useMemo, useState } from "react";
import { AlertTriangle, Search, UserCheck, UserPlus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { customerHasOverdueDebt, summarizeCustomer } from "@/lib/domain/customers";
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
  showAmounts?: boolean;
  blockedByOverdueDebt?: boolean;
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
  showAmounts = true,
  blockedByOverdueDebt = false,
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
                {summary?.deudaEstado === "vencido" ? (
                  <Badge tone="danger" size="sm">
                    Con deuda vencida
                  </Badge>
                ) : null}
              </div>
              <span className="text-xs text-muted">
                {selected.cedula_tipo}-{selected.cedula_numero} ·{" "}
                {selected.telefono}
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleSelect(null)}
              className="min-h-[44px] min-w-[44px] text-xs font-semibold text-primary shrink-0"
            >
              Cambiar
            </Button>
          </div>

          {summary && showAmounts ? (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/50 text-xs">
              <div className="flex flex-col">
                <span className="text-muted">Deuda actual:</span>
                <span
                  className={`font-bold font-mono tabular-nums ${summary.deudaUsd > 0 ? "text-danger" : "text-foreground"}`}
                >
                  {formatearRef(summary.deudaUsd)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted">Límite de crédito:</span>
                <span className="font-semibold font-mono tabular-nums text-foreground">
                  {formatearRef(selected.limite_credito)}
                </span>
              </div>
            </div>
          ) : summary && !showAmounts ? (
            <div className="flex items-center justify-between pt-2 border-t border-border/50 text-xs">
              <span className="text-muted">Estado de cartera:</span>
              <Badge
                tone={summary.deudaEstado === "vencido" ? "danger" : "success"}
                size="sm"
              >
                {summary.deudaEstado === "vencido" ? "Con deuda vencida" : "Al día"}
              </Badge>
            </div>
          ) : null}

          {!selected.activo && summary && summary.deudaUsd <= 0 ? (
            <div className="rounded-xl bg-danger-soft p-2.5 text-xs text-danger flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Cliente inactivo y solvente. No se pueden registrar pedidos nuevos.</span>
            </div>
          ) : null}

          {blockedByOverdueDebt ? (
            <div
              role="alert"
              className="rounded-xl bg-danger-soft p-2.5 text-xs font-medium text-danger flex items-center gap-1.5"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Este cliente tiene deuda vencida. Como promotor no puedes cargar nuevos pedidos;
                coordina con tu supervisor o administrador.
              </span>
            </div>
          ) : null}
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="group relative flex items-center w-full min-h-[44px] h-11 rounded-xl border border-border/80 bg-surface shadow-2xs hover:border-border-strong focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15 transition-all pl-3 pr-1.5 gap-1.5">
            <Search
              className="pointer-events-none h-4 w-4 shrink-0 text-muted transition-colors group-focus-within:text-primary"
              aria-hidden="true"
            />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar cliente por nombre"
              aria-label="Buscar cliente por nombre"
              autoFocus
              className="flex-1 min-w-0 h-10 min-h-0 bg-transparent border-0 rounded-none px-0.5 text-sm font-medium focus:bg-transparent focus:ring-0 hover:bg-transparent"
            />
            {searchQuery.trim().length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSearchQuery("")}
                aria-label="Limpiar búsqueda"
                className="relative h-8 w-8 min-h-0 min-w-0 p-0 shrink-0 rounded-lg text-muted hover:text-foreground hover:bg-surface-muted after:absolute after:-inset-1.5 after:content-['']"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCreate}
              aria-label="Registrar nuevo cliente"
              title="Registrar nuevo cliente"
              className="relative h-8 w-8 min-h-0 min-w-0 p-0 rounded-lg border-0 bg-primary-soft/75 hover:bg-primary-soft text-primary shadow-none shrink-0 after:absolute after:-inset-1.5 after:content-['']"
            >
              <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Button>
          </div>

          {searchQuery.trim().length > 0 ? (
            <div className="flex flex-col gap-1 max-h-56 overflow-y-auto rounded-xl border border-border/70 bg-surface p-1 shadow-xs animate-in fade-in duration-150">
              {filteredCustomers.map((customer) => {
                const isOverdue = customerHasOverdueDebt(customer.id, orderList);
                return (
                  <button
                    key={customer.id}
                    type="button"
                    onClick={() => {
                      handleSelect(customer);
                      setSearchQuery("");
                    }}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg text-left hover:bg-surface-muted transition-colors cursor-pointer min-h-[44px]"
                  >
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-foreground truncate">
                          {customer.nombre}
                        </span>
                        {isOverdue ? (
                          <Badge tone="danger" size="sm">
                            Con deuda vencida
                          </Badge>
                        ) : null}
                      </div>
                      <span className="text-xs text-muted">
                        {customer.cedula_tipo}-{customer.cedula_numero} · {customer.telefono}
                      </span>
                    </div>
                    <UserCheck className="h-4 w-4 text-primary shrink-0" />
                  </button>
                );
              })}

              {filteredCustomers.length === 0 ? (
                <div className="p-3 text-center text-xs text-muted">
                  No encontramos ningún cliente que coincida.
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCreate}
                    className="mx-auto mt-1.5 min-h-[44px] text-xs font-bold text-primary"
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
