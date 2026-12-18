"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  CalendarDays,
  Check,
  ChevronDown,
  Download,
  MapPin,
  Printer,
  UserCheck,
  X,
} from "lucide-react";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SearchableListPopover } from "@/components/ui/searchable-list-popover";
import { ZoneMultiSelect } from "@/components/ui/zone-multi-select";
import { RouteSheetPreviewList } from "@/components/payments/route-sheet-preview-list";
import { recordExportAudit } from "@/lib/security/export-audit";
import {
  buildPortfolioPdfData,
  generateRouteSheetCsv,
  generateRouteSheetHtml,
  generateRouteSheetHtmlAsync,
  indexPaymentsByOrder,
  type PortfolioPdfData,
  type RouteDuePeriod,
  type RouteSortBy,
} from "@/lib/domain/portfolio-pdf";
import { formatUsd, formatVes } from "@/lib/utils/format";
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
  const [duePeriod, setDuePeriod] = useState<RouteDuePeriod>("this_week");
  const [dueFrom, setDueFrom] = useState<string>("");
  const [dueTo, setDueTo] = useState<string>("");
  const [includePriorOverdue, setIncludePriorOverdue] = useState<boolean>(true);
  const [includePaymentHistory, setIncludePaymentHistory] = useState<boolean>(true);
  const [sortBy, setSortBy] = useState<RouteSortBy>("due_date");
  const [activePopover, setActivePopover] = useState<
    "collector" | "zone" | "period" | "sort" | null
  >(null);
  const [collectorSearch, setCollectorSearch] = useState<string>("");
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [isPendingFilter, startFilterTransition] = useTransition();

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

  // Pre-index payments by orderId ONCE when payments array changes
  const paymentsByOrder = useMemo(
    () => (open ? indexPaymentsByOrder(payments) : new Map<string, Payment[]>()),
    [open, payments],
  );

  // Build report data only while modal is open
  const pdfData: PortfolioPdfData = useMemo(() => {
    if (!open) {
      return {
        summary: {
          totalClientes: 0,
          totalPedidos: 0,
          deudaTotalUsd: 0,
          deudaTotalVes: 0,
          deudaVencidaUsd: 0,
          deudaVencidaVes: 0,
          deudaPorVencerUsd: 0,
          deudaPorVencerVes: 0,
          tasaBcv: currentExchangeRate,
          fechaGeneracion: "",
        },
        items: [],
      };
    }
    return buildPortfolioPdfData({
      orders,
      customers,
      zones,
      preIndexedPayments: paymentsByOrder,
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
    open,
    orders,
    customers,
    zones,
    paymentsByOrder,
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

  const printHtmlInIframe = (html: string) => {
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
  };

  const handlePrint = () => {
    if (typeof window === "undefined" || isPrinting) return;
    const htmlOptions = {
      includePaymentHistory,
      maxPaymentsPerOrder: 3,
    };

    void recordExportAudit({
      exportType: "hoja_de_ruta_cartera",
      format: "pdf",
      recordCount: pdfData.items.length,
      filters: {
        includePaymentHistory,
        duePeriod,
        sortBy,
      },
    });

    if (pdfData.items.length < 60) {
      try {
        printHtmlInIframe(generateRouteSheetHtml(pdfData, htmlOptions));
      } catch {
        window.print();
      }
      return;
    }

    setIsPrinting(true);
    void (async () => {
      try {
        const html = await generateRouteSheetHtmlAsync(pdfData, htmlOptions);
        printHtmlInIframe(html);
      } catch {
        window.print();
      } finally {
        setIsPrinting(false);
      }
    })();
  };

  const handleExportCsv = () => {
    if (typeof window === "undefined" || pdfData.items.length === 0) return;
    void recordExportAudit({
      exportType: "hoja_de_ruta_cartera",
      format: "csv",
      recordCount: pdfData.items.length,
      filters: {
        duePeriod,
        sortBy,
      },
    });
    const csv = generateRouteSheetCsv(pdfData);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hoja-de-ruta-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
                      setActivePopover(null);
                      startFilterTransition(() => setSelectedCollector(id));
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
                    <span className="font-bold text-xs text-foreground">Filtrar por zonas</span>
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
                    onChange={(nextZones) =>
                      startFilterTransition(() => setSelectedZones(nextZones))
                    }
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
                          setActivePopover(null);
                          startFilterTransition(() => setDuePeriod(option.id));
                        }}
                        className={`flex w-full min-h-[40px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-primary/10 text-primary font-semibold"
                            : "text-foreground hover:bg-surface-muted"
                        }`}
                      >
                        <span>{option.label}</span>
                        {isSelected ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                        ) : null}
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
                          setActivePopover(null);
                          startFilterTransition(() => setSortBy(option.id));
                        }}
                        className={`flex w-full min-h-[40px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-primary/10 text-primary font-semibold"
                            : "text-foreground hover:bg-surface-muted"
                        }`}
                      >
                        <span>{option.label}</span>
                        {isSelected ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                        ) : null}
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
              variant="secondary"
              size="sm"
              onClick={handleExportCsv}
              disabled={pdfData.items.length === 0}
              className="min-h-[44px] flex-1 sm:flex-none gap-1.5 font-semibold"
            >
              <Download className="h-4 w-4" aria-hidden />
              CSV
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handlePrint}
              disabled={isPrinting || pdfData.items.length === 0}
              className="min-h-[44px] flex-1 sm:flex-none gap-1.5 font-semibold"
            >
              <Printer className="h-4 w-4" aria-hidden />
              {isPrinting ? "Generando…" : "Imprimir"}
            </Button>
          </div>

          {/* Secondary contextual controls */}
          <div className="w-full flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 pt-2.5 border-t border-border/60">
            {duePeriod === "custom" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full sm:w-auto">
                <label className="flex items-center gap-2 text-xs font-medium text-muted">
                  <span className="shrink-0">Desde</span>
                  <input
                    type="date"
                    aria-label="Vencimiento desde"
                    value={dueFrom}
                    onChange={(e) => {
                      const val = e.target.value;
                      startFilterTransition(() => setDueFrom(val));
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-border/80 bg-surface px-3 py-1.5 text-xs font-medium text-foreground font-mono tabular-nums focus:border-primary focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-muted">
                  <span className="shrink-0">Hasta</span>
                  <input
                    type="date"
                    aria-label="Vencimiento hasta"
                    value={dueTo}
                    onChange={(e) => {
                      const val = e.target.value;
                      startFilterTransition(() => setDueTo(val));
                    }}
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
                  onChange={(e) => {
                    const next = e.target.checked;
                    startFilterTransition(() => setIncludePriorOverdue(next));
                  }}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
                Incluir vencidos anteriores
              </label>
            )}

            <label className="inline-flex cursor-pointer items-center gap-2 min-h-[44px] px-1 text-xs font-medium text-foreground select-none">
              <input
                type="checkbox"
                checked={includePaymentHistory}
                onChange={(e) => setIncludePaymentHistory(e.target.checked)}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              Incluir detalle de abonos (últimos 3)
            </label>
          </div>
        </div>

        {/* Preventive warning for large PDF prints (> 150 clients) */}
        {pdfData.items.length > 150 ? (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning-soft/50 px-3.5 py-2.5 text-xs text-foreground">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-warning" aria-hidden />
              <span>
                Tienes <strong>{pdfData.items.length} clientes</strong> seleccionados. Para un PDF
                rápido te recomendamos filtrar por cobrador o zona, o descargar en{" "}
                <strong>CSV</strong>.
              </span>
            </span>
          </div>
        ) : null}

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
                  <span className="font-mono tabular-nums">
                    {new Date().toLocaleDateString("es-VE")}
                  </span>
                </span>
                <span>
                  <strong className="text-foreground">Tasa:</strong>{" "}
                  <span className="font-mono tabular-nums">
                    {formatVes(pdfData.summary.tasaBcv)}/USD
                  </span>
                </span>
                {pdfData.summary.periodoLabel ? (
                  <span>
                    <strong className="text-foreground">Período:</strong>{" "}
                    {pdfData.summary.periodoLabel}
                  </span>
                ) : null}
                {pdfData.summary.cobradorNombre ? (
                  <span>
                    <strong className="text-foreground">Cobrador:</strong>{" "}
                    {pdfData.summary.cobradorNombre}
                  </span>
                ) : null}
                {pdfData.summary.zonaNombre ? (
                  <span>
                    <strong className="text-foreground">Zonas:</strong> {pdfData.summary.zonaNombre}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Balanced 3-column metrics strip (always 100% of filtered totals) */}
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

          {/* Progressive memoized preview list */}
          <div className={isPendingFilter ? "opacity-60 transition-opacity" : ""}>
            <RouteSheetPreviewList
              items={pdfData.items}
              includePaymentHistory={includePaymentHistory}
              maxPaymentsPerOrder={3}
            />
          </div>

          {/* Document Footer */}
          <div className="mt-4 pt-3 border-t border-border flex justify-between items-center text-xs text-muted print:text-black">
            <span>Briannoel ERP — Hoja de Cartera y Ruta para Cobranza de Campo</span>
            <span>Generado: {new Date().toLocaleTimeString("es-VE")}</span>
          </div>
        </div>

        {/* Modal footer buttons */}
        <div className="no-print flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={handleExportCsv}
            disabled={pdfData.items.length === 0}
            className="gap-1.5 font-semibold"
          >
            <Download className="h-4 w-4" aria-hidden />
            Exportar CSV
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handlePrint}
            disabled={isPrinting || pdfData.items.length === 0}
            className="gap-1.5 font-semibold"
          >
            <Printer className="h-4 w-4" aria-hidden />
            {isPrinting ? "Generando…" : "Imprimir"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
