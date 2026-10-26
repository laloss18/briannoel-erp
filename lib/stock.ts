import type { StockVehiculo } from "@/types";

/** Stock actual (suma de movimientos no eliminados) de un supervisor o global. */
export function stockActual(movimientos: StockVehiculo[], supervisorId?: string): number {
  return movimientos
    .filter((m) => m.deleted_at === null && (!supervisorId || m.supervisor_id === supervisorId))
    .reduce((total, m) => total + m.cantidad, 0);
}

export function movimientosDe(
  movimientos: StockVehiculo[],
  supervisorId: string,
): StockVehiculo[] {
  return movimientos
    .filter((m) => m.supervisor_id === supervisorId && m.deleted_at === null)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
}
