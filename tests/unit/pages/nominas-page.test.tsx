import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NominasPage from "@/app/(app)/nominas/page";
import { AdvanceCard } from "@/components/payroll/advance-card";
import { AdvanceModal } from "@/components/payroll/advance-modal";
import { PayoutModal } from "@/components/payroll/payout-modal";
import { CompensationConfigModal } from "@/components/payroll/compensation-config-modal";
import { NewPeriodModal } from "@/components/payroll/new-period-modal";
import { StaffCompensationCard } from "@/components/payroll/staff-compensation-card";
import { setReferenceCurrency } from "@/lib/domain/exchange-rate";
import type { CashAccount, PayrollAdvance, PayrollDetail, PayrollPeriod, Profile } from "@/types";

vi.unmock("@/lib/hooks/use-currency-ref");

const mockSessionState: { user: Profile } = {
  user: {
    id: "usr-owner",
    name: "Dueño",
    role: "owner",
    phone: "0414-0000000",
    email: "owner@briannoel.com",
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  },
};

const mockHookState: {
  isOwnerOrAdmin: boolean;
  isSelfService: boolean;
} = {
  isOwnerOrAdmin: true,
  isSelfService: false,
};

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: mockSessionState.user,
  }),
}));

const activePeriodFixture: PayrollPeriod = {
  id: "per-1",
  codigo: "NOM-2026-W44",
  tipo_periodo: "semanal",
  fecha_inicio: "2026-11-04",
  fecha_fin: "2026-11-11",
  estado: "borrador",
  total_base_usd: 570,
  total_comisiones_usd: 186,
  total_adelantos_usd: 35,
  total_pagar_usd: 721,
  creada_por: "usr-owner",
  created_at: "2026-11-04",
  updated_at: "2026-11-04",
  version: 1,
};

const pastPeriodFixture: PayrollPeriod = {
  id: "per-0",
  codigo: "NOM-2026-W43",
  tipo_periodo: "semanal",
  fecha_inicio: "2026-10-28",
  fecha_fin: "2026-11-03",
  estado: "pagada",
  total_base_usd: 540,
  total_comisiones_usd: 154.2,
  total_adelantos_usd: 10,
  total_pagar_usd: 684.2,
  creada_por: "usr-owner",
  created_at: "2026-10-28",
  updated_at: "2026-11-03",
  version: 2,
};

const staffDetailFixture: PayrollDetail = {
  id: "det-1",
  nomina_periodo_id: "per-1",
  colaborador_id: "p-1",
  rol: "promotor",
  salario_base_usd: 40,
  comisiones_ventas_usd: 18,
  comisiones_cobranza_usd: 0,
  bonos_usd: 0,
  adelantos_usd: 10,
  deducciones_usd: 0,
  neto_pagar_usd: 48,
  moneda_pago: "USD",
  tasa_pago: 40,
  estado: "pendiente",
  created_at: "2026-11-04",
  updated_at: "2026-11-04",
};

const pastStaffDetailFixture: PayrollDetail = {
  ...staffDetailFixture,
  id: "det-0",
  nomina_periodo_id: "per-0",
  neto_pagar_usd: 52,
  estado: "pagado",
};

const profilesFixture: Profile[] = [
  {
    id: "p-1",
    name: "Carlos Pérez",
    role: "promotor",
    phone: "0414-1234567",
    email: "carlos@briannoel.com",
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
    compensation: {
      baseSalaryUsd: 40,
      salesCommissionType: "fixed_per_package",
      salesCommissionValue: 0.04,
      collectionsCommissionType: "none",
      collectionsCommissionValue: 0,
    },
  },
  {
    id: "p-2",
    name: "Ana Gómez",
    role: "cobrador",
    phone: "0412-7654321",
    email: "ana@briannoel.com",
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
    compensation: {
      baseSalaryUsd: 50,
      salesCommissionType: "none",
      salesCommissionValue: 0,
      collectionsCommissionType: "percentage",
      collectionsCommissionValue: 5,
      bppBonusThreshold: 85,
      bppBonusUsd: 20,
    },
  },
];

const handleDeletePeriodMock = vi.fn();
const handleDeleteAdvanceMock = vi.fn().mockResolvedValue(undefined);

