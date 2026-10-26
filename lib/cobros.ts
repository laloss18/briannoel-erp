import type { Cobro } from "@/types";

export function cobradoPorId(
  cobro: Pick<Cobro, "cobrador_id" | "supervisor_id" | "registrado_por">,
): string {
  return cobro.cobrador_id ?? cobro.supervisor_id ?? cobro.registrado_por;
}
