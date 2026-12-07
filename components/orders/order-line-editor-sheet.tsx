"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Package, Tag, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CompactFieldRow } from "@/components/ui/compact-field-row";
import { HeroAmountDisplay } from "@/components/ui/hero-amount-display";
import { NumericKeypad } from "@/components/ui/numeric-keypad";
import {
  SearchableListPopover,
  type SearchableOption,
} from "@/components/ui/searchable-list-popover";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { Stepper } from "@/components/ui/stepper";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { cn } from "@/lib/utils/cn";
import type { OrderLineDraft } from "@/lib/hooks/use-new-order";
import type { Product, SaleType } from "@/types";

export interface OrderLineEditorSheetProps {
  open: boolean;
  mode: "add" | "edit";
  products: Product[];
  saleType: SaleType;
  canEditPrice: boolean;
  canDelete: boolean;
  initialLine?: OrderLineDraft | null;
  onSave: (draft: Omit<OrderLineDraft, "id">) => void;
  onDelete?: () => void;
  onClose: () => void;
}

type KeypadTarget = "price" | "quantity";

interface OrderLineEditorBodyProps {
  mode: "add" | "edit";
  products: Product[];
  saleType: SaleType;
  canEditPrice: boolean;
  initialLine?: OrderLineDraft | null;
  onSave: (draft: Omit<OrderLineDraft, "id">) => void;
}

function getBasePrice(product: Product | undefined, saleType: SaleType): string {
  if (!product) return "2";
  return String(saleType === "contado" ? product.precio_base_contado : product.precio_base_credito);
}

function applyKeypadDigit(
  current: string,
  digit: string,
  allowDecimal: boolean,
  replaceAll: boolean,
  maxDecimals = 4,
): string {
  if (digit === ",") {
    if (!allowDecimal) return current;
    if (replaceAll) return "0.";
    if (current.includes(".") || current.includes(",")) return current;
    return current ? `${current}.` : "0.";
  }
  if (digit === "00") {
    if (replaceAll || !current || current === "0") return "0";
    if (allowDecimal && current.includes(".")) {
      const decLen = current.split(".")[1]?.length ?? 0;
      if (decLen >= maxDecimals) return current;
      const room = maxDecimals - decLen;
      return `${current}${"00".slice(0, room)}`;
    }
    return `${current}00`;
  }
  if (replaceAll || current === "0") {
    return digit;
  }
  if (allowDecimal && current.includes(".")) {
    const decLen = current.split(".")[1]?.length ?? 0;
    if (decLen >= maxDecimals) return current;
  }
  return `${current}${digit}`;
}

const QUANTITY_PRESETS = [1, 5, 10, 20] as const;

