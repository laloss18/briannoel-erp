"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { ExpenseForm } from "@/components/cashflow/expense-form";
import type { AccountPayable, CashAccount, CashCategory, CashFlowMovement, Profile, Supplier } from "@/types";
import type { CashMovementInput, CreatePayableInput, PaySupplierInput } from "@/lib/data/provider";

export interface NewExpenseModalProps {
  open: boolean;
  onClose: () => void;
  accounts: CashAccount[];
  categories?: CashCategory[];
  suppliers?: Supplier[];
  profiles?: Profile[];
  currentExchangeRate: number;
  currentUserId: string;
  isSupervisorOnly: boolean;
  editingMovement?: CashFlowMovement | null;
  linkedPayable?: AccountPayable | null;
  onSubmit: (input: CashMovementInput) => Promise<void>;
  onSubmitCredit?: (input: CreatePayableInput) => Promise<void>;
  onSubmitPayable?: (input: PaySupplierInput) => Promise<void>;
  onUpdate?: (id: string, patch: Partial<CashMovementInput>) => Promise<void>;
  onOpenCategoriesModal?: () => void;
  defaultTipo?: "egreso" | "ingreso";
  defaultCondicion?: "contado" | "credito";
}

export function NewExpenseModal({
  open,
  onClose,
  accounts,
  categories,
  suppliers,
  profiles,
  currentExchangeRate,
  currentUserId,
  isSupervisorOnly,
  editingMovement,
  linkedPayable,
  onSubmit,
  onSubmitCredit,
  onSubmitPayable,
  onUpdate,
  onOpenCategoriesModal,
  defaultTipo = "egreso",
  defaultCondicion = "contado",
}: NewExpenseModalProps) {
  const initialTipo: "egreso" | "ingreso" = linkedPayable
    ? linkedPayable.tipo === "ingreso"
      ? "ingreso"
      : "egreso"
    : editingMovement?.tipo === "ingreso"
      ? "ingreso"
      : editingMovement?.tipo === "egreso"
        ? "egreso"
        : defaultTipo;
  const [tipo, setTipo] = useState<"egreso" | "ingreso">(initialTipo);

  const isEditing = Boolean(editingMovement);
  const linkedPayableCounterparty = linkedPayable
    ? linkedPayable.contraparte_nombre ||
      suppliers?.find((s) => s.id === linkedPayable.proveedor_id)?.nombre ||
      "Tercero"
    : undefined;

  return (
    <SheetDrawer
      open={open}
      onClose={onClose}
      title={
        linkedPayable
          ? linkedPayable.tipo === "ingreso"
            ? "Registrar Cobro de Cuota"
            : "Abonar a Factura / Compromiso"
          : isEditing
            ? "Editar Movimiento"
            : tipo === "ingreso"
              ? "Registrar Ingreso"
              : "Registrar Egreso"
      }
      headerExtra={
        tipo === "ingreso" ? (
          <Badge tone="success" size="md">
            Ingreso
          </Badge>
        ) : (
          <Badge tone="danger" size="md">
            Egreso
          </Badge>
        )
      }
    >
      <ExpenseForm
        key={linkedPayable?.id ?? editingMovement?.id ?? `new-${defaultCondicion}`}
        accounts={accounts}
        categories={categories}
        suppliers={suppliers}
        profiles={profiles}
        currentExchangeRate={currentExchangeRate}
        currentUserId={currentUserId}
        isSupervisorOnly={isSupervisorOnly}
        defaultTipo={initialTipo}
        defaultCondicion={defaultCondicion}
        initialMovement={editingMovement}
        linkedPayable={linkedPayable}
        linkedPayableCounterparty={linkedPayableCounterparty}
        onTipoMovimientoChange={setTipo}
        onOpenCategoriesModal={onOpenCategoriesModal}
        onSubmitPayable={
          onSubmitPayable
            ? async (payableInput) => {
                await onSubmitPayable(payableInput);
                onClose();
              }
            : undefined
        }
        onSubmitCredit={
          onSubmitCredit
            ? async (creditInput) => {
                await onSubmitCredit(creditInput);
                onClose();
              }
            : undefined
        }
        onSubmit={async (input) => {
          if (editingMovement && onUpdate) {
            await onUpdate(editingMovement.id, input);
          } else {
            await onSubmit(input);
          }
          onClose();
        }}
        onCancel={onClose}
      />
    </SheetDrawer>
  );
}
