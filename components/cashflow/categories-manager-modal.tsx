"use client";

import { useState } from "react";
import { Check, Pencil, Plus, Tag, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { FilterSearchBar } from "@/components/ui/filter-search-bar";
import { Input, Select } from "@/components/ui/input";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { cn } from "@/lib/utils/cn";
import type { CashCategory } from "@/types";
import type { CreateCategoryInput } from "@/lib/data/provider";

export interface CategoriesManagerModalProps {
  open: boolean;
  onClose: () => void;
  categories: CashCategory[];
  onCreateCategory: (input: CreateCategoryInput) => Promise<void>;
  onUpdateCategory: (id: string, patch: { nombre: string; activo: boolean }) => Promise<void>;
}

export function CategoriesManagerModal({
  open,
  onClose,
  categories,
  onCreateCategory,
  onUpdateCategory,
}: CategoriesManagerModalProps) {
  const [filterType, setFilterType] = useState<"todos" | "egreso" | "ingreso">("todos");
  const [searchQuery, setSearchQuery] = useState("");
  const [showNewForm, setShowNewForm] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatType, setNewCatType] = useState<"egreso" | "ingreso">("egreso");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const activeCategories = categories.filter((c) => c.activo);

  const displayedCategories = activeCategories.filter((c) => {
    if (filterType !== "todos" && c.tipo !== filterType) return false;
    if (searchQuery.trim()) {
      return c.nombre.toLowerCase().includes(searchQuery.trim().toLowerCase());
    }
    return true;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) {
      setError("Indica el nombre de la categoría.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onCreateCategory({
        nombre: newCatName.trim(),
        tipo: newCatType,
      });
      setNewCatName("");
      setShowNewForm(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al crear la categoría.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = (cat: CashCategory) => {
    setEditingId(cat.id);
    setEditName(cat.nombre);
  };

  const handleSaveEdit = async (cat: CashCategory) => {
    if (!editName.trim()) return;
    try {
      await onUpdateCategory(cat.id, {
        nombre: editName.trim(),
        activo: cat.activo,
      });
      setEditingId(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al actualizar.");
    }
  };

  const handleDeleteCategory = async (cat: CashCategory) => {
    try {
      await onUpdateCategory(cat.id, {
        nombre: cat.nombre,
        activo: false,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al eliminar categoría.");
    }
  };

  return (
    <SheetDrawer open={open} onClose={onClose} title="Categorías de Tesorería" className="max-w-md">
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        {error && (
          <div className="rounded-xl border border-danger-border bg-danger-soft p-3 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        {/* Barra de Búsqueda con botón + integrado */}
        <FilterSearchBar
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Buscar categoría..."
          searchAriaLabel="Buscar categoría"
          rightAction={
            <button
              type="button"
              onClick={() => setShowNewForm((prev) => !prev)}
              aria-label="Nueva categoría"
              title="Nueva categoría"
              aria-expanded={showNewForm}
              className={cn(
                "flex h-8 w-8 min-h-[32px] min-w-[32px] shrink-0 items-center justify-center rounded-full transition-all cursor-pointer active:scale-95",
                showNewForm
                  ? "bg-surface-muted text-foreground hover:bg-border/60"
                  : "bg-primary text-primary-foreground shadow-2xs hover:bg-primary/90",
              )}
            >
              <Plus
                className={cn("h-4 w-4 transition-transform duration-150", showNewForm && "rotate-45")}
                aria-hidden
              />
            </button>
          }
        />

        {/* Formulario Nueva Categoría Colapsable */}
        {showNewForm && (
          <form
            onSubmit={handleCreate}
            className="rounded-2xl bg-surface-muted/50 p-3 flex flex-col gap-2.5 animate-in fade-in-0 duration-150"
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                type="text"
                autoFocus
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Ej. Peajes, Alquiler Galpón..."
                className="flex-1 min-h-[44px] h-11 border border-border/80 bg-surface px-3 text-xs font-semibold"
              />
              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                <Select
                  value={newCatType}
                  onChange={(e) => setNewCatType(e.target.value as "egreso" | "ingreso")}
                  aria-label="Tipo de categoría"
                  className="min-h-[44px] h-11 border border-border/80 bg-surface px-3 text-xs font-semibold"
                >
                  <option value="egreso">Egreso</option>
                  <option value="ingreso">Ingreso</option>
                </Select>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isSubmitting || !newCatName.trim()}
                  className="w-full sm:w-auto min-h-[44px]"
                >
                  Guardar
                </Button>
              </div>
            </div>
          </form>
        )}

        {/* Filtros de Categorías */}
        <CapsuleToggle
          size="sm"
          fullWidth
          value={filterType}
          onChange={(v) => setFilterType(v as "todos" | "egreso" | "ingreso")}
          options={[
            { value: "todos", label: `Todas (${activeCategories.length})` },
            {
              value: "egreso",
              label: `Egresos (${activeCategories.filter((c) => c.tipo === "egreso").length})`,
            },
            {
              value: "ingreso",
              label: `Ingresos (${activeCategories.filter((c) => c.tipo === "ingreso").length})`,
            },
          ]}
        />

        {/* Lista Compacta de Categorías */}
        <div className="h-[280px] overflow-y-auto flex flex-col gap-1.5 pr-1">
          {displayedCategories.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">
              No se encontraron categorías coincidentes.
            </p>
          ) : (
            displayedCategories.map((cat) => {
              const isEditing = editingId === cat.id;
              const isIngreso = cat.tipo === "ingreso";
              const isEgreso = cat.tipo === "egreso";

              return (
                <div
                  key={cat.id}
                  className="flex min-h-[52px] items-center justify-between gap-2.5 rounded-2xl border border-border/60 bg-surface px-3 py-2 transition-colors hover:border-border"
                >
                  {isEditing ? (
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <Input
                        type="text"
                        autoFocus
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSaveEdit(cat);
                          }
                        }}
                        className="min-h-[44px] h-11 rounded-xl border border-primary bg-surface px-3 text-xs font-bold w-full min-w-0 flex-1 ring-1 ring-primary/20"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(cat)}
                        aria-label="Guardar nombre"
                        title="Guardar nombre"
                        className="flex min-h-[44px] min-w-[44px] h-11 w-11 shrink-0 items-center justify-center rounded-xl text-success hover:bg-success-soft cursor-pointer"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancelar edición"
                        title="Cancelar"
                        className="flex min-h-[44px] min-w-[44px] h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-surface-muted cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                            isIngreso
                              ? "bg-success-soft text-success"
                              : isEgreso
                                ? "bg-danger-soft text-danger"
                                : "bg-surface-muted text-muted",
                          )}
                        >
                          <Tag className="h-4 w-4" aria-hidden />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="block text-sm font-bold text-foreground leading-snug break-words">
                            {cat.nombre}
                          </span>
                          <span
                            className={cn(
                              "block text-xs font-semibold leading-tight mt-0.5",
                              isIngreso ? "text-success" : isEgreso ? "text-danger" : "text-muted",
                            )}
                          >
                            {isEgreso ? "Egreso" : isIngreso ? "Ingreso" : "Ambos"}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(cat)}
                          aria-label={`Editar ${cat.nombre}`}
                          title="Editar categoría"
                          className="flex min-h-[44px] min-w-[44px] h-11 w-11 items-center justify-center rounded-xl text-muted hover:text-primary hover:bg-primary/10 active:scale-95 transition-colors cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat)}
                          aria-label={`Eliminar ${cat.nombre}`}
                          title="Eliminar categoría"
                          className="flex min-h-[44px] min-w-[44px] h-11 w-11 items-center justify-center rounded-xl text-muted hover:text-danger hover:bg-danger-soft active:scale-95 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="pt-3 border-t border-border/60">
          <Button type="button" variant="secondary" size="md" fullWidth onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </div>
    </SheetDrawer>
  );
}
