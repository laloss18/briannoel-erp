import { describe, expect, it } from "vitest";
import { canAuditWarehouseStock, canExportVehicleStock } from "@/lib/domain/permissions";
import { getCurrentStock } from "@/lib/domain/stock";
import {
  computeSupervisorPeriodLedger,
  computeSupervisorPrizeRedemptionsInRange,
  evaluateWarehouseAudit,
} from "@/lib/domain/warehouse-audit";
import {
  buildWarehouseAuditCsv,
  buildWarehouseAuditPdfHtml,
} from "@/lib/domain/warehouse-audit-export";
import type { Prize, PrizeRedemption, VehicleStock } from "@/types";

const sampleMovements: VehicleStock[] = [
  {
    id: "m-0",
    supervisor_id: "sup-1",
    producto: "Galletas Trigo de Oro 90g",
    tipo_movimiento: "carga",
    cantidad: 100,
    pedido_id: null,
    notas: "Carga previa",
    version: 1,
    deleted_at: null,
    created_at: "2026-11-30T14:00:00Z",
    updated_at: "2026-11-30T14:00:00Z",
  },
  {
    id: "m-1",
    supervisor_id: "sup-1",
    producto: "Galletas Trigo de Oro 90g",
    tipo_movimiento: "carga",
    cantidad: 200,
    pedido_id: null,
    notas: "Salida almacén mañana",
    version: 1,
    deleted_at: null,
    created_at: "2026-12-05T13:00:00Z",
    updated_at: "2026-12-05T13:00:00Z",
  },
  {
    id: "m-2",
    supervisor_id: "sup-1",
    producto: "Galletas Trigo de Oro 90g",
    tipo_movimiento: "entrega",
    cantidad: -120,
    pedido_id: "ped-1",
    notas: null,
    version: 1,
    deleted_at: null,
    created_at: "2026-12-05T16:00:00Z",
    updated_at: "2026-12-05T16:00:00Z",
  },
  {
    id: "m-3",
    supervisor_id: "sup-1",
    producto: "Galletas Trigo de Oro 90g",
    tipo_movimiento: "devolucion",
    cantidad: 10,
    pedido_id: "ped-1",
    notas: "Cambio por empaque",
    version: 1,
    deleted_at: null,
    created_at: "2026-12-05T18:00:00Z",
    updated_at: "2026-12-05T18:00:00Z",
  },
  {
    id: "m-other",
    supervisor_id: "sup-2",
    producto: "Galletas Trigo de Oro 90g",
    tipo_movimiento: "carga",
    cantidad: 50,
    pedido_id: null,
    notas: "Otro supervisor",
    version: 1,
    deleted_at: null,
    created_at: "2026-12-05T13:00:00Z",
    updated_at: "2026-12-05T13:00:00Z",
  },
];

