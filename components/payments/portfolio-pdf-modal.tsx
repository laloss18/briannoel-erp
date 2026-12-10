"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpDown,
  CalendarDays,
  Check,
  ChevronDown,
  FileText,
  MapPin,
  Phone,
  Printer,
  UserCheck,
  X,
} from "lucide-react";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SearchableListPopover } from "@/components/ui/searchable-list-popover";
import { ZoneMultiSelect } from "@/components/ui/zone-multi-select";
import {
  buildPortfolioPdfData,
  generateRouteSheetHtml,
  type RouteDuePeriod,
  type RouteSortBy,
} from "@/lib/domain/portfolio-pdf";
import { formatUsd, formatVes, formatDate } from "@/lib/utils/format";
import type { Customer, Order, Payment, Profile, Zone } from "@/types";

const DUE_PERIOD_OPTIONS: { id: RouteDuePeriod; label: string }[] = [
  { id: "all", label: "Todos los vencimientos" },
  { id: "overdue", label: "Solo vencidos" },
  { id: "today", label: "Vence hoy" },
  { id: "next_7_days", label: "Próximos 7 días" },
  { id: "this_week", label: "Esta semana" },
  { id: "custom", label: "Rango personalizado" },
];

const SORT_OPTIONS: { id: RouteSortBy; label: string }[] = [
  { id: "due_date", label: "Vencimiento (más antiguo)" },
  { id: "zone_customer", label: "Zona y cliente" },
  { id: "customer", label: "Cliente (A–Z)" },
  { id: "debt_desc", label: "Mayor deuda" },
];

export interface PortfolioPdfModalProps {
  open: boolean;
  onClose: () => void;
  orders: Order[];
  customers: Customer[];
  zones: Zone[];
  payments?: Payment[];
  profiles: Profile[];
  currentExchangeRate: number;
  defaultCollectorId?: string | null;
}