const advancesFixture: PayrollAdvance[] = [
  {
    id: "adv-pending",
    colaborador_id: "p-1",
    monto_usd: 25,
    fecha_solicitud: "2026-11-10",
    motivo: "Reparación urgente",
    estado: "pendiente",
    aprobado_por: null,
    caja_origen_id: null,
    nomina_periodo_id: null,
    saldo_restante_usd: 25,
    created_at: "2026-11-10",
    updated_at: "2026-11-10",
  },
  {
    id: "adv-approved",
    colaborador_id: "p-2",
    monto_usd: 35,
    fecha_solicitud: "2026-11-08",
    motivo: "Reparación de moto de ruta",
    estado: "aprobado",
    aprobado_por: "usr-owner",
    caja_origen_id: "acc-usd",
    nomina_periodo_id: null,
    saldo_restante_usd: 35,
    created_at: "2026-11-08",
    updated_at: "2026-11-08",
  },
];

vi.mock("@/lib/hooks/use-payroll-page", () => ({
  usePayrollPage: () => {
    const [activeTab, setActiveTab] = useState<"ciclos" | "adelantos" | "esquemas">("ciclos");
    const myDetailsByPeriod = new Map<string, PayrollDetail>([
      ["per-1", staffDetailFixture],
      ["per-0", pastStaffDetailFixture],
    ]);

    return {
      loading: false,
      activeTab,
      setActiveTab,
      periods: [activePeriodFixture, pastPeriodFixture],
      details: [staffDetailFixture],
      activePeriodDetails: [staffDetailFixture],
      selectedPeriodDetails: [],
      myDetailsByPeriod,
      advances: advancesFixture,
      profiles: mockHookState.isSelfService ? [profilesFixture[0]] : profilesFixture,
      accounts: [],
      exchangeRate: 40,
      showNewPeriodModal: false,
      setShowNewPeriodModal: vi.fn(),
      showAdvanceModal: false,
      setShowAdvanceModal: vi.fn(),
      showConfigModal: false,
      setShowConfigModal: vi.fn(),
      selectedPeriod: null,
      setSelectedPeriod: vi.fn(),
      loadData: vi.fn(),
      activePeriod: activePeriodFixture,
      profileMap: new Map(profilesFixture.map((p) => [p.id, p])),
      pendingAdvancesCount: 1,
      isOwnerOrAdmin: mockHookState.isOwnerOrAdmin,
      isSelfService: mockHookState.isSelfService,
      handleCreatePeriod: vi.fn(),
      handleRecalculatePeriod: vi.fn(),
      handleCreateAdvance: vi.fn(),
      handleSaveCompensation: vi.fn(),
      handleDeleteCompensation: vi.fn(),
      handleUpdateDetail: vi.fn(),
      handleApprovePeriod: vi.fn(),
      handleDeletePeriod: handleDeletePeriodMock,
      handleDisbursePeriod: vi.fn(),
      handleUpdateAdvance: vi.fn(),
      handleApproveAdvance: vi.fn(),
      handleRejectAdvance: vi.fn(),
      handleDeleteAdvance: handleDeleteAdvanceMock,
      openPeriodDetail: vi.fn(),
    };
  },
}));

