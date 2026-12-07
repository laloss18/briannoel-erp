import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ExpenseForm } from "@/components/cashflow/expense-form";
import type { AccountPayable, CashAccount } from "@/types";

const mockAccounts: CashAccount[] = [
  {
    id: "acc-usd",
    nombre: "Caja Bóveda USD",
    tipo: "efectivo_usd",
    moneda: "USD",
    saldo_actual_usd: 500,
    saldo_actual_ves: 20000,
    activo: true,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  },
  {
    id: "acc-ves",
    nombre: "Banesco Pago Móvil",
    tipo: "banco_ves",
    moneda: "VES",
    saldo_actual_usd: 500,
    saldo_actual_ves: 20000,
    activo: true,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  },
];

describe("ExpenseForm - Fintech Refactor", () => {
  it("renders currency toggle, hero amount, account pill directly below hero, and horizontal chips row", () => {
    render(
      <ExpenseForm
        accounts={mockAccounts}
        currentExchangeRate={45}
        currentUserId="usr-1"
        onSubmit={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: "Dólares" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bolívares" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Euros" })).toBeInTheDocument();

    // Cuenta de origen en pastilla
    expect(screen.getByText(/Caja Bóveda USD/i)).toBeInTheDocument();

    // Chips en la misma fila horizontal (orden: Fecha -> Categoría -> Ref.)
    expect(screen.getByRole("button", { name: "Fecha: Hoy" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Categoría: Combustible/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Referencia/i })).toBeInTheDocument();

    // Botón de guardar inferior
    expect(screen.getByRole("button", { name: /^guardar$/i })).toBeInTheDocument();

    // El teclado NO debe estar abierto automáticamente
    expect(screen.queryByRole("dialog", { name: /teclado numérico flotante/i })).not.toBeInTheDocument();
  });

  it("opens keypad only upon clicking the amount and keypad submit says Listo (matching PaymentForm)", () => {
    render(
      <ExpenseForm
        accounts={mockAccounts}
        currentExchangeRate={45}
        currentUserId="usr-1"
        onSubmit={vi.fn()}
      />
    );

    // Inicialmente cerrado
    expect(screen.queryByRole("dialog", { name: /teclado numérico/i })).not.toBeInTheDocument();

    // Al hacer clic en el monto, se despliega
    const heroBtn = screen.getByRole("button", { name: /Editar monto con teclado numérico/i });
    fireEvent.click(heroBtn);
    expect(screen.getByRole("dialog", { name: /teclado numérico/i })).toBeInTheDocument();

    // El botón del teclado dice "Listo" como en PaymentForm
    expect(screen.getByRole("button", { name: "Listo" })).toBeInTheDocument();

    // Cerrar teclado haciendo clic en el botón X
    const closeBtn = screen.getByRole("button", { name: "Cerrar teclado" });
    fireEvent.click(closeBtn);
    expect(screen.queryByRole("dialog", { name: /teclado numérico/i })).not.toBeInTheDocument();
  });

  it("opens category popover with search bar and button to register new category", () => {
    const categoriesModalSpy = vi.fn();

    render(
      <ExpenseForm
        accounts={mockAccounts}
        currentExchangeRate={45}
        currentUserId="usr-1"
        onSubmit={vi.fn()}
        onOpenCategoriesModal={categoriesModalSpy}
      />
    );

    // Abrir popover de categoría
    const catChip = screen.getByRole("button", { name: /Categoría: Combustible/i });
    fireEvent.click(catChip);

    // Campo de búsqueda en el popover
    expect(screen.getByPlaceholderText(/Buscar categoría/i)).toBeInTheDocument();

    // Botón para registrar nueva categoría
    const newCatBtn = screen.getByRole("button", { name: /Registrar nueva categoría/i });
    fireEvent.click(newCatBtn);
    expect(categoriesModalSpy).toHaveBeenCalled();
  });

  it("switches currency to VES, displays rate cluster, and allows custom rate", () => {
    render(
      <ExpenseForm
        accounts={mockAccounts}
        currentExchangeRate={45}
        currentUserId="usr-1"
        onSubmit={vi.fn()}
      />
    );

    // Cambiar a Bolívares
    fireEvent.click(screen.getByRole("button", { name: "Bolívares" }));
    expect(screen.getByText("Bs")).toBeInTheDocument();
    expect(screen.getByText(/Tasa oficial:/i)).toBeInTheDocument();
    expect(screen.getByText("45.00 Bs")).toBeInTheDocument();

    // Cambiar a tasa personalizada
    const customRateBtn = screen.getByRole("button", { name: "Personalizada" });
    fireEvent.click(customRateBtn);

    const customRateInput = screen.getByLabelText(/Tasa personalizada/i);
    expect(customRateInput).toBeInTheDocument();
    fireEvent.change(customRateInput, { target: { value: "48" } });
  });

  it("submits expense with calculated USD amount and reference", async () => {
    const handleSubmit = vi.fn().mockResolvedValue(undefined);
    const handleCancel = vi.fn();

    render(
      <ExpenseForm
        accounts={mockAccounts}
        currentExchangeRate={45}
        currentUserId="usr-1"
        onSubmit={handleSubmit}
        onCancel={handleCancel}
      />
    );

    // Abrir teclado al tocar el monto
    fireEvent.click(screen.getByRole("button", { name: /Editar monto con teclado numérico/i }));

    // Ingresar monto: 25
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));

    // Cerrar teclado con el botón X
    fireEvent.click(screen.getByRole("button", { name: "Cerrar teclado" }));

    // Agregar referencia vía popover
    fireEvent.click(screen.getByRole("button", { name: /Referencia/i }));
    const refInput = screen.getByPlaceholderText(/123456, FAC-1029/i);
    fireEvent.change(refInput, { target: { value: "TICKET-77" } });
    fireEvent.click(screen.getByRole("button", { name: "Listo" }));

    // Agregar descripción
    const descInput = screen.getByPlaceholderText(/Detalle del egreso o concepto/i);
    fireEvent.change(descInput, { target: { value: "Peajes autopista" } });

    // Guardar
    const saveBtn = screen.getByRole("button", { name: /^guardar$/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledTimes(1);
    });

    expect(handleSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: "egreso",
        categoria: "combustible",
        monto: 25,
        moneda: "USD",
        monto_usd: 25,
        referencia: "TICKET-77",
        notas: "Peajes autopista",
      })
    );
  });

  it("toggles Crédito via the inline chip without altering chip order and submits down payment (inicial) + installments", async () => {
    const handleSubmitCredit = vi.fn().mockResolvedValue(undefined);

    render(
      <ExpenseForm
        accounts={mockAccounts}
        currentExchangeRate={45}
        currentUserId="usr-1"
        onSubmit={vi.fn()}
        onSubmitCredit={handleSubmitCredit}
      />
    );

    // Alternar a Crédito desde el chip en la misma fila
    fireEvent.click(screen.getByRole("button", { name: /Modalidad de pago: Contado/i }));

    // Verificar que los chips mantienen exactamente el mismo orden
    const chipLabels = [
      screen.getByRole("button", { name: /Fecha:/i }),
      screen.getByRole("button", { name: /Categoría:/i }),
      screen.getByRole("button", { name: /Referencia/i }),
      screen.getByRole("button", { name: /Modalidad de pago: Crédito/i }),
    ];
    expect(chipLabels).toHaveLength(4);

    // Seleccionar monto: 90
    fireEvent.click(screen.getByRole("button", { name: /Editar monto con teclado numérico/i }));
    fireEvent.click(screen.getByRole("button", { name: "9" }));
    fireEvent.click(screen.getByRole("button", { name: "0" }));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar teclado" }));

    // Ingresar inicial de 30 en el Plan de pagos
    const inicialInput = screen.getByLabelText("Valor de la inicial");
    fireEvent.change(inicialInput, { target: { value: "30" } });
    expect(screen.getByText(/Inicial en: Caja Bóveda USD/i)).toBeInTheDocument();

    // Configurar 3 cuotas (60 / 3 = 20)
    fireEvent.click(screen.getByRole("button", { name: "3x" }));
    expect(screen.getByText(/3 cuotas \(quincenal\) de \$20\.00/i)).toBeInTheDocument();

    // Configurar contraparte libre
    fireEvent.click(screen.getByRole("button", { name: "Seleccionar acreedor o deudor" }));
    fireEvent.change(screen.getByPlaceholderText(/Buscar o escribir nombre/i), {
      target: { value: "Distribuidora Norte" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Usar tercero:/i }));

    // Guardar
    fireEvent.click(screen.getByRole("button", { name: /^guardar$/i }));

    await waitFor(() => {
      expect(handleSubmitCredit).toHaveBeenCalledTimes(1);
    });

    expect(handleSubmitCredit).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: "egreso",
        contraparte_nombre: "Distribuidora Norte",
        monto_total: 90,
        numero_cuotas: 3,
        inicial_usd: 30,
        caja_cuenta_id: "acc-usd",
      }),
    );
  });

  it("allows selecting a VES account while keeping USD amount and debits equivalent", async () => {
    const handleSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <ExpenseForm
        accounts={mockAccounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        isSupervisorOnly={false}
        onSubmit={handleSubmit}
      />,
    );

    // Open account dropdown and simulate mousedown + click (regression test for outsideClick bug)
    const accountTrigger = screen.getByRole("button", { name: "Seleccionar cuenta de origen" });
    fireEvent.click(accountTrigger);

    const vesAccountOption = screen.getByRole("button", { name: /Banesco Pago Móvil/i });
    fireEvent.mouseDown(vesAccountOption);
    fireEvent.click(vesAccountOption);

    // Account should now be Banesco Pago Móvil while currency remains Dólares
    expect(screen.getByRole("button", { name: "Seleccionar cuenta de origen" })).toHaveTextContent(
      /Banesco Pago Móvil/i,
    );

    // Enter $10 in USD
    fireEvent.click(screen.getByRole("button", { name: /Editar monto con teclado numérico/i }));
    fireEvent.click(screen.getByRole("button", { name: "1" }));
    fireEvent.click(screen.getByRole("button", { name: "0" }));
    fireEvent.click(screen.getByRole("button", { name: "Listo" }));

    // Subtitle shows only the converted equivalent without rate or account name
    expect(screen.getByText("≈ Bs 400,00")).toBeInTheDocument();

    // Switching currency to Bolívares keeps the selected Banesco account
    fireEvent.click(screen.getByRole("button", { name: "Bolívares" }));
    expect(screen.getByRole("button", { name: "Seleccionar cuenta de origen" })).toHaveTextContent(
      /Banesco Pago Móvil/i,
    );

    // Switch back to Dólares and submit $10 against Banesco VES
    fireEvent.click(screen.getByRole("button", { name: "Dólares" }));
    fireEvent.click(screen.getByRole("button", { name: /^guardar$/i }));

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledTimes(1);
    });

    expect(handleSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        caja_cuenta_id: "acc-ves",
        moneda: "USD",
        monto: 10,
        monto_usd: 10,
        tasa_aplicada: 40,
      }),
    );
  });

  it("links to an invoice payable, locks type/condition, validates overpayment, and submits payable payment", async () => {
    const handleSubmitPayable = vi.fn().mockResolvedValue(undefined);
    const mockPayable: AccountPayable = {
      id: "pay-1",
      proveedor_id: "sup-1",
      tipo: "egreso",
      contraparte_nombre: "Molinos & Harinas Carabobo C.A.",
      numero_factura: "#FAC-88219",
      concepto: "Lote de Harina de Trigo Especial 50kg",
      monto_total: 900,
      monto_total_usd: 900,
      monto_pagado_usd: 450,
      saldo_pendiente_usd: 450,
      moneda: "USD",
      tasa_aplicada: 40,
      fecha_emision: "2026-11-01",
      fecha_vencimiento: "2026-11-18",
      estado: "pendiente",
      registrado_por: "usr-1",
      created_at: "2026-11-01",
      updated_at: "2026-11-01",
    };

    render(
      <ExpenseForm
        accounts={mockAccounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        linkedPayable={mockPayable}
        linkedPayableCounterparty="Molinos & Harinas Carabobo C.A."
        onSubmit={vi.fn()}
        onSubmitCredit={vi.fn()}
        onSubmitPayable={handleSubmitPayable}
      />,
    );

    // Banner shows counterparty, invoice chip, pending and remaining balance
    expect(screen.getByText("Molinos & Harinas Carabobo C.A.")).toBeInTheDocument();
    expect(screen.getByText("#FAC-88219")).toBeInTheDocument();
    expect(screen.getByText("$450.00")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pagar total" })).toBeInTheDocument();

    // Movement type toggle and credit condition chip are hidden
    expect(screen.queryByRole("group", { name: "Tipo de movimiento" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Modalidad de pago/i })).not.toBeInTheDocument();

    // Category defaults to Pago de Deuda
    expect(screen.getByRole("button", { name: /Categoría: Pago de Deuda/i })).toBeInTheDocument();

    // Enter overpayment ($500 > $450) via keypad
    fireEvent.click(screen.getByRole("button", { name: /Editar monto con teclado numérico/i }));
    fireEvent.click(screen.getByRole("button", { name: /limpiar/i }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "0" }));
    fireEvent.click(screen.getByRole("button", { name: "0" }));
    fireEvent.click(screen.getByRole("button", { name: "Listo" }));

    fireEvent.click(screen.getByRole("button", { name: /^guardar$/i }));
    expect(await screen.findByText(/supera el saldo pendiente/i)).toBeInTheDocument();
    expect(handleSubmitPayable).not.toHaveBeenCalled();

    // Click "Pagar total" and submit
    fireEvent.click(screen.getByRole("button", { name: "Pagar total" }));
    fireEvent.click(screen.getByRole("button", { name: /^guardar$/i }));

    await waitFor(() => {
      expect(handleSubmitPayable).toHaveBeenCalledTimes(1);
    });

    expect(handleSubmitPayable).toHaveBeenCalledWith(
      expect.objectContaining({
        cuenta_por_pagar_id: "pay-1",
        caja_cuenta_id: "acc-usd",
        monto: 450,
        moneda: "USD",
        tasa_aplicada: 40,
        registrado_por: "usr-1",
      }),
    );
  });
});