export function PortfolioPdfModal({
  open,
  onClose,
  orders,
  customers,
  zones,
  payments = [],
  profiles,
  currentExchangeRate,
  defaultCollectorId = null,
}: PortfolioPdfModalProps) {
  const [selectedCollector, setSelectedCollector] = useState<string>(defaultCollectorId ?? "");
  const [selectedZones, setSelectedZones] = useState<string[]>([]);
  const [duePeriod, setDuePeriod] = useState<RouteDuePeriod>("all");
  const [dueFrom, setDueFrom] = useState<string>("");
  const [dueTo, setDueTo] = useState<string>("");
  const [includePriorOverdue, setIncludePriorOverdue] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<RouteSortBy>("due_date");
  const [activePopover, setActivePopover] = useState<
    "collector" | "zone" | "period" | "sort" | null
  >(null);
  const [collectorSearch, setCollectorSearch] = useState<string>("");

  useEffect(() => {
    if (!activePopover) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-route-popover]")) return;
      setActivePopover(null);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActivePopover(null);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [activePopover]);

  // Collectors list sorted alphabetically
  const collectors = useMemo(() => {
    return profiles
      .filter((p) => p.role === "cobrador" || p.role === "supervisor")
      .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
  }, [profiles]);

  const selectedCollectorObj = collectors.find((c) => c.id === selectedCollector);
  const zoneTriggerLabel =
    selectedZones.length === 0
      ? "Todas las zonas"
      : selectedZones.length === 1
        ? zones.find((z) => z.id === selectedZones[0])?.nombre ?? "1 zona"
        : `${selectedZones.length} zonas`;

  const selectedPeriodLabel =
    DUE_PERIOD_OPTIONS.find((opt) => opt.id === duePeriod)?.label ?? "Todos los vencimientos";
  const selectedSortLabel =
    SORT_OPTIONS.find((opt) => opt.id === sortBy)?.label ?? "Vencimiento (más antiguo)";
  const showIncludePriorToggle = duePeriod !== "all" && duePeriod !== "overdue";

  // Build report data
  const pdfData = useMemo(() => {
    return buildPortfolioPdfData({
      orders,
      customers,
      zones,
      payments,
      profiles,
      exchangeRate: currentExchangeRate,
      collectorId: selectedCollector || null,
      zoneIds: selectedZones.length > 0 ? selectedZones : null,
      duePeriod,
      dueFrom: duePeriod === "custom" ? dueFrom || null : null,
      dueTo: duePeriod === "custom" ? dueTo || null : null,
      includePriorOverdue: showIncludePriorToggle ? includePriorOverdue : false,
      sortBy,
    });
  }, [
    orders,
    customers,
    zones,
    payments,
    profiles,
    currentExchangeRate,
    selectedCollector,
    selectedZones,
    duePeriod,
    dueFrom,
    dueTo,
    showIncludePriorToggle,
    includePriorOverdue,
    sortBy,
  ]);

  const handlePrint = () => {
    if (typeof window === "undefined") return;

    try {
      const html = generateRouteSheetHtml(pdfData);
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(html);
        doc.close();

        if (iframe.contentWindow && typeof iframe.contentWindow.print === "function") {
          try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
          } catch {
            window.print();
          }
        } else {
          window.print();
        }

        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 2000);
      } else {
        window.print();
      }
    } catch {
      window.print();
    }
  };

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hoja de Ruta — Cartera de Cobro"
      className="max-w-4xl max-h-[92dvh]"
    >
      <div className="flex flex-col gap-4">
        {/* Filter bar - hidden during print */}
        <div className="no-print flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 rounded-xl border border-border/80 bg-surface-muted/60 p-3">
          <div className="flex flex-col sm:flex-row sm:flex-1 sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
            {collectors.length > 0 ? (
              <div data-route-popover className="relative w-full sm:flex-1 sm:min-w-[180px]">
                <button
                  type="button"
                  aria-label="Filtrar por cobrador"
                  aria-expanded={activePopover === "collector"}
                  aria-haspopup="listbox"
                  onClick={() => {
                    setCollectorSearch("");
                    setActivePopover((prev) => (prev === "collector" ? null : "collector"));
                  }}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer text-left ${
                    activePopover === "collector"
                      ? "border-primary bg-primary/5 text-primary shadow-2xs"
                      : "border-border/80 bg-surface text-foreground hover:bg-surface-muted/50"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                    <UserCheck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                    <span className="truncate">
                      {selectedCollectorObj
                        ? `${selectedCollectorObj.name} (${selectedCollectorObj.role})`
                        : "Todos los cobradores"}
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-muted transition-transform duration-150 ${
                      activePopover === "collector" ? "rotate-180 text-primary" : ""
                    }`}
                    aria-hidden
                  />
                </button>

                {activePopover === "collector" && (
                  <SearchableListPopover
                    title="Filtrar por cobrador"
                    closeAriaLabel="Cerrar selector de cobrador"
                    listboxAriaLabel="Lista de cobradores"
                    searchPlaceholder="Buscar cobrador..."
                    searchAriaLabel="Buscar cobrador"
                    searchValue={collectorSearch}
                    onSearchChange={setCollectorSearch}
                    options={[
                      { id: "", label: "Todos los cobradores" },
                      ...collectors.map((c) => ({
                        id: c.id,
                        label: `${c.name} (${c.role})`,
                      })),
                    ]}
                    selectedId={selectedCollector}
                    emptyLabel="No se encontraron cobradores"
                    onSelect={(id) => {
                      setSelectedCollector(id);
                      setActivePopover(null);
                    }}
                    onClose={() => setActivePopover(null)}
                    className="sm:w-72"
                  />
                )}
              </div>
            ) : null}

            <div data-route-popover className="relative w-full sm:flex-1 sm:min-w-[180px]">
              <button
                type="button"
                aria-label="Filtrar por zona"
                aria-expanded={activePopover === "zone"}
                onClick={() =>
                  setActivePopover((prev) => (prev === "zone" ? null : "zone"))
                }
                className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer text-left ${
                  activePopover === "zone" || selectedZones.length > 0
                    ? "border-primary bg-primary/5 text-primary shadow-2xs"
                    : "border-border/80 bg-surface text-foreground hover:bg-surface-muted/50"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                  <span className="truncate">{zoneTriggerLabel}</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted transition-transform duration-150 ${
                    activePopover === "zone" ? "rotate-180 text-primary" : ""
                  }`}
                  aria-hidden
                />
              </button>

              {activePopover === "zone" && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  role="dialog"
                  aria-label="Seleccionar zonas"
                  className="absolute left-0 right-0 sm:right-auto sm:w-96 top-full mt-1.5 z-40 p-3 rounded-2xl bg-surface border border-border shadow-xl text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/50">
                    <span className="font-bold text-xs text-foreground">
                      Filtrar por zonas
                    </span>
                    <button
                      type="button"
                      onClick={() => setActivePopover(null)}
                      className="h-7 w-7 flex items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted cursor-pointer"
                      aria-label="Cerrar selector de zonas"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <ZoneMultiSelect
                    zonas={zones}
                    selectedIds={selectedZones}
                    onChange={setSelectedZones}
                    placeholder="Buscar entre todas las zonas..."
                  />
                </div>
              )}
            </div>

            {/* Due-date period selector */}
            <div data-route-popover className="relative w-full sm:flex-1 sm:min-w-[180px]">
              <button
                type="button"
                aria-label="Filtrar por período de vencimiento"
                aria-expanded={activePopover === "period"}
                aria-haspopup="listbox"
                onClick={() =>
                  setActivePopover((prev) => (prev === "period" ? null : "period"))
                }
                className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer text-left ${
                  activePopover === "period" || duePeriod !== "all"
                    ? "border-primary bg-primary/5 text-primary shadow-2xs"
                    : "border-border/80 bg-surface text-foreground hover:bg-surface-muted/50"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  <CalendarDays className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                  <span className="truncate">{selectedPeriodLabel}</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted transition-transform duration-150 ${
                    activePopover === "period" ? "rotate-180 text-primary" : ""
                  }`}
                  aria-hidden
                />
              </button>

              {activePopover === "period" && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  role="listbox"
                  aria-label="Seleccionar período de vencimiento"
                  className="absolute left-0 right-0 sm:right-auto sm:w-64 top-full mt-1.5 z-40 p-1.5 rounded-2xl bg-surface border border-border shadow-xl text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
                >
                  {DUE_PERIOD_OPTIONS.map((option) => {
                    const isSelected = duePeriod === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setDuePeriod(option.id);
                          setActivePopover(null);
                        }}
                        className={`flex w-full min-h-[40px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-primary/10 text-primary font-semibold"
                            : "text-foreground hover:bg-surface-muted"
                        }`}
                      >
                        <span>{option.label}</span>
                        {isSelected ? <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden /> : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sort selector */}
            <div data-route-popover className="relative w-full sm:flex-1 sm:min-w-[180px]">
              <button
                type="button"
                aria-label="Ordenar hoja de ruta"
                aria-expanded={activePopover === "sort"}
                aria-haspopup="listbox"
                onClick={() =>
                  setActivePopover((prev) => (prev === "sort" ? null : "sort"))
                }
                className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer text-left ${
                  activePopover === "sort"
                    ? "border-primary bg-primary/5 text-primary shadow-2xs"
                    : "border-border/80 bg-surface text-foreground hover:bg-surface-muted/50"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                  <span className="truncate">{selectedSortLabel}</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted transition-transform duration-150 ${
                    activePopover === "sort" ? "rotate-180 text-primary" : ""
                  }`}
                  aria-hidden
                />
              </button>

              {activePopover === "sort" && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  role="listbox"
                  aria-label="Ordenar clientes en la hoja de ruta"
                  className="absolute left-0 right-0 sm:right-auto sm:w-64 top-full mt-1.5 z-40 p-1.5 rounded-2xl bg-surface border border-border shadow-xl text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
                >
                  {SORT_OPTIONS.map((option) => {
                    const isSelected = sortBy === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSortBy(option.id);
                          setActivePopover(null);
                        }}
                        className={`flex w-full min-h-[40px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-primary/10 text-primary font-semibold"
                            : "text-foreground hover:bg-surface-muted"
                        }`}
                      >
                        <span>{option.label}</span>
                        {isSelected ? <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden /> : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:ml-auto w-full sm:w-auto">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handlePrint}
              className="min-h-[44px] w-full sm:w-auto gap-1.5 font-semibold"
            >
              <Printer className="h-4 w-4" aria-hidden />
              Imprimir / Guardar PDF
            </Button>
          </div>

          {/* Secondary contextual controls: custom date range & include prior overdue */}
          {(duePeriod === "custom" || showIncludePriorToggle) && (
            <div className="w-full flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 pt-2.5 border-t border-border/60">
              {duePeriod === "custom" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full sm:w-auto">
                  <label className="flex items-center gap-2 text-xs font-medium text-muted">
                    <span className="shrink-0">Desde</span>
                    <input
                      type="date"
                      aria-label="Vencimiento desde"
                      value={dueFrom}
                      onChange={(e) => setDueFrom(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-border/80 bg-surface px-3 py-1.5 text-xs font-medium text-foreground font-mono tabular-nums focus:border-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-muted">
                    <span className="shrink-0">Hasta</span>
                    <input
                      type="date"
                      aria-label="Vencimiento hasta"
                      value={dueTo}
                      onChange={(e) => setDueTo(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-border/80 bg-surface px-3 py-1.5 text-xs font-medium text-foreground font-mono tabular-nums focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>
              )}

              {showIncludePriorToggle && (
                <label className="inline-flex cursor-pointer items-center gap-2 min-h-[44px] px-1 text-xs font-medium text-foreground select-none">
                  <input
                    type="checkbox"
                    checked={includePriorOverdue}
                    onChange={(e) => setIncludePriorOverdue(e.target.checked)}
                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                  />
                  Incluir vencidos anteriores
                </label>
              )}
            </div>
          )}
        </div>

        {/* Printable Route Sheet Document */}
        <div
          id="printable-route-sheet"
          className="printable-sheet flex flex-col gap-3 rounded-2xl border border-border/80 bg-surface-muted/30 p-3 sm:p-4 text-foreground print:border-none print:bg-surface print:p-0"
        >
          {/* Consolidated Editorial Header Card */}
          <div className="rounded-2xl border border-border/80 bg-surface p-3.5 sm:p-4 shadow-card flex flex-col gap-3 print:border-black print:shadow-none">
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <BrandIcon size="xs" printMonochrome />
                <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold tracking-wider text-primary">
                  Briannoel C.A.
                </span>
                <span className="text-xs text-muted">Venta y Distribución en Ruta</span>
              </div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                Hoja de Ruta — Cartera de Cobro
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                <span>
                  <strong className="text-foreground">Fecha:</strong>{" "}
                  <span className="font-mono tabular-nums">{new Date().toLocaleDateString("es-VE")}</span>
                </span>
                <span>
                  <strong className="text-foreground">Tasa:</strong>{" "}
                  <span className="font-mono tabular-nums">{formatVes(pdfData.summary.tasaBcv)}/USD</span>
                </span>
                {pdfData.summary.periodoLabel ? (
                  <span>
                    <strong className="text-foreground">Período:</strong> {pdfData.summary.periodoLabel}
                  </span>
                ) : null}
                {pdfData.summary.cobradorNombre ? (
                  <span>
                    <strong className="text-foreground">Cobrador:</strong> {pdfData.summary.cobradorNombre}
                  </span>
                ) : null}
                {pdfData.summary.zonaNombre ? (
                  <span>
                    <strong className="text-foreground">Zonas:</strong> {pdfData.summary.zonaNombre}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Balanced 3-column metrics strip */}
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border/50 text-xs">
              <div className="min-w-0">
                <span className="block text-xs font-medium text-muted">Clientes</span>
                <span className="mt-0.5 block text-base sm:text-lg font-extrabold text-foreground font-mono tabular-nums">
                  {pdfData.summary.totalClientes}
                </span>
              </div>
              <div className="min-w-0">
                <span className="block text-xs font-medium text-muted">Pedidos</span>
                <span className="mt-0.5 block text-base sm:text-lg font-extrabold text-foreground font-mono tabular-nums">
                  {pdfData.summary.totalPedidos}
                </span>
              </div>
              <div className="min-w-0 text-right">
                <span className="block text-xs font-semibold text-primary">Total Exigible</span>
                <span className="mt-0.5 block text-base sm:text-lg font-extrabold text-primary font-mono tabular-nums truncate">
                  {formatUsd(pdfData.summary.deudaTotalUsd)}
                </span>
              </div>
            </div>
          </div>

          {/* Empty state if no customers */}
          {pdfData.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-muted">
              <FileText className="h-10 w-10 stroke-1 text-muted/60 mb-2" aria-hidden />
              <p className="text-sm font-medium">No hay cobros pendientes para el filtro seleccionado.</p>
            </div>
          ) : (
            <>
              {/* Mobile cards view */}
              <div className="flex flex-col gap-2.5 md:hidden print:hidden">
              {pdfData.items.map((client, idx) => {
                const isSingleOrder = client.pedidos.length === 1;
                return (
                  <div
                    key={client.clienteId}
                    className="route-client-card rounded-2xl border border-border/80 bg-surface p-3.5 sm:p-4 text-xs shadow-card break-inside-avoid print:border-black print:text-black print:shadow-none flex flex-col gap-2.5"
                  >
                    {/* Client header + Exigible (PaymentCard editorial anatomy) */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-bold text-surface print:bg-black print:text-surface mt-0.5 font-mono tabular-nums">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h2 className="text-sm sm:text-base font-bold tracking-tight text-foreground print:text-black leading-snug">
                            {client.clienteNombre}
                          </h2>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-surface-muted/80 border border-border/60 px-2 py-0.5 text-xs font-medium text-muted print:border-black">
                              {client.zonaNombre}
                            </span>
                            <span className="font-mono text-xs text-muted print:text-black">
                              {client.clienteCedula}
                            </span>
                            <a
                              href={`tel:${client.clienteTelefono}`}
                              className="no-print inline-flex items-center gap-1 rounded-full bg-primary-soft/70 px-2 py-0.5 text-xs font-semibold text-primary hover:bg-primary-soft transition-colors font-mono tabular-nums"
                            >
                              <Phone className="h-3 w-3" aria-hidden />
                              {client.clienteTelefono}
                            </a>
                            <span className="print:inline hidden font-mono text-xs">
                              · {client.clienteTelefono}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted print:text-black leading-snug">
                            {client.clienteDireccion}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="block text-xs font-semibold text-muted print:text-black">
                          Exigible
                        </span>
                        <strong className="block text-base sm:text-lg font-extrabold text-foreground font-mono tabular-nums print:text-black leading-tight">
                          {formatUsd(client.totalDeudaUsd)}
                        </strong>
                      </div>
                    </div>

                    {/* Orders section */}
                    <div className="pt-2.5 border-t border-border/50 flex flex-col gap-2">
                      {isSingleOrder ? (
                        (() => {
                          const order = client.pedidos[0];
                          return (
                            <div className="flex flex-col gap-1 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono font-bold text-foreground">
                                    Pedido #{order.codigoCorto}
                                  </span>
                                  {order.esVencido ? (
                                    <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger border border-danger-border print:border-black print:text-black">
                                      Vencido +{order.diasMora}d
                                    </span>
                                  ) : (
                                    <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success border border-success-border print:border-black print:text-black">
                                      Al día
                                    </span>
                                  )}
                                  <span className="text-muted font-mono tabular-nums">
                                    Ent: {order.fechaEntrega ? formatDate(order.fechaEntrega) : "—"} · Vence:{" "}
                                    <strong className="text-foreground">{formatDate(order.fechaVencimiento)}</strong>
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 text-xs text-muted font-mono tabular-nums">
                                  <span>Fact: <strong className="text-foreground">{formatUsd(order.montoTotalUsd)}</strong></span>
                                  <span>·</span>
                                  <span>Abon: <strong className="text-foreground">{formatUsd(order.montoPagadoUsd)}</strong></span>
                                </div>
                              </div>
                              {order.cobros.length > 0 ? (
                                <p className="text-xs text-muted print:text-black leading-snug">
                                  <strong className="text-foreground print:text-black">Abonos ({order.cobros.length}):</strong>{" "}
                                  {order.cobros.map((c, cIdx) => (
                                    <span key={c.id}>
                                      {cIdx > 0 ? " · " : ""}
                                      <strong>{formatDate(c.fechaCobro)}</strong> {formatUsd(c.montoUsd)} ({c.metodoPagoLabel}
                                      {c.numeroTransaccion ? ` #${c.numeroTransaccion}` : ""}{" "}
                                      <span className={c.verificado ? "font-bold text-success print:text-black" : "font-bold text-warning print:text-black"}>
                                        {c.verificado ? "✓" : "Pend"}
                                      </span>)
                                    </span>
                                  ))}
                                </p>
                              ) : null}
                            </div>
                          );
                        })()
                      ) : (
                        client.pedidos.map((order) => (
                          <div
                            key={order.pedidoId}
                            className="flex flex-col gap-1 rounded-xl border border-border/60 bg-surface-muted/35 px-2.5 py-2 print:border print:bg-surface"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono font-bold text-foreground">
                                  Pedido #{order.codigoCorto}
                                </span>
                                {order.esVencido ? (
                                  <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger border border-danger-border print:border-black print:text-black">
                                    Vencido +{order.diasMora}d
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success border border-success-border print:border-black print:text-black">
                                    Al día
                                  </span>
                                )}
                                <span className="text-muted font-mono tabular-nums">
                                  Ent: {order.fechaEntrega ? formatDate(order.fechaEntrega) : "—"} · Vence:{" "}
                                  <strong className="text-foreground">{formatDate(order.fechaVencimiento)}</strong>
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted font-mono tabular-nums">
                                <span>Fact: <strong className="text-foreground">{formatUsd(order.montoTotalUsd)}</strong></span>
                                <span>·</span>
                                <span>Abon: <strong className="text-foreground">{formatUsd(order.montoPagadoUsd)}</strong></span>
                                <span>·</span>
                                <span>Resta: <strong className="text-danger font-bold">{formatUsd(order.saldoPendienteUsd)}</strong></span>
                              </div>
                            </div>
                            {order.cobros.length > 0 ? (
                              <p className="text-xs text-muted print:text-black leading-snug">
                                <strong className="text-foreground print:text-black">Abonos ({order.cobros.length}):</strong>{" "}
                                {order.cobros.map((c, cIdx) => (
                                  <span key={c.id}>
                                    {cIdx > 0 ? " · " : ""}
                                    <strong>{formatDate(c.fechaCobro)}</strong> {formatUsd(c.montoUsd)} ({c.metodoPagoLabel}
                                    {c.numeroTransaccion ? ` #${c.numeroTransaccion}` : ""}{" "}
                                    <span className={c.verificado ? "font-bold text-success print:text-black" : "font-bold text-warning print:text-black"}>
                                      {c.verificado ? "✓" : "Pend"}
                                    </span>)
                                  </span>
                                ))}
                              </p>
                            ) : null}
                          </div>
                        ))
                      )}
                    </div>

                    {/* Clean 2-line Field Slip */}
                    <div className="pt-2 border-t border-dashed border-border/80 flex flex-col gap-1.5 text-xs print:border-black">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-bold uppercase tracking-wider text-foreground print:text-black">
                          Visita:
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-3 w-3 rounded-sm border border-foreground/60 print:border-black inline-block" />
                          Total
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-3 w-3 rounded-sm border border-foreground/60 print:border-black inline-block" />
                          Parcial
                        </span>
                        <span className="text-border-strong">|</span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-3 w-3 rounded-sm border border-foreground/60 print:border-black inline-block" />
                          Ausente
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-3 w-3 rounded-sm border border-foreground/60 print:border-black inline-block" />
                          Sin fondos
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-3 w-3 rounded-sm border border-foreground/60 print:border-black inline-block" />
                          Reagendado
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-muted print:text-black">
                        <span><strong className="text-foreground print:text-black">Recibido:</strong> $_____ / Bs_____</span>
                        <span><strong className="text-foreground print:text-black">Método:</strong> [ ] Efec $ [ ] Bs [ ] PM [ ] Transf</span>
                        <span><strong className="text-foreground print:text-black">Ref:</strong> _________</span>
                        <span><strong className="text-foreground print:text-black">Firma:</strong> ____________</span>
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>

              {/* Desktop & Print compact Ledger Table (15-20+ clients per US Letter page) */}
              <div className="hidden md:block print:block overflow-x-auto rounded-2xl border border-border/80 bg-surface shadow-card print:border-black print:shadow-none">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-surface-muted/70 text-left text-xs font-bold uppercase tracking-wider text-muted print:text-black">
                      <th className="px-3 py-2 w-[34%]"># / Cliente y Dirección</th>
                      <th className="px-3 py-2 w-[23%]">Pedido</th>
                      <th className="px-3 py-2 w-[15%] text-right">Exigible</th>
                      <th className="px-3 py-2 w-[28%]">Cobro en campo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {pdfData.items.map((client, idx) => {
                      const totalPaid = client.pedidos.reduce((sum, p) => sum + p.montoPagadoUsd, 0);
                      return (
                        <tr
                          key={client.clienteId}
                          className="break-inside-avoid even:bg-surface-muted/25 align-top print:text-black"
                        >
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-bold text-surface font-mono tabular-nums print:bg-black">
                                {idx + 1}
                              </span>
                              <span className="font-bold text-foreground print:text-black">
                                {client.clienteNombre}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-muted font-medium">
                              {client.zonaNombre} · {client.clienteTelefono}
                            </p>
                            <p className="text-xs text-muted/90 leading-snug">
                              {client.clienteDireccion}
                            </p>
                          </td>

                          <td className="px-3 py-2">
                            <div className="flex flex-col gap-1">
                              {client.pedidos.map((order) => (
                                <div key={order.pedidoId} className="flex flex-col gap-0.5">
                                  <div className="flex flex-wrap items-center gap-1">
                                    <span className="font-mono font-bold text-foreground">
                                      #{order.codigoCorto}
                                    </span>
                                    {order.esVencido ? (
                                      <span className="rounded-full bg-danger-soft px-1.5 py-0.5 text-xs font-semibold text-danger border border-danger-border">
                                        Venc +{order.diasMora}d
                                      </span>
                                    ) : (
                                      <span className="rounded-full bg-success-soft px-1.5 py-0.5 text-xs font-semibold text-success border border-success-border">
                                        Al día
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-xs text-muted font-mono tabular-nums">
                                    Vence {formatDate(order.fechaVencimiento)}
                                    {client.pedidos.length > 1 ? ` · ${formatUsd(order.saldoPendienteUsd)}` : ""}
                                  </span>
                                  {order.cobros.length > 0 && (
                                    <span className="text-xs text-muted">
                                      Abonos ({order.cobros.length}):{" "}
                                      {order.cobros.map((c) => `${formatDate(c.fechaCobro)} ${formatUsd(c.montoUsd)}`).join(" · ")}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </td>

                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <div className="font-mono font-extrabold text-sm text-foreground tabular-nums">
                              {formatUsd(client.totalDeudaUsd)}
                            </div>
                            {totalPaid > 0 && (
                              <div className="font-mono text-xs font-semibold text-success tabular-nums">
                                Abon: {formatUsd(totalPaid)}
                              </div>
                            )}
                          </td>

                          <td className="px-3 py-2 border-l border-dashed border-border/80">
                            <div className="flex justify-between gap-2 text-xs text-muted mb-1">
                              <span>Monto: ________</span>
                              <span>Ref: ________</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                              <span>[ ] $</span>
                              <span>[ ] Bs</span>
                              <span>[ ] PM</span>
                              <span>[ ] Trf</span>
                              <span className="text-border-strong">|</span>
                              <span>[ ] Aus</span>
                              <span>[ ] Reag</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Document Footer */}
          <div className="mt-4 pt-3 border-t border-border flex justify-between items-center text-xs text-muted print:text-black">
            <span>Briannoel ERP — Hoja de Cartera y Ruta para Cobranza de Campo</span>
            <span>Generado: {new Date().toLocaleTimeString("es-VE")}</span>
          </div>
        </div>

        {/* Modal footer buttons */}
        <div className="no-print flex justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
          <Button type="button" variant="primary" onClick={handlePrint} className="gap-1.5 font-semibold">
            <Printer className="h-4 w-4" aria-hidden />
            Imprimir / Guardar PDF
          </Button>
        </div>
      </div>
    </Modal>
  );
}
