"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { CreateSupplierInput } from "@/lib/data/provider";

export interface SupplierModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: CreateSupplierInput) => Promise<void>;
}

export function SupplierModal({ open, onClose, onSubmit }: SupplierModalProps) {
  const [nombre, setNombre] = useState("");
  const [rif, setRif] = useState("");
  const [telefono, setTelefono] = useState("");
  const [contacto, setContacto] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      setError("Indica la razón social o nombre del proveedor.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onSubmit({
        nombre: nombre.trim(),
        rif: rif.trim() || undefined,
        telefono: telefono.trim() || undefined,
        contacto: contacto.trim() || undefined,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al registrar el proveedor.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Nuevo Proveedor">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="sup-nombre" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
            Razón Social / Nombre Comercial *
          </label>
          <input
            id="sup-nombre"
            type="text"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Molinos & Harinas Carabobo C.A."
            className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="sup-rif" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
              RIF / Cédula
            </label>
            <input
              id="sup-rif"
              type="text"
              value={rif}
              onChange={(e) => setRif(e.target.value)}
              placeholder="Ej. J-30129845-1"
              className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="sup-tel" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
              Teléfono de Contacto
            </label>
            <input
              id="sup-tel"
              type="text"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="Ej. 0414-4321100"
              className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="sup-contacto" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
            Persona de Contacto / Asesor
          </label>
          <input
            id="sup-contacto"
            type="text"
            value={contacto}
            onChange={(e) => setContacto(e.target.value)}
            placeholder="Ej. Ing. Carlos Mendoza (Ventas)"
            className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={isSubmitting} className="gap-1.5">
            <Plus className="h-4 w-4" aria-hidden />
            <span>{isSubmitting ? "Registrando..." : "Registrar Proveedor"}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