describe("NominasPage", () => {
  beforeEach(() => {
    mockSessionState.user = {
      id: "usr-owner",
      name: "Dueño",
      role: "owner",
      phone: "0414-0000000",
      email: "owner@briannoel.com",
      created_at: "2026-01-01",
      updated_at: "2026-01-01",
    };
    mockHookState.isOwnerOrAdmin = true;
    mockHookState.isSelfService = false;
  });

  it("renders consolidated payroll summary with full formula, inline staff list, and non-duplicated history", () => {
    render(<NominasPage />);

    expect(screen.getByText("Nómina")).toBeInTheDocument();
    expect(screen.getByText("Nómina NOM-2026-W44")).toBeInTheDocument();
    expect(screen.getByText("Total a pagar USD")).toBeInTheDocument();
    expect(screen.getByText(/Equivalente VES/i)).toBeInTheDocument();
    expect(screen.getByText("Salarios Base")).toBeInTheDocument();
    expect(screen.getAllByText("Comisiones").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("-$35.00")).toBeInTheDocument();
    expect(screen.getAllByText("$721.00").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Historial de Pagos")).toBeInTheDocument();
    // Active period is NOT duplicated in history; only past period appears in history
    expect(screen.getByText("NOM-2026-W43")).toBeInTheDocument();
    expect(screen.queryByText("NOM-2026-W44")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Aprobar" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Recalcular" })).not.toBeInTheDocument();

    // Distribution breakdown reflects active role filter
    expect(screen.getByText(/Distribución · Todo el equipo \(1\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cobrador" }));
    expect(screen.getByText(/Distribución · Cobradores \(0\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Promotor" }));
    expect(screen.getByText(/Distribución · Promotores \(1\)/i)).toBeInTheDocument();
    expect(screen.getAllByText("+$18.00").length).toBeGreaterThanOrEqual(1);

    // Owner can delete active payroll period with inline confirmation
    fireEvent.click(screen.getByRole("button", { name: /Eliminar pago NOM-2026-W44/i }));
    expect(screen.getByText(/¿Eliminar el pago NOM-2026-W44\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Eliminar pago" }));
    expect(handleDeletePeriodMock).toHaveBeenCalledWith("per-1");
  });

  it("hides company-wide totals in self-service mode and shows only personal paystubs", () => {
    mockSessionState.user = profilesFixture[0];
    mockHookState.isOwnerOrAdmin = false;
    mockHookState.isSelfService = true;

    render(<NominasPage />);

    expect(screen.getByText(/Mi Último Recibo/i)).toBeInTheDocument();
    expect(screen.getByText("$48.00")).toBeInTheDocument();
    expect(screen.getByText("$52.00")).toBeInTheDocument();
    // Company-wide totals must NEVER appear in self-service
    expect(screen.queryByText("$721.00")).not.toBeInTheDocument();
    expect(screen.queryByText("$684.20")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pedir anticipo/i })).toBeInTheDocument();
  });

  it("renders Sueldos tab without Configurar Sueldo button, with role filter and FilterSearchBar", () => {
    render(<NominasPage />);
    fireEvent.click(screen.getByRole("button", { name: /Sueldos \(2\)/i }));

    expect(screen.queryByRole("button", { name: /^Configurar Sueldo$/i })).not.toBeInTheDocument();
    expect(screen.getByText("Carlos Pérez")).toBeInTheDocument();
    expect(screen.getByText("Ana Gómez")).toBeInTheDocument();
    expect(screen.getByText("$0.04 / unidad")).toBeInTheDocument();
    expect(screen.getByText("5%")).toBeInTheDocument();
    expect(screen.queryByText(/Día trabajado/i)).not.toBeInTheDocument();
    expect(screen.getByText("Cobro puntual (85% o más)")).toBeInTheDocument();
    expect(screen.getByText("+$20.00")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cobrador" }));
    expect(screen.getByText("Ana Gómez")).toBeInTheDocument();
    expect(screen.queryByText("Carlos Pérez")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Todos" }));
    const searchInput = screen.getByLabelText("Buscar colaborador en sueldos");
    fireEvent.change(searchInput, { target: { value: "Carlos" } });

    expect(screen.getByText("Carlos Pérez")).toBeInTheDocument();
    expect(screen.queryByText("Ana Gómez")).not.toBeInTheDocument();
  });

  it("renders homogenized Anticipos tab with AdvanceCard, no false partial discount, and delete modal for pending advances", () => {
    render(<NominasPage />);
    fireEvent.click(screen.getByRole("button", { name: /Anticipos/i }));

    expect(screen.getByText("Resumen de Anticipos")).toBeInTheDocument();
    expect(screen.getByLabelText("Buscar anticipos")).toBeInTheDocument();
    expect(screen.getByText("Reparación de moto de ruta")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();

    // Approved advance has compact Edit icon but NO Delete icon
    expect(screen.getByRole("button", { name: "Editar anticipo de Ana Gómez" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Eliminar anticipo de Ana Gómez" }),
    ).not.toBeInTheDocument();

    // Pending advance has Delete icon that opens confirmation Modal
    fireEvent.click(screen.getByRole("button", { name: "Eliminar anticipo de Carlos Pérez" }));
    expect(screen.getByText("Eliminar anticipo")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(handleDeleteAdvanceMock).toHaveBeenCalledWith("adv-pending");
  });
});

describe("NewPeriodModal", () => {
  it("allows selecting collaborator subsets by role preset or individual toggle", () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <NewPeriodModal
        open={true}
        onClose={vi.fn()}
        onSubmit={onSubmit}
        profiles={profilesFixture}
        currentUserId="usr-owner"
      />,
    );

    expect(screen.getByText("Personal incluido")).toBeInTheDocument();
    expect(screen.getByText("2 / 2")).toBeInTheDocument();

    // Select only Promotores
    fireEvent.click(screen.getByRole("button", { name: "Promotores" }));
    expect(screen.getByText("1 / 2")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Guardar/i }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        colaborador_ids: ["p-1"],
      }),
    );
  });
});

describe("PayoutModal", () => {
  const accountsFixture: CashAccount[] = [
    {
      id: "acc-usd",
      nombre: "Caja Chica USD",
      tipo: "efectivo_usd",
      moneda: "USD",
      saldo_actual_usd: 100,
      saldo_actual_ves: 4000,
      es_predeterminada: true,
      activo: true,
      created_at: "2026-01-01",
      updated_at: "2026-01-01",
    },
    {
      id: "acc-ves",
      nombre: "Banesco VES",
      tipo: "banco_ves",
      moneda: "VES",
      saldo_actual_usd: 1000,
      saldo_actual_ves: 40000,
      es_predeterminada: false,
      activo: true,
      created_at: "2026-01-01",
      updated_at: "2026-01-01",
    },
  ];

  it("filters accounts strictly by selected currency and warns on insufficient balance", () => {
    render(
      <PayoutModal
        open={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        period={{ ...activePeriodFixture, estado: "aprobada" }}
        accounts={accountsFixture}
        exchangeRate={40}
        currentUserId="usr-owner"
      />,
    );

    // USD selected by default: shows USD account, hides VES account, warns because $100 < $721
    expect(screen.getByRole("button", { name: /Caja Chica USD/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Banesco VES/i })).not.toBeInTheDocument();
    expect(screen.getByText(/menor al abono actual/i)).toBeInTheDocument();

    // Switch to VES: shows VES account, hides USD account, clears insufficient warning (40000 >= 28840)
    fireEvent.click(screen.getByRole("button", { name: /Bolívares \(VES\)/i }));
    expect(screen.getByRole("button", { name: /Banesco VES/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Caja Chica USD/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/menor al abono actual/i)).not.toBeInTheDocument();
  });
});

describe("CompensationConfigModal", () => {
  it("renders unified single-view layout with HeroAmountDisplay, sales, collections, and collapsible Bonos dropdown", () => {
    render(
      <CompensationConfigModal
        open={true}
        onClose={vi.fn()}
        profiles={profilesFixture}
        initialProfileId="p-2"
        onSave={vi.fn()}
      />,
    );

    expect(screen.getByText("Esquema de Pago")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Editar sueldo base por período/i })).toBeInTheDocument();
    // Sales and Collections are visible simultaneously in the same view (no tabs)
    expect(screen.getByText("Incentivo por ventas entregadas")).toBeInTheDocument();
    expect(screen.getByLabelText("Porcentaje sobre cobros verificados")).toBeInTheDocument();
    expect(screen.queryByLabelText("Tarifa por día trabajado en ruta")).not.toBeInTheDocument();

    // Bonos dropdown is expanded because collector has active BPP bonus
    expect(screen.getByText("Bonos adicionales")).toBeInTheDocument();
    expect(screen.getByText("Bono por cuenta cerrada")).toBeInTheDocument();
    expect(screen.getByText("Bono por volumen de cobranza")).toBeInTheDocument();
    expect(screen.getByLabelText("Meta mínima de cobro puntual")).toBeInTheDocument();

    // Toggle closed account bonus on via CapsuleToggle ("Sí")
    const closedGroup = screen.getByRole("group", { name: /Activar bono por cuenta cerrada/i });
    const yesBtn = closedGroup.querySelectorAll("button")[1];
    fireEvent.click(yesBtn);
    expect(screen.getByLabelText("Pago por cada cuenta cerrada")).toBeInTheDocument();

    // Collapse Bonos dropdown
    fireEvent.click(screen.getByRole("button", { name: /Bonos adicionales/i }));
    expect(screen.queryByText("Bono por cuenta cerrada")).not.toBeInTheDocument();
  });

  it("renders supervisor-specific route bonuses and collections in the same unified view", () => {
    const supervisorProfile: Profile = {
      ...profilesFixture[0],
      id: "sup-1",
      name: "Luis Supervisor",
      role: "supervisor",
      compensation: {
        baseSalaryUsd: 80,
        salesCommissionType: "none",
        salesCommissionValue: 0,
        collectionsCommissionType: "none",
        collectionsCommissionValue: 0,
        reactivatedClientBonusUsd: 5,
        closedOrderBonusUsd: 3,
      },
    };

    render(
      <CompensationConfigModal
        open={true}
        onClose={vi.fn()}
        profiles={[supervisorProfile]}
        initialProfileId="sup-1"
        onSave={vi.fn()}
      />,
    );

    expect(screen.getByLabelText("Pago por cada cliente reactivado")).toBeInTheDocument();
    expect(screen.getByLabelText("Pago por cada pedido cerrado")).toBeInTheDocument();
    expect(screen.getByText("Incentivo por cobranza verificada")).toBeInTheDocument();
  });
});

describe("AdvanceCard & AdvanceModal", () => {
  const accountsFixture: CashAccount[] = [
    {
      id: "acc-usd",
      nombre: "Caja Chica USD",
      tipo: "efectivo_usd",
      moneda: "USD",
      saldo_actual_usd: 500,
      saldo_actual_ves: 20000,
      activo: true,
      es_predeterminada: true,
      created_at: "2026-01-01",
      updated_at: "2026-01-01",
    },
  ];

  it("renders partial discount progress bar only when truly partially discounted", () => {
    const partialAdvance: PayrollAdvance = {
      ...advancesFixture[1],
      monto_usd: 60,
      saldo_restante_usd: 35,
    };

    render(
      <AdvanceCard
        advance={partialAdvance}
        collaboratorName="Ana Gómez"
        isOwnerOrAdmin={true}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.getByText("$25.00")).toBeInTheDocument();
    expect(screen.getByText("$35.00")).toBeInTheDocument();
  });

  it("orders AdvanceModal chips Fecha -> Colaborador -> Caja, omits fixed installment input, and allows custom reason", () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <AdvanceModal
        open={true}
        onClose={vi.fn()}
        onSubmit={onSubmit}
        profiles={profilesFixture}
        accounts={accountsFixture}
        currentUserId="usr-owner"
        isApprover={true}
      />,
    );

    // Chip order: Fecha first, Colaborador second, Caja third
    const chipButtons = screen
      .getAllByRole("button")
      .filter((btn) =>
        ["Fecha:", "Carlos Pérez", "Caja Chica USD"].some((txt) =>
          (btn.textContent ?? "").includes(txt),
        ),
      );
    expect(chipButtons.map((b) => b.textContent?.trim())).toEqual([
      expect.stringContaining("Fecha:"),
      "Carlos Pérez",
      "Caja Chica USD",
    ]);

    // Fixed installment input removed
    expect(screen.queryByLabelText(/Cuota máxima por nómina/i)).not.toBeInTheDocument();

    // Quick suggestion fills textarea, and custom reason can be typed freely
    const reasonInput = screen.getByLabelText(/Motivo del anticipo/i) as HTMLTextAreaElement;
    fireEvent.click(screen.getByRole("button", { name: "Viáticos" }));
    expect(reasonInput.value).toBe("Viáticos");

    fireEvent.change(reasonInput, { target: { value: "Compra de caucho trasero" } });
    expect(reasonInput.value).toBe("Compra de caucho trasero");
  });
});

describe("StaffCompensationCard", () => {
  it("renders clear fixed-salary and unconfigured states without chips", () => {
    const fixedProfile: Profile = {
      ...profilesFixture[0],
      id: "adm-1",
      name: "Laura Admin",
      role: "admin",
      compensation: {
        baseSalaryUsd: 200,
        salesCommissionType: "none",
        salesCommissionValue: 0,
        collectionsCommissionType: "none",
        collectionsCommissionValue: 0,
      },
    };

    const { rerender } = render(<StaffCompensationCard profile={fixedProfile} onEdit={vi.fn()} />);
    expect(screen.getByText("Solo sueldo fijo · sin comisiones ni bonos")).toBeInTheDocument();
    expect(screen.getByText("Base por nómina")).toBeInTheDocument();

    const unconfiguredProfile: Profile = {
      ...fixedProfile,
      compensation: undefined,
    };
    rerender(<StaffCompensationCard profile={unconfiguredProfile} onEdit={vi.fn()} />);
    expect(screen.getByText("Sin configurar · toca para definir")).toBeInTheDocument();

    rerender(<StaffCompensationCard profile={unconfiguredProfile} />);
    expect(screen.getByText("Sin configurar")).toBeInTheDocument();
  });

  it("updates payroll KPI totals and labels when switching top-bar currency from USD to EUR", () => {
    setReferenceCurrency("USD");
    render(<NominasPage />);

    expect(screen.getByText("Total a pagar USD")).toBeInTheDocument();
    expect(screen.getAllByText("$721.00").length).toBeGreaterThanOrEqual(1);

    act(() => {
      setReferenceCurrency("EUR");
    });

    expect(screen.getByText("Total a pagar EUR")).toBeInTheDocument();
    expect(screen.queryByText("$721.00")).not.toBeInTheDocument();
    expect(screen.getAllByText(/^€/).length).toBeGreaterThanOrEqual(1);

    act(() => {
      setReferenceCurrency("USD");
    });
  });
});
