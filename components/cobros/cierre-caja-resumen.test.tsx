import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CierreCajaResumen } from "./cierre-caja-resumen";
import type { ResumenConciliacion } from "@/lib/conciliacion";

const resumenMock: ResumenConciliacion = {
  totalCobros: 5,
  totalUsd: 250,
  totalVerificadoUsd: 150,
  totalPendienteUsd: 100,
  cobrosVerificadosCount: 3,
  cobrosPendientesCount: 2,
  pctVerificado: 60,
  porMetodo: {
    efectivo_usd: { metodo: "efectivo_usd", label: "Efectivo USD", cantidad: 2, totalUsd: 100, totalVes: 0, verificadosCount: 2, pendientesCount: 0 },
    efectivo_bs: { metodo: "efectivo_bs", label: "Efectivo Bs", cantidad: 0, totalUsd: 0, totalVes: 0, verificadosCount: 0, pendientesCount: 0 },
    pago_movil: { metodo: "pago_movil", label: "Pago Móvil", cantidad: 2, totalUsd: 100, totalVes: 4000, verificadosCount: 1, pendientesCount: 1 },
    transferencia: { metodo: "transferencia", label: "Transferencia", cantidad: 0, totalUsd: 0, totalVes: 0, verificadosCount: 0, pendientesCount: 0 },
    zelle: { metodo: "zelle", label: "Zelle", cantidad: 1, totalUsd: 50, totalVes: 0, verificadosCount: 0, pendientesCount: 1 },
    binance: { metodo: "binance", label: "Binance", cantidad: 0, totalUsd: 0, totalVes: 0, verificadosCount: 0, pendientesCount: 0 },
  },
  metodosActivos: [
    { metodo: "efectivo_usd", label: "Efectivo USD", cantidad: 2, totalUsd: 100, totalVes: 0, verificadosCount: 2, pendientesCount: 0 },
    { metodo: "pago_movil", label: "Pago Móvil", cantidad: 2, totalUsd: 100, totalVes: 4000, verificadosCount: 1, pendientesCount: 1 },
    { metodo: "zelle", label: "Zelle", cantidad: 1, totalUsd: 50, totalVes: 0, verificadosCount: 0, pendientesCount: 1 },
  ],
};

describe("CierreCajaResumen", () => {
  it("muestra el resumen de arqueo, montos y porcentaje verificado", () => {
    render(<CierreCajaResumen resumen={resumenMock} />);

    expect(screen.getByText("Arqueo de jornada")).toBeInTheDocument();
    expect(screen.getByText("$100.00")).toBeInTheDocument(); // total pendiente
    expect(screen.getByText(/60%/)).toBeInTheDocument();
  });

  it("permite desplegar y colapsar el detalle por método de pago", () => {
    render(<CierreCajaResumen resumen={resumenMock} />);

    const botonToggle = screen.getByRole("button", { name: /desglose/i });
    expect(screen.queryByText("Efectivo USD")).not.toBeInTheDocument();

    // Desplegar
    fireEvent.click(botonToggle);
    expect(screen.getByText("Efectivo USD")).toBeInTheDocument();
    expect(screen.getByText("Pago Móvil")).toBeInTheDocument();
    expect(screen.getByText("Zelle")).toBeInTheDocument();

    // Colapsar
    fireEvent.click(botonToggle);
    expect(screen.queryByText("Efectivo USD")).not.toBeInTheDocument();
  });

  it("ejecuta callback onFiltrarPendientes cuando se hace clic en la acción", () => {
    const onFiltrarPendientes = vi.fn();
    render(<CierreCajaResumen resumen={resumenMock} onFiltrarPendientes={onFiltrarPendientes} />);

    const botonFiltro = screen.getByRole("button", { name: /ver pendientes/i });
    fireEvent.click(botonFiltro);

    expect(onFiltrarPendientes).toHaveBeenCalledTimes(1);
  });
});