function OrderLineEditorBody({
  mode,
  products,
  saleType,
  canEditPrice,
  initialLine,
  onSave,
}: OrderLineEditorBodyProps) {
  const { currencyRef, convertRef, formatRef, formatWithEquivalent } = useCurrencyRef();
  const refSymbol = currencyRef === "EUR" ? "€" : "$";

  const defaultProduct =
    (initialLine?.productoId && products.find((p) => p.id === initialLine.productoId)) ||
    products[0];

  const [productoId, setProductoId] = useState(defaultProduct?.id ?? "");
  const [cantidad, setCantidad] = useState(initialLine?.cantidad || "1");
  const [precioUnitario, setPrecioUnitario] = useState(
    initialLine?.precioUnitario || getBasePrice(defaultProduct, saleType),
  );
  const [keypadTarget, setKeypadTarget] = useState<KeypadTarget>(
    canEditPrice ? "price" : "quantity",
  );
  const [replaceNextDigit, setReplaceNextDigit] = useState(true);
  const [showProductPopover, setShowProductPopover] = useState(false);
  const [showQuantityPopover, setShowQuantityPopover] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const productBoxRef = useRef<HTMLDivElement>(null);
  const quantityBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showProductPopover && !showQuantityPopover) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (showProductPopover && productBoxRef.current && !productBoxRef.current.contains(target)) {
        setShowProductPopover(false);
      }
      if (showQuantityPopover && quantityBoxRef.current && !quantityBoxRef.current.contains(target)) {
        setShowQuantityPopover(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [showProductPopover, showQuantityPopover]);

  const sortedProductOptions = useMemo<SearchableOption[]>(
    () =>
      [...products]
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }))
        .map((p) => ({ id: p.id, label: p.nombre })),
    [products],
  );

  const selectedProduct = products.find((p) => p.id === productoId);
  const selectedProductName = selectedProduct?.nombre ?? "Seleccionar producto";

  const qtyNum = Number(cantidad.replace(",", ".")) || 0;
  const priceNum = Number(precioUnitario.replace(",", ".")) || 0;
  const catalogDefaultPriceStr = getBasePrice(selectedProduct, saleType);
  const catalogDefaultPriceNum = Number(catalogDefaultPriceStr) || 0;
  const isCustomPrice = Math.abs(priceNum - catalogDefaultPriceNum) > 0.00005;
  const subtotalUsd = qtyNum * priceNum;
  const subtotalRef = convertRef(subtotalUsd);
  const subtotalFormatted = formatWithEquivalent(subtotalUsd);
  const unitPriceTyping =
    keypadTarget === "price" &&
    !replaceNextDigit &&
    (precioUnitario.endsWith(".") || precioUnitario === "" || /\.\d*0$/.test(precioUnitario));
  const unitPriceChipLabel = unitPriceTyping
    ? `${refSymbol}${precioUnitario.replace(".", ",") || "0"}`
    : formatRef(priceNum, 4);

  const switchTarget = (nextTarget: KeypadTarget) => {
    if (nextTarget === "price" && !canEditPrice) return;
    setKeypadTarget(nextTarget);
    setReplaceNextDigit(true);
    setError(null);
  };

  const handleDigit = (digit: string) => {
    setError(null);
    if (showQuantityPopover) setShowQuantityPopover(false);
    if (keypadTarget === "price" && canEditPrice) {
      setPrecioUnitario((prev) => applyKeypadDigit(prev, digit, true, replaceNextDigit, 4));
    } else {
      setCantidad((prev) => applyKeypadDigit(prev, digit, false, replaceNextDigit));
    }
    setReplaceNextDigit(false);
  };

  const handleBackspace = () => {
    setError(null);
    if (showQuantityPopover) setShowQuantityPopover(false);
    setReplaceNextDigit(false);
    if (keypadTarget === "price" && canEditPrice) {
      setPrecioUnitario((prev) => prev.slice(0, -1));
    } else {
      setCantidad((prev) => prev.slice(0, -1));
    }
  };

  const handleClear = () => {
    setError(null);
    if (showQuantityPopover) setShowQuantityPopover(false);
    setReplaceNextDigit(false);
    if (keypadTarget === "price" && canEditPrice) {
      setPrecioUnitario("");
    } else {
      setCantidad("");
    }
  };

  const handleResetPriceToCatalog = () => {
    setPrecioUnitario(catalogDefaultPriceStr);
    setReplaceNextDigit(true);
    setError(null);
  };

  const handleSelectProduct = (nextProdId: string) => {
    setProductoId(nextProdId);
    const nextProduct = products.find((p) => p.id === nextProdId);
    if (nextProduct) {
      setPrecioUnitario(getBasePrice(nextProduct, saleType));
      setReplaceNextDigit(true);
    }
    setShowProductPopover(false);
    setError(null);
  };

  const handleConfirm = () => {
    if (!productoId) {
      setError("Elige un producto.");
      return;
    }
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setError("La cantidad debe ser mayor a cero.");
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setError("El precio unitario debe ser mayor a cero.");
      return;
    }

    const roundedUnitPrice = Math.round(priceNum * 10000) / 10000;
    onSave({
      productoId,
      cantidad: String(Math.max(1, Math.round(qtyNum))),
      precioUnitario: String(roundedUnitPrice),
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Hero always highlights line total (unit price × quantity) */}
      <button
        type="button"
        onClick={() => {
          switchTarget(canEditPrice ? "price" : "quantity");
          setShowQuantityPopover(false);
        }}
        aria-label={`Total del renglón: ${subtotalFormatted.principal}`}
        className="w-full rounded-2xl py-1 transition-colors hover:bg-surface-muted/40 cursor-pointer select-none"
      >
        <HeroAmountDisplay
          size="compact"
          currencySymbol={refSymbol}
          amount={subtotalRef}
          subtitle={
            <span className="inline-flex flex-wrap items-center justify-center gap-1">
              <strong className="text-foreground">
                {qtyNum} {qtyNum === 1 ? "unidad" : "unidades"} × {unitPriceChipLabel} c/u
              </strong>
              {subtotalFormatted.ves ? (
                <span className="text-muted">{subtotalFormatted.ves}</span>
              ) : null}
            </span>
          }
        />
      </button>

      {/* Product selector opening alphabetical SearchableListPopover */}
      <div ref={productBoxRef} className="relative w-full">
        <CompactFieldRow
          label="Producto"
          icon={<Package className="h-4 w-4 text-primary" />}
          onClick={() => {
            setProductSearch("");
            setShowQuantityPopover(false);
            setShowProductPopover((prev) => !prev);
          }}
        >
          <span className="inline-flex items-center gap-1.5 font-bold text-foreground min-w-0">
            <span className="truncate">{selectedProductName}</span>
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                showProductPopover && "rotate-180 text-primary",
              )}
              aria-hidden="true"
            />
          </span>
        </CompactFieldRow>

        {showProductPopover ? (
          <SearchableListPopover
            title="Seleccionar producto"
            closeAriaLabel="Cerrar selector de producto"
            listboxAriaLabel="Lista de productos"
            searchPlaceholder="Buscar producto…"
            searchAriaLabel="Buscar producto"
            searchValue={productSearch}
            onSearchChange={setProductSearch}
            options={sortedProductOptions}
            selectedId={productoId}
            emptyLabel="No se encontraron productos"
            onSelect={handleSelectProduct}
            onClose={() => setShowProductPopover(false)}
            className="left-0 right-0 sm:w-full"
          />
        ) : null}
      </div>

      {/* Single horizontal scrollable row of chips + editable Quantity Popover */}
      <div ref={quantityBoxRef} className="relative w-full">
        <div
          role="toolbar"
          aria-label="Atributos de producto"
          className="scroll-fade-x flex items-center gap-2 py-0.5 select-none"
        >
          {canEditPrice ? (
            <div
              className={cn(
                "inline-flex min-h-[44px] shrink-0 items-center rounded-full border transition-all",
                keypadTarget === "price"
                  ? "bg-primary-soft text-primary border-primary/40 shadow-2xs"
                  : "bg-surface text-foreground border-border/70 hover:bg-surface-muted",
              )}
            >
              <button
                type="button"
                id="pedido-precio-chip"
                onClick={() => {
                  switchTarget("price");
                  setShowQuantityPopover(false);
                }}
                aria-pressed={keypadTarget === "price"}
                className={cn(
                  "inline-flex min-h-[44px] whitespace-nowrap items-center gap-1.5 py-1.5 text-xs font-bold font-mono tabular-nums cursor-pointer active:scale-95",
                  isCustomPrice ? "pl-3.5 pr-1" : "px-3.5",
                )}
              >
                <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{unitPriceChipLabel} c/u</span>
              </button>
              {isCustomPrice ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  id="pedido-precio-reset"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleResetPriceToCatalog();
                  }}
                  aria-label="Restaurar precio del catálogo"
                  title="Restaurar precio del catálogo"
                  className="min-h-[44px] min-w-[44px] p-0 shrink-0 rounded-full text-muted hover:bg-primary/15 hover:text-primary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          ) : (
            <span className="inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold font-mono tabular-nums bg-surface-muted text-muted border border-border/60">
              <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{unitPriceChipLabel} c/u</span>
            </span>
          )}

          <button
            type="button"
            id="pedido-cantidad-chip"
            onClick={() => {
              setShowProductPopover(false);
              switchTarget("quantity");
              setShowQuantityPopover((prev) => !prev);
            }}
            aria-expanded={showQuantityPopover}
            aria-pressed={keypadTarget === "quantity"}
            aria-haspopup="dialog"
            className={cn(
              "inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold font-mono tabular-nums border transition-all cursor-pointer active:scale-95",
              showQuantityPopover || keypadTarget === "quantity"
                ? "bg-primary-soft text-primary border-primary/40 shadow-2xs"
                : "bg-surface text-foreground border-border/70 hover:bg-surface-muted",
            )}
          >
            <Package className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {qtyNum > 0 ? Math.round(qtyNum) : 0}{" "}
              {Math.round(qtyNum) === 1 ? "unidad" : "unidades"}
            </span>
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 shrink-0 transition-transform duration-150",
                showQuantityPopover && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>
        </div>

        {showQuantityPopover ? (
          <div
            role="dialog"
            aria-label="Modificar cantidad de unidades"
            onClick={(e) => e.stopPropagation()}
            className="absolute left-0 right-0 bottom-full mb-1.5 z-40 rounded-2xl border border-border bg-surface p-3 shadow-float text-xs text-foreground animate-in fade-in slide-in-from-bottom-1 duration-150 flex flex-col gap-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-xs text-muted uppercase tracking-wider">
                Cantidad de unidades
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowQuantityPopover(false)}
                aria-label="Cerrar selector de cantidad"
                className="min-h-[44px] min-w-[44px] p-0 -mr-2 -my-2 rounded-full text-muted hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="flex items-center justify-center">
              <Stepper
                size="sm"
                value={Math.max(1, Math.round(qtyNum) || 1)}
                min={1}
                onChange={(nextVal) => {
                  setCantidad(String(nextVal));
                  setError(null);
                }}
                ariaLabel="cantidad de unidades"
                editableInput={{
                  id: "pedido-cantidad",
                  rawValue: cantidad,
                  onRawChange: (raw) => {
                    setCantidad(raw);
                    setError(null);
                  },
                }}
              />
            </div>

            <div className="scroll-fade-x flex items-center gap-1.5 pt-0.5">
              {QUANTITY_PRESETS.map((preset) => {
                const isSelected = Math.round(qtyNum) === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setCantidad(String(preset));
                      setError(null);
                      setShowQuantityPopover(false);
                    }}
                    className={cn(
                      "inline-flex min-h-[44px] min-w-[48px] flex-1 items-center justify-center rounded-xl border px-2.5 text-xs font-bold font-mono tabular-nums transition-all cursor-pointer active:scale-95",
                      isSelected
                        ? "border-primary/40 bg-primary-soft text-primary"
                        : "border-border/70 bg-surface-muted/40 text-foreground hover:bg-surface-muted",
                    )}
                  >
                    {preset} {preset === 1 ? "ud." : "uds."}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {error ? <p className="text-xs font-semibold text-danger px-1">{error}</p> : null}

      <NumericKeypad
        onDigit={handleDigit}
        onBackspace={handleBackspace}
        onClear={handleClear}
        onSubmit={handleConfirm}
        submitLabel={mode === "add" ? "Agregar" : "Listo"}
      />
    </div>
  );
}

export function OrderLineEditorSheet({
  open,
  mode,
  products,
  saleType,
  canEditPrice,
  canDelete,
  initialLine,
  onSave,
  onDelete,
  onClose,
}: OrderLineEditorSheetProps) {
  return (
    <SheetDrawer
      open={open}
      onClose={onClose}
      title={mode === "add" ? "Agregar producto" : "Editar producto"}
      headerExtra={
        mode === "edit" && canDelete && onDelete ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onDelete();
              onClose();
            }}
            aria-label="Eliminar producto"
            title="Eliminar producto"
            className="min-h-[44px] min-w-[44px] p-0 rounded-full bg-danger-soft/60 text-danger hover:bg-danger-soft"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : null
      }
    >
      {open ? (
        <OrderLineEditorBody
          key={`${mode}-${initialLine?.id ?? "new"}`}
          mode={mode}
          products={products}
          saleType={saleType}
          canEditPrice={canEditPrice}
          initialLine={initialLine}
          onSave={onSave}
        />
      ) : null}
    </SheetDrawer>
  );
}
