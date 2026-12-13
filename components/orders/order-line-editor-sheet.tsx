"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Minus, Package, Plus, Tag, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NumericKeypad } from "@/components/ui/numeric-keypad";
import {
  SearchableListPopover,
  type SearchableOption,
} from "@/components/ui/searchable-list-popover";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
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

type KeypadTarget = "quantity" | "price";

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
  return String(
    saleType === "contado" ? product.precio_base_contado : product.precio_base_credito,
  );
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

const QUANTITY_PRESETS = [5, 10, 20, 50] as const;

function OrderLineEditorBody({
  mode,
  products,
  saleType,
  canEditPrice,
  initialLine,
  onSave,
}: OrderLineEditorBodyProps) {
  const { currencyRef, formatRef, formatWithEquivalent } = useCurrencyRef();
  const refSymbol = currencyRef === "EUR" ? "€" : "$";

  const defaultProduct =
    (initialLine?.productoId && products.find((p) => p.id === initialLine.productoId)) ||
    products[0];

  const [productoId, setProductoId] = useState(defaultProduct?.id ?? "");
  const [cantidad, setCantidad] = useState(initialLine?.cantidad || "1");
  const [precioUnitario, setPrecioUnitario] = useState(
    initialLine?.precioUnitario || getBasePrice(defaultProduct, saleType),
  );
  const [keypadTarget, setKeypadTarget] = useState<KeypadTarget>("quantity");
  const [replaceNextDigit, setReplaceNextDigit] = useState(true);
  const [showProductPopover, setShowProductPopover] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const productBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showProductPopover) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (productBoxRef.current && !productBoxRef.current.contains(target)) {
        setShowProductPopover(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [showProductPopover]);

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

  const handleStepQuantity = (delta: number) => {
    setError(null);
    setKeypadTarget("quantity");
    setReplaceNextDigit(true);
    const next = Math.max(1, Math.round(qtyNum) + delta);
    setCantidad(String(next));
  };

  const handleSelectPreset = (preset: number) => {
    setError(null);
    setKeypadTarget("quantity");
    setReplaceNextDigit(true);
    setCantidad(String(preset));
  };

  const handleDigit = (digit: string) => {
    setError(null);
    if (keypadTarget === "price" && canEditPrice) {
      setPrecioUnitario((prev) => applyKeypadDigit(prev, digit, true, replaceNextDigit, 4));
    } else {
      setCantidad((prev) => applyKeypadDigit(prev, digit, false, replaceNextDigit));
    }
    setReplaceNextDigit(false);
  };

  const handleBackspace = () => {
    setError(null);
    setReplaceNextDigit(false);
    if (keypadTarget === "price" && canEditPrice) {
      setPrecioUnitario((prev) => prev.slice(0, -1));
    } else {
      setCantidad((prev) => prev.slice(0, -1));
    }
  };

  const handleClear = () => {
    setError(null);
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

  const roundedQty = qtyNum > 0 ? Math.round(qtyNum) : 0;

  return (
    <div className="flex flex-col gap-3">
      {/* Adaptive Hero Display: reflects active keypad target (Quantity by default, or Unit Price) */}
      <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-surface-muted/45 border border-border/50 px-3 py-3 select-none">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          {keypadTarget === "price" ? "Precio unitario" : "Cantidad"}
        </span>

        {keypadTarget === "quantity" ? (
          <div className="flex items-center justify-center gap-4 w-full">
            <button
              type="button"
              onClick={() => handleStepQuantity(-1)}
              disabled={roundedQty <= 1}
              aria-label="Disminuir cantidad"
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-surface text-foreground hover:bg-surface-muted disabled:opacity-35 disabled:cursor-not-allowed active:scale-95 transition-all cursor-pointer after:absolute after:-inset-1.5 after:content-['']"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex items-baseline justify-center gap-1.5 min-w-[100px]">
              <span
                data-testid="hero-quantity-value"
                className="text-4xl font-bold font-mono tabular-nums tracking-tight text-foreground leading-none"
              >
                {cantidad === "" ? "0" : roundedQty}
              </span>
              <span className="text-xs font-medium text-muted">
                {roundedQty === 1 ? "ud." : "uds."}
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleStepQuantity(1)}
              aria-label="Aumentar cantidad"
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-surface text-foreground hover:bg-surface-muted active:scale-95 transition-all cursor-pointer after:absolute after:-inset-1.5 after:content-['']"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => switchTarget("quantity")}
            aria-label="Volver a editar cantidad"
            className="flex items-baseline justify-center gap-1.5 cursor-pointer hover:opacity-85 transition-opacity"
          >
            <span
              data-testid="hero-price-value"
              className="text-3xl sm:text-4xl font-bold font-mono tabular-nums tracking-tight text-primary leading-none"
            >
              {unitPriceChipLabel}
            </span>
            <span className="text-xs font-medium text-muted">c/u</span>
          </button>
        )}

        {/* Live Subtotal Line */}
        <div
          data-testid="line-editor-total"
          aria-label={`Total del renglón: ${subtotalFormatted.principal}`}
          className="flex flex-wrap items-center justify-center gap-1.5 text-xs pt-0.5"
        >
          <span className="text-muted">Total:</span>
          <strong className="font-mono font-bold tabular-nums text-foreground">
            {subtotalFormatted.principal}
          </strong>
          {subtotalFormatted.ves ? (
            <span className="font-mono tabular-nums text-muted">{subtotalFormatted.ves}</span>
          ) : null}
        </div>
      </div>

      {/* Lightweight Product Selector opening alphabetical SearchableListPopover */}
      <div ref={productBoxRef} className="relative w-full">
        <button
          type="button"
          onClick={() => {
            setProductSearch("");
            setShowProductPopover((prev) => !prev);
          }}
          aria-expanded={showProductPopover}
          aria-haspopup="listbox"
          className={cn(
            "flex h-11 w-full items-center justify-between gap-2 rounded-xl border bg-surface px-3 text-left transition-colors cursor-pointer",
            showProductPopover
              ? "border-primary ring-1 ring-primary"
              : "border-border/70 hover:border-border-strong",
          )}
        >
          <span className="inline-flex items-center gap-2 shrink-0 text-xs font-medium text-muted">
            <Package className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
            <span>Producto</span>
          </span>
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <span className="truncate text-xs sm:text-sm font-semibold text-foreground">
              {selectedProductName}
            </span>
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 shrink-0 text-muted transition-transform duration-150",
                showProductPopover && "rotate-180 text-primary",
              )}
              aria-hidden="true"
            />
          </span>
        </button>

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

      {/* Compact single-row bar: quick quantity presets + editable unit price pill */}
      <div
        role="toolbar"
        aria-label="Atributos de producto"
        className="scroll-fade-x flex items-center justify-between gap-1.5 py-0.5 select-none"
      >
        <div className="flex items-center gap-1.5 shrink-0">
          {QUANTITY_PRESETS.map((preset) => {
            const isSelected = keypadTarget === "quantity" && roundedQty === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                aria-label={`${preset} unidades`}
                aria-pressed={isSelected}
                className={cn(
                  "relative inline-flex h-8.5 min-w-10 items-center justify-center rounded-full border px-2.5 text-xs font-semibold font-mono tabular-nums transition-all cursor-pointer active:scale-95 after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-['']",
                  isSelected
                    ? "bg-primary-soft text-primary border-primary/40"
                    : "bg-surface text-foreground/85 border-border/70 hover:bg-surface-muted/70",
                )}
              >
                {preset}
              </button>
            );
          })}
        </div>

        {canEditPrice ? (
          <div
            className={cn(
              "inline-flex h-8.5 shrink-0 items-center rounded-full border transition-all",
              keypadTarget === "price"
                ? "bg-primary-soft text-primary border-primary/40"
                : "bg-surface text-foreground/85 border-border/70 hover:bg-surface-muted/70",
            )}
          >
            <button
              type="button"
              id="pedido-precio-chip"
              onClick={() => switchTarget(keypadTarget === "price" ? "quantity" : "price")}
              aria-pressed={keypadTarget === "price"}
              className={cn(
                "relative inline-flex h-8.5 whitespace-nowrap items-center gap-1.5 text-xs font-semibold font-mono tabular-nums cursor-pointer active:scale-95 after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-['']",
                isCustomPrice ? "pl-2.5 pr-1" : "px-2.5",
              )}
            >
              <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{unitPriceChipLabel} c/u</span>
            </button>
            {isCustomPrice ? (
              <button
                type="button"
                id="pedido-precio-reset"
                onClick={(e) => {
                  e.stopPropagation();
                  handleResetPriceToCatalog();
                }}
                aria-label="Restaurar precio del catálogo"
                title="Restaurar precio del catálogo"
                className="relative flex h-7 w-7 mr-0.5 shrink-0 items-center justify-center rounded-full text-muted hover:bg-primary/15 hover:text-primary cursor-pointer after:absolute after:-inset-1.5 after:content-['']"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ) : (
          <span className="inline-flex h-8.5 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full px-2.5 text-xs font-medium font-mono tabular-nums bg-surface-muted/70 text-muted border border-border/60">
            <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{unitPriceChipLabel} c/u</span>
          </span>
        )}
      </div>

      {error ? <p className="text-xs font-semibold text-danger px-1">{error}</p> : null}

      <NumericKeypad
        compact
        allowDecimal={keypadTarget === "price"}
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
            className="relative h-9 w-9 min-h-0 min-w-0 p-0 rounded-xl bg-danger-soft/60 text-danger hover:bg-danger-soft after:absolute after:-inset-1 after:content-['']"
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
