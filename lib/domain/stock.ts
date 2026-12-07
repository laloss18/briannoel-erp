import type { VehicleStock } from "@/types";

/** Computes net active product stock units (excluding vehicle prize movements) for a supervisor or all vehicles. */
export function getCurrentStock(movements: VehicleStock[], supervisorId?: string): number {
  return movements
    .filter(
      (m) =>
        m.deleted_at === null &&
        !m.premio_id &&
        (!supervisorId || m.supervisor_id === supervisorId),
    )
    .reduce((total, m) => total + m.cantidad, 0);
}

export function getSupervisorStockMovements(
  movements: VehicleStock[],
  supervisorId: string,
): VehicleStock[] {
  return movements
    .filter((m) => m.supervisor_id === supervisorId && m.deleted_at === null)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
}

export const getSupervisorMovements = getSupervisorStockMovements;
export const stockActual = getCurrentStock;
export const movimientosDe = getSupervisorStockMovements;
