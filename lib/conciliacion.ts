import type { Cobro, MetodoPago } from "@/types";

export const METODO_PAGO_TITULOS: Record<MetodoPago, string> = {
  efectivo_usd: "Efectivo USD",
  efectivo_bs: "Efectivo Bs",
  pago_movil: "Pago Móvil",
  transferencia: "Transferencia",
  zelle: "Zelle",
  binance: "Binance",
};

export interface MetodoConciliacionResumen {
  metodo: MetodoPago;
  label: string;
  cantidad: number;
  totalUsd: number;
  totalVes: number;
  verificadosCount: number;
  pendientesCount: number;
}

export interface ResumenConciliacion {
  totalCobros: number;
  totalUsd: number;
  totalVerificadoUsd: number;
  totalPendienteUsd: number;
  cobrosVerificadosCount: number;
  cobrosPendientesCount: number;
  pctVerificado: number;
  porMetodo: Record<MetodoPago, MetodoConciliacionResumen>;
  metodosActivos: MetodoConciliacionResumen[];
}

const METODOS_TODOS: MetodoPago[] = [
  "efectivo_usd",
  "efectivo_bs",
  "pago_movil",
  "transferencia",
  "zelle",
  "binance",
];

function crearMetodoInicial(metodo: MetodoPago): MetodoConciliacionResumen {
  return {
    metodo,
    label: METODO_PAGO_TITULOS[metodo] || metodo,
    cantidad: 0,
    totalUsd: 0,
    totalVes: 0,
    verificadosCount: 0,
    pendientesCount: 0,
  };
}

/**
 * Agrupa y totaliza cobros para el arqueo de caja y conciliación diaria.
 * Solo procesa cobros activos (deleted_at === null).
 * Es server/client safe y tolera campos numéricos incompletos o NaN.
 */
export function resumirConciliacion(cobros: Cobro[]): ResumenConciliacion {
  const porMetodo = METODOS_TODOS.reduce<Record<MetodoPago, MetodoConciliacionResumen>>((acc, metodo) => {
    acc[metodo] = crearMetodoInicial(metodo);
    return acc;
  }, {} as Record<MetodoPago, MetodoConciliacionResumen>);

  let totalCobros = 0;
  let totalUsd = 0;
  let totalVerificadoUsd = 0;
  let totalPendienteUsd = 0;
  let cobrosVerificadosCount = 0;
  let cobrosPendientesCount = 0;

  for (const cobro of cobros) {
    if (cobro.deleted_at) continue;

    const montoUsd = Number.isFinite(cobro.monto_usd) ? Math.max(0, cobro.monto_usd) : 0;
    if (montoUsd <= 0 && (!cobro.monto || cobro.monto <= 0)) continue;

    const metodo = cobro.metodo_pago;
    if (!porMetodo[metodo]) {
      porMetodo[metodo] = crearMetodoInicial(metodo);
    }

    const entradaMetodo = porMetodo[metodo];
    totalCobros += 1;
    totalUsd += montoUsd;
    entradaMetodo.cantidad += 1;
    entradaMetodo.totalUsd += montoUsd;

    // Equivalente en VES
    let montoVes = 0;
    if ((cobro.moneda === "VES" || (cobro.moneda as string).toLowerCase() === "ves") && Number.isFinite(cobro.monto) && cobro.monto > 0) {
      montoVes = cobro.monto;
    } else if (Number.isFinite(cobro.tasa_aplicada) && cobro.tasa_aplicada > 0) {
      montoVes = montoUsd * cobro.tasa_aplicada;
    }
    entradaMetodo.totalVes += montoVes;

    if (cobro.verificado) {
      totalVerificadoUsd += montoUsd;
      cobrosVerificadosCount += 1;
      entradaMetodo.verificadosCount += 1;
    } else {
      totalPendienteUsd += montoUsd;
      cobrosPendientesCount += 1;
      entradaMetodo.pendientesCount += 1;
    }
  }

  const pctVerificado = totalUsd > 0 ? Math.round((totalVerificadoUsd / totalUsd) * 1000) / 10 : 0;
  const metodosActivos = METODOS_TODOS.map((m) => porMetodo[m]).filter((m) => m.cantidad > 0);

  return {
    totalCobros,
    totalUsd: Math.round(totalUsd * 100) / 100,
    totalVerificadoUsd: Math.round(totalVerificadoUsd * 100) / 100,
    totalPendienteUsd: Math.round(totalPendienteUsd * 100) / 100,
    cobrosVerificadosCount,
    cobrosPendientesCount,
    pctVerificado,
    porMetodo,
    metodosActivos,
  };
}
