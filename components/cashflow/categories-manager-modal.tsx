"use client";

import { useState } from "react";
import { Plus, Tag, Check, X, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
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
  const [newCatName, setNewCatName] = useState("");
  const [newCatType, setNewCatType] = useState<"egreso" | "ingreso">("egreso");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const displayedCategories = categories.filter((c) => {
    if (filterType === "todos") return true;
    return c.tipo === filterType;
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

  const handleToggleActive = async (cat: CashCategory) => {
    try {
      await onUpdateCategory(cat.id, {
        nombre: cat.nombre,
        activo: !cat.activo,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al cambiar estado.");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Categorías de Tesorería"
    >
      <div className="flex flex-col gap-4">
        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        {/* Formulario Nueva Categoría */}
        <form onSubmit={handleCreate} className="rounded-xl border border-border/80 bg-surface-muted/40 p-3 flex flex-col gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Nueva Categoría
          </span>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Ej. Peajes, Alquiler Galpón..."
              className="flex-1 rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
            />
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
              <select
                value={newCatType}
                onChange={(e) => setNewCatType(e.target.value as "egreso" | "ingreso")}
                className="rounded-xl border border-border/80 bg-surface px-2.5 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
              >
                <option value="egreso">Egreso (Gasto)</option>
                <option value="ingreso">Ingreso</option>
              </select>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSubmitting || !newCatName.trim()}
                className="gap-1 text-xs justify-center h-9 sm:h-auto font-bold"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                <span>Guardar</span>
              </Button>
            </div>
          </div>
        </form>

        {/* Filtros de Categorías */}
        <div className="flex items-center gap-1.5 border-b border-border/80 pb-2">
          <button
            type="button"
            onClick={() => setFilterType("todos")}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              filterType === "todos"
                ? "bg-foreground text-surface"
                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            Todas ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType("egreso")}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              filterType === "egreso"
                ? "bg-foreground text-surface"
                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            Egresos ({categories.filter((c) => c.tipo === "egreso").length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType("ingreso")}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              filterType === "ingreso"
                ? "bg-foreground text-surface"
                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            Ingresos ({categories.filter((c) => c.tipo === "ingreso").length})
          </button>
        </div>

        {/* Lista de Categorías */}
        <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
          {displayedCategories.map((cat) => {
            const isEditing = editingId === cat.id;

            return (
              <div
                key={cat.id}
                className="flex flex-col gap-2 rounded-xl border border-border/80 bg-surface p-3 transition-colors"
              >
                {/* Fila 1: Icono + Nombre completo + Badges */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-muted mt-0.5">
                      <Tag className="h-3.5 w-3.5" aria-hidden />
                    </div>

                    {isEditing ? (
                      <div className="flex items-center gap-1.5 flex-1 min-w-0">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="rounded-lg border border-primary bg-surface px-2.5 py-1.5 text-xs font-bold text-foreground w-full focus:outline-none ring-1 ring-primary/20"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(cat)}
                          className="p-1.5 text-emerald-600 hover:bg-emerald-500/10 rounded-lg cursor-pointer"
                          title="Guardar nombre"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-1.5 text-muted hover:bg-surface-muted rounded-lg cursor-pointer"
                          title="Cancelar"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`text-xs sm:text-sm font-bold break-words ${
                              cat.activo ? "text-foreground" : "text-muted line-through"
                            }`}
                          >
                            {cat.nombre}
                          </span>
                          {cat.es_sistema && (
                            <span
                              className="inline-flex items-center gap-0.5 rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted"
                              title="Categoría base del sistema"
                            >
                              <Shield className="h-2.5 w-2.5" />
                              Sistema
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-muted capitalize block mt-0.5">
                          Tipo:{" "}
                          {cat.tipo === "egreso"
                            ? "Egreso (Gasto)"
                            : cat.tipo === "ingreso"
                              ? "Ingreso"
                              : "Ambos"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Fila 2: Barra de acciones con áreas táctiles cómodas */}
                {!isEditing && (
                  <div className="flex items-center justify-end gap-2 pt-1.5 border-t border-border/50">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(cat)}
                      className="text-xs font-semibold text-primary hover:underline px-2 py-1 rounded-md cursor-pointer"
                    >
                      Renombrar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(cat)}
                      className={`text-xs font-semibold rounded-lg px-2.5 py-1 cursor-pointer transition-colors ${
                        cat.activo
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25"
                          : "bg-surface-muted text-muted hover:text-foreground"
                      }`}
                    >
                      {cat.activo ? "Activa" : "Inactiva"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex justify-end pt-2 border-t border-border/60">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
