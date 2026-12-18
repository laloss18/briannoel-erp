import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { formatSafeCsvCell, sanitizeCsvFormula } from "@/lib/domain/csv-sanitize";
import { generateRouteSheetCsv, type PortfolioPdfData } from "@/lib/domain/portfolio-pdf";
import { buildWarehouseAuditCsv } from "@/lib/domain/warehouse-audit-export";
import { checkRateLimit, clearMemoryRateLimitsForTest } from "@/lib/security/rate-limit";

const mockRequireAdminCaller = vi.fn();

vi.mock("@/lib/supabase/require-admin", () => ({
  requireAdminCaller: (req?: NextRequest) => mockRequireAdminCaller(req),
}));

import { POST as createUserPost } from "@/app/api/admin/users/route";

describe("Phase 1 CSV Formula Injection Protection", () => {
  it("neutralizes dangerous leading characters on strings while preserving numeric values", () => {
    expect(sanitizeCsvFormula("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(sanitizeCsvFormula("+1+1")).toBe("'+1+1");
    expect(sanitizeCsvFormula("-2+3")).toBe("'-2+3");
    expect(sanitizeCsvFormula("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(sanitizeCsvFormula("\t=1+1")).toBe("'\t=1+1");
    expect(sanitizeCsvFormula("  =HYPERLINK(\"http://evil\")")).toBe(
      "'  =HYPERLINK(\"http://evil\")",
    );

    expect(formatSafeCsvCell(-15.5)).toBe("-15.5");
    expect(formatSafeCsvCell("Cliente Normal, C.A.")).toBe('"Cliente Normal, C.A."');
    expect(formatSafeCsvCell("=1+1")).toBe("'=1+1");
    expect(formatSafeCsvCell(null)).toBe("");
  });

  it("sanitizes malicious customer/reference strings in Route Sheet CSV & Warehouse Audit CSV", () => {
    const pdfData: PortfolioPdfData = {
      summary: {
        totalClientes: 1,
        totalPedidos: 1,
        deudaTotalUsd: 100,
        deudaTotalVes: 4000,
        deudaVencidaUsd: 0,
        deudaVencidaVes: 0,
        deudaPorVencerUsd: 100,
        deudaPorVencerVes: 4000,
        tasaBcv: 40,
        fechaGeneracion: "2026-12-18T12:00:00Z",
      },
      items: [
        {
          clienteId: "c1",
          clienteNombre: "=HYPERLINK(\"http://evil.com\",\"Click\")",
          clienteCedula: "V-12345678",
          clienteTelefono: "+584141234567",
          clienteDireccion: "@SUM(1+1)",
          zonaId: "z1",
          zonaNombre: "Centro",
          totalDeudaUsd: 100,
          totalDeudaVes: 4000,
          pedidos: [
            {
              pedidoId: "p1",
              codigoCorto: "101",
              fechaEntrega: "2026-12-01T10:00:00Z",
              fechaVencimiento: "2026-12-16T10:00:00Z",
              diasCredito: 15,
              esVencido: false,
              diasMora: 0,
              montoTotalUsd: 100,
              montoPagadoUsd: 0,
              saldoPendienteUsd: 100,
              saldoPendienteVes: 4000,
              cobros: [],
            },
          ],
        },
      ],
    };

    const routeCsv = generateRouteSheetCsv(pdfData);
    expect(routeCsv).toContain("'=HYPERLINK(");
    expect(routeCsv).toContain("'+584141234567");
    expect(routeCsv).toContain("'@SUM(1+1)");

    const auditCsv = buildWarehouseAuditCsv({
      supervisorNombre: "Carlos",
      auditorNombre: "Admin",
      fechaInicio: "2026-12-01",
      fechaFin: "2026-12-18",
      referenciaExterna: "=CMD|'/C calc'!A0",
      ledger: {
        stockInicial: 10,
        cargas: 5,
        entregas: 3,
        devoluciones: 0,
        transferenciasNeto: 0,
        descargas: 0,
        regalos: 0,
        ajustesNeto: 0,
        stockTeoricoFinal: 12,
        periodMovements: [],
        auditMovements: [],
        vehiclePrizesById: {},
      },
      unidadesDespachadasAlmacen: 5,
      unidadesFisicasCierre: 12,
      unidadesDeterioradas: 0,
      diferenciaCarga: 0,
      diferenciaCierre: 0,
      premiosDetalle: [],
      estado: "cuadrado",
      motivoDiferencia: "cuadrado",
      notas: "-1+1",
      profilesMap: new Map(),
    });
    expect(auditCsv).toContain("'=CMD|'/C calc'!A0");
    expect(auditCsv).toContain("'-1+1");
  });
});

describe("Phase 1 Rate Limiter", () => {
  beforeEach(() => {
    clearMemoryRateLimitsForTest();
    vi.stubEnv("ENFORCE_RATE_LIMIT_IN_TEST", "1");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows requests within limit, blocks excess with retryAfterSeconds, and isolates keys", async () => {
    const cfg = { limit: 2, windowSeconds: 60 };
    const r1 = await checkRateLimit("ip:1.1.1.1", cfg);
    const r2 = await checkRateLimit("ip:1.1.1.1", cfg);
    const r3 = await checkRateLimit("ip:1.1.1.1", cfg);
    const other = await checkRateLimit("ip:2.2.2.2", cfg);

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(1);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(0);
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterSeconds).toBeGreaterThan(0);
    expect(other.allowed).toBe(true);
  });
});

describe("Phase 1 Zod Schema Validation on /api/admin/users", () => {
  beforeEach(() => {
    mockRequireAdminCaller.mockResolvedValue({
      admin: {},
      requestId: "req-test-1",
      caller: {
        id: "22222222-2222-4222-8222-222222222222",
        role: "owner",
        activo: true,
        estado_registro: "aprobado",
      },
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  function postUsers(body: unknown) {
    return createUserPost(
      new NextRequest("http://localhost:3000/api/admin/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:3000",
          "sec-fetch-site": "same-origin",
        },
        body: JSON.stringify(body),
      }),
    );
  }

  it("rejects invalid email, weak password, invalid role, and unexpected extra keys", async () => {
    const badEmail = await postUsers({
      name: "Juan Perez",
      email: "not-an-email",
      password: "Password123",
      role: "promotor",
    });
    expect(badEmail.status).toBe(400);

    const shortPw = await postUsers({
      name: "Juan Perez",
      email: "juan@briannoel.com",
      password: "123",
      role: "promotor",
    });
    expect(shortPw.status).toBe(400);

    const badRole = await postUsers({
      name: "Juan Perez",
      email: "juan@briannoel.com",
      password: "Password123",
      role: "superadmin",
    });
    expect(badRole.status).toBe(400);

    const extraKey = await postUsers({
      name: "Juan Perez",
      email: "juan@briannoel.com",
      password: "Password123",
      role: "promotor",
      isAdminOverride: true,
    });
    expect(extraKey.status).toBe(400);
  });
});