const samplePrizes: Prize[] = [
  {
    id: "pr-1",
    nombre: "Cafetera Eléctrica",
    sku: "CAF-01",
    categoria: "Electrodomésticos",
    costo_referencial_usd: 15,
    stock_actual: 10,
    activo: true,
    version: 1,
    deleted_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const sampleRedemptions: PrizeRedemption[] = [
  {
    id: "red-1",
    pedido_id: "ped-1",
    cliente_id: "cli-1",
    premio_id: "pr-1",
    premio_nombre: "Cafetera Eléctrica",
    cantidad: 2,
    es_concesion: false,
    motivo_concesion: null,
    registrado_por: "sup-1",
    fecha_canje: "2026-12-05T17:00:00Z",
    anulado_at: null,
    anulado_por: null,
    motivo_anulacion: null,
    version: 1,
    deleted_at: null,
    created_at: "2026-12-05T17:00:00Z",
    updated_at: "2026-12-05T17:00:00Z",
  },
  {
    id: "red-annulled",
    pedido_id: "ped-2",
    cliente_id: "cli-2",
    premio_id: "pr-1",
    premio_nombre: "Cafetera Eléctrica",
    cantidad: 1,
    es_concesion: false,
    motivo_concesion: null,
    registrado_por: "sup-1",
    fecha_canje: "2026-12-05T18:00:00Z",
    anulado_at: "2026-12-05T18:30:00Z",
    anulado_por: "owner-1",
    motivo_anulacion: "Error",
    version: 2,
    deleted_at: null,
    created_at: "2026-12-05T18:00:00Z",
    updated_at: "2026-12-05T18:30:00Z",
  },
];

describe("Warehouse Audit Permissions", () => {
  it("allows strictly owner and almacen to audit and export vehicle stock", () => {
    expect(canAuditWarehouseStock("owner")).toBe(true);
    expect(canAuditWarehouseStock("almacen")).toBe(true);
    expect(canExportVehicleStock("owner")).toBe(true);
    expect(canExportVehicleStock("almacen")).toBe(true);

    expect(canAuditWarehouseStock("supervisor")).toBe(false);
    expect(canAuditWarehouseStock("admin")).toBe(false);
    expect(canAuditWarehouseStock("promotor")).toBe(false);
    expect(canAuditWarehouseStock("cobrador")).toBe(false);
  });
});

describe("Warehouse Audit Domain Engine", () => {
  it("computes supervisor period ledger with initial stock, period movements, and theoretical closing stock", () => {
    const ledger = computeSupervisorPeriodLedger(
      sampleMovements,
      "sup-1",
      "2026-12-05",
      "2026-12-05",
    );

    expect(ledger.stockInicial).toBe(100);
    expect(ledger.cargas).toBe(200);
    expect(ledger.entregas).toBe(120);
    expect(ledger.devoluciones).toBe(10);
    expect(ledger.stockTeoricoFinal).toBe(190);
    expect(ledger.periodMovements).toHaveLength(3);
  });

  it("groups active prize redemptions by prize and excludes annulled redemptions", () => {
    const prizes = computeSupervisorPrizeRedemptionsInRange(
      sampleRedemptions,
      samplePrizes,
      "sup-1",
      "2026-12-05",
      "2026-12-05",
    );

    expect(prizes).toEqual([
      {
        premio_id: "pr-1",
        premio_nombre: "Cafetera Eléctrica",
        canjeado_sistema: 2,
      },
    ]);
  });

  it("detects load, closing, deterioration, and prize discrepancies and builds PDF/CSV exports", () => {
    const ledger = computeSupervisorPeriodLedger(
      sampleMovements,
      "sup-1",
      "2026-12-05",
      "2026-12-05",
    );

    const evaluation = evaluateWarehouseAudit({
      ledger,
      unidadesDespachadasAlmacen: 210, // 10 units unreported in ERP loads
      unidadesFisicasCierre: 185, // 5 units short at close
      unidadesDeterioradas: 2,
      premios: [
        {
          premio_id: "pr-1",
          premio_nombre: "Cafetera Eléctrica",
          despachado_almacen: 5,
          canjeado_sistema: 2,
          retornado_fisico: 2, // Expected 3, short by 1
        },
      ],
    });

    expect(evaluation.diferenciaCarga).toBe(-10);
    expect(evaluation.diferenciaCierre).toBe(-5);
    expect(evaluation.premiosDetalle[0].esperado_retorno).toBe(3);
    expect(evaluation.premiosDetalle[0].diferencia).toBe(-1);
    expect(evaluation.estado).toBe("con_diferencia");
    expect(evaluation.alertas.length).toBeGreaterThanOrEqual(4);

    const exportPayload = {
      supervisorNombre: "José García",
      auditorNombre: "Roberto Almacén",
      fechaInicio: "2026-12-05",
      fechaFin: "2026-12-05",
      referenciaExterna: "GUIA-001",
      ledger,
      unidadesDespachadasAlmacen: 210,
      unidadesFisicasCierre: 185,
      unidadesDeterioradas: 2,
      diferenciaCarga: evaluation.diferenciaCarga,
      diferenciaCierre: evaluation.diferenciaCierre,
      premiosDetalle: evaluation.premiosDetalle,
      estado: evaluation.estado,
      motivoDiferencia: "faltante_perdida" as const,
      notas: "Revisión en puerta de almacén",
    };

    const html = buildWarehouseAuditPdfHtml(exportPayload);
    expect(html).toContain("Acta de Arqueo");
    expect(html).toContain("José García");
    expect(html).toContain("Cafetera Eléctrica");
    expect(html).toContain("Encargado de Almacén");

    const csv = buildWarehouseAuditCsv(exportPayload);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("CUADRE DE UNIDADES");
    expect(csv).toContain("CUADRE DE PREMIOS");
    expect(csv).toContain("Cafetera Eléctrica");
  });

  it("excludes vehicle prize movements from getCurrentStock and separates gifts and prizes in ledger", () => {
    const extendedMovements: VehicleStock[] = [
      ...sampleMovements,
      {
        id: "m-gift",
        supervisor_id: "sup-1",
        producto: "Galletas Trigo de Oro 90g",
        tipo_movimiento: "regalo",
        cantidad: -4,
        pedido_id: null,
        destinatario_tipo: "funcionario_publico",
        notas: "Cortesía Alcaldía",
        version: 1,
        deleted_at: null,
        created_at: "2026-12-05T19:00:00Z",
        updated_at: "2026-12-05T19:00:00Z",
      },
      {
        id: "m-prize-load",
        supervisor_id: "sup-1",
        producto: "Cafetera Eléctrica",
        tipo_movimiento: "carga",
        cantidad: 5,
        pedido_id: null,
        premio_id: "pr-1",
        notas: "Carga premios ruta",
        version: 1,
        deleted_at: null,
        created_at: "2026-12-05T13:30:00Z",
        updated_at: "2026-12-05T13:30:00Z",
      },
    ];

    // Product stock deducts the 4 gifted units (190 - 4 = 186) and ignores the 5 loaded prizes
    expect(getCurrentStock(extendedMovements, "sup-1")).toBe(186);

    const ledger = computeSupervisorPeriodLedger(
      extendedMovements,
      "sup-1",
      "2026-12-05",
      "2026-12-05",
    );

    expect(ledger.regalos).toBe(4);
    expect(ledger.stockTeoricoFinal).toBe(186);
    expect(ledger.vehiclePrizesById["pr-1"]).toEqual({
      premio_id: "pr-1",
      premio_nombre: "Cafetera Eléctrica",
      cargado: 5,
      descargado: 0,
      regalado: 0,
    });
    // auditMovements excludes regular 'entrega' (m-2), keeping carga, devolucion, regalo, and prize load
    expect(ledger.auditMovements.map((m) => m.id)).not.toContain("m-2");
    expect(ledger.auditMovements.map((m) => m.id)).toEqual(
      expect.arrayContaining(["m-1", "m-3", "m-gift", "m-prize-load"]),
    );

    const pdf = buildWarehouseAuditPdfHtml({
      supervisorNombre: "José García",
      auditorNombre: "Roberto Almacén",
      fechaInicio: "2026-12-05",
      fechaFin: "2026-12-05",
      referenciaExterna: null,
      ledger,
      unidadesDespachadasAlmacen: 200,
      unidadesFisicasCierre: 186,
      unidadesDeterioradas: 0,
      diferenciaCarga: 0,
      diferenciaCierre: 0,
      premiosDetalle: [],
      estado: "cuadrado",
      motivoDiferencia: "cuadrado",
      notas: null,
    });
    expect(pdf).toContain("Unidades regaladas / cortesías");
    expect(pdf).toContain("Funcionario público");
    expect(pdf).toContain("[Premio: Cafetera Eléctrica]");
  });
});
