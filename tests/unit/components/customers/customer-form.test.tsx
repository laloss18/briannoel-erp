import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CustomerForm, type CustomerFormValues } from "@/components/customers/customer-form";
import { isShortMapsUrl, parseCoordinatesInput } from "@/components/customers/location-input";

const baseValues: CustomerFormValues = {
  nombre: "",
  telefono: "",
  cedula_tipo: "V",
  cedula_numero: "",
  direccion: "",
  municipio_id: "",
  zona_id: "",
  zona_nueva: "",
  limite_credito: "80",
  consentimiento: false,
  foto_fachada: null,
  foto_cliente: null,
  foto_identidad: null,
  ubicacion: { latitud: "", longitud: "", fuente: null },
};

describe("parseCoordinatesInput", () => {
  it("parses comma-separated, parenthesized, and Google Maps URL coordinates", () => {
    expect(parseCoordinatesInput("10.162034, -68.007712")).toEqual({
      latitud: "10.162034",
      longitud: "-68.007712",
    });
    expect(parseCoordinatesInput("(10.480594, -66.903606)")).toEqual({
      latitud: "10.480594",
      longitud: "-66.903606",
    });
    expect(
      parseCoordinatesInput("https://www.google.com/maps/place/@10.49123,-66.87901,17z"),
    ).toEqual({
      latitud: "10.49123",
      longitud: "-66.87901",
    });
    expect(
      parseCoordinatesInput("10,1620 , -68,0077"),
    ).toEqual({
      latitud: "10.1620",
      longitud: "-68.0077",
    });
    expect(
      parseCoordinatesInput("10,1620, -68,0077"),
    ).toEqual({
      latitud: "10.1620",
      longitud: "-68.0077",
    });
    expect(parseCoordinatesInput("10,50")).toBeNull();
    expect(
      parseCoordinatesInput("https://www.google.com/maps/place/!3d10.480594!4d-66.903606"),
    ).toEqual({
      latitud: "10.480594",
      longitud: "-66.903606",
    });
    expect(parseCoordinatesInput("10,1620 , -68,0077")).toEqual({
      latitud: "10.1620",
      longitud: "-68.0077",
    });
    expect(parseCoordinatesInput("10,1620,-68,0077")).toEqual({
      latitud: "10.1620",
      longitud: "-68.0077",
    });
    expect(isShortMapsUrl("https://maps.app.goo.gl/abc123")).toBe(true);
    expect(parseCoordinatesInput("10,55")).toBeNull();
    expect(parseCoordinatesInput("99.5, -66.9")).toBeNull();
    expect(parseCoordinatesInput("texto sin coordenadas")).toBeNull();
  });
});

describe("CustomerForm", () => {
  it("renders short document prefix (V) without truncating and opens full labels on click", () => {
    render(<CustomerForm initialValues={baseValues} onSubmit={vi.fn()} />);

    const docBtn = screen.getByRole("button", { name: "Tipo de documento" });
    expect(docBtn).toHaveTextContent("V");
    expect(docBtn).not.toHaveTextContent("Venezolano");

    fireEvent.click(docBtn);
    expect(screen.getByRole("listbox", { name: "Tipos de documento" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: /J · Jurídico/i }));
    expect(docBtn).toHaveTextContent("J");
  });

  it("validates strict 11-digit national phone and rejects +58", () => {
    const onSubmit = vi.fn();
    render(<CustomerForm initialValues={baseValues} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText(/Nombre del cliente/i), {
      target: { value: "Abasto El Sol" },
    });
    fireEvent.change(screen.getByLabelText(/Cédula o RIF/i), {
      target: { value: "12345678" },
    });
    fireEvent.change(screen.getByLabelText(/Teléfono/i), {
      target: { value: "+58 412 123 4567" },
    });
    fireEvent.change(screen.getByLabelText(/Dirección/i), {
      target: { value: "Av. Bolívar 12" },
    });
    fireEvent.click(screen.getByRole("switch", { name: /Fuera de ubicación/i }));
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /^Guardar$/i }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(/sin \+58/i)).toBeInTheDocument();
  });

  it("supports pasting unified coordinates and toggling Fuera de ubicación switch", () => {
    const onSubmit = vi.fn();
    render(<CustomerForm initialValues={baseValues} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText(/Nombre del cliente/i), {
      target: { value: "Abasto El Sol" },
    });
    fireEvent.change(screen.getByLabelText(/Cédula o RIF/i), {
      target: { value: "12345678" },
    });
    fireEvent.change(screen.getByLabelText(/Teléfono/i), {
      target: { value: "0412 123 4567" },
    });
    fireEvent.change(screen.getByLabelText(/Dirección/i), {
      target: { value: "Av. Bolívar 12" },
    });
    fireEvent.click(screen.getByRole("checkbox"));

    // Paste unified coordinates directly
    fireEvent.change(screen.getByLabelText("Coordenadas"), {
      target: { value: "10.1620, -68.0077" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Guardar$/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0].ubicacion).toEqual({
      latitud: "10.1620",
      longitud: "-68.0077",
      fuente: "manual",
      omitida: false,
    });

    // Toggle Fuera de ubicación ON and submit again
    const toggle = screen.getByRole("switch", { name: /Fuera de ubicación/i });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText(/Se guardará sin ubicación/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Guardar$/i }));
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(onSubmit.mock.calls[1][0].ubicacion.omitida).toBe(true);
  });

  it("offers camera and gallery options when opening photo picker menu", () => {
    render(<CustomerForm initialValues={baseValues} onSubmit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /Fotos/i }));
    const photoButtons = screen.getAllByRole("button", { name: /Tomar o adjuntar foto/i });
    fireEvent.click(photoButtons[0]);

    expect(screen.getByRole("menu", { name: /Opciones de foto para Fachada/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Tomar foto/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Subir de galería/i })).toBeInTheDocument();
  });

  it("toggles between Paste and Clear buttons based on field value, pastes from clipboard, and hides confirmation chip", async () => {
    const readTextMock = vi.fn().mockResolvedValue("10,1620 , -68,0077");
    Object.defineProperty(navigator, "clipboard", {
      value: { readText: readTextMock },
      configurable: true,
    });

    render(<CustomerForm initialValues={baseValues} onSubmit={vi.fn()} />);

    const coordsInput = screen.getByRole("textbox", { name: "Coordenadas" });
    expect(screen.getByRole("button", { name: "Pegar coordenadas del portapapeles" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Limpiar coordenadas" })).not.toBeInTheDocument();

    // Shortened Maps URL triggers inline warning
    fireEvent.change(coordsInput, { target: { value: "https://maps.app.goo.gl/abc123" } });
    expect(screen.getByText(/Enlace corto sin coordenadas/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Limpiar coordenadas" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pegar coordenadas del portapapeles" })).not.toBeInTheDocument();

    // Clear restores Paste button
    fireEvent.click(screen.getByRole("button", { name: "Limpiar coordenadas" }));
    expect(screen.getByRole("button", { name: "Pegar coordenadas del portapapeles" })).toBeInTheDocument();

    // Clicking Paste reads clipboard and normalizes comma-decimal coordinates without showing bottom chip
    fireEvent.click(screen.getByRole("button", { name: "Pegar coordenadas del portapapeles" }));
    await vi.waitFor(() => {
      expect(coordsInput).toHaveValue("10.1620, -68.0077");
    });
    expect(screen.queryByText(/Origen:/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Ver mapa/i })).not.toBeInTheDocument();
  });

  it("uses 'Guardar' label in both create and edit modes", () => {
    const { rerender } = render(<CustomerForm mode="crear" initialValues={baseValues} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: /^Guardar$/i })).toBeInTheDocument();

    rerender(<CustomerForm mode="editar" initialValues={baseValues} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: /^Guardar$/i })).toBeInTheDocument();
  });

  it("renders styled SearchableListPopover dropdowns for Estado and Municipio and keeps Fotos chip visible", () => {
    const states = [
      {
        id: "st-dc",
        nombre: "Distrito Capital",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      {
        id: "st-ca",
        nombre: "Carabobo",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];
    const municipalities = [
      {
        id: "mun-lib",
        estado_id: "st-dc",
        nombre: "Libertador",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      {
        id: "mun-val",
        estado_id: "st-ca",
        nombre: "Valencia",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];
    const zones = [
      {
        id: "zon-cat",
        municipio_id: "mun-lib",
        nombre: "Catia",
        descripcion: null,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];

    const { container } = render(
      <CustomerForm
        initialValues={{ ...baseValues, foto_fachada: "data:image/webp;base64,abc" }}
        states={states}
        municipalities={municipalities}
        zones={zones}
        canManageCredit
        onSubmit={vi.fn()}
      />,
    );

    // No native <select> elements in the form
    expect(container.querySelectorAll("select")).toHaveLength(0);

    // Select a long state name via SearchableListPopover
    fireEvent.click(screen.getByRole("button", { name: "Estado" }));
    expect(screen.getByRole("listbox", { name: "Lista de estados" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Distrito Capital" }));

    // State chip shows compact label without 'Estado: ' prefix and Fotos chip stays accessible with count
    const geoChip = screen.getByRole("button", { name: "Estado: Distrito Capital" });
    expect(geoChip).toHaveTextContent("Distrito Capital");
    expect(geoChip).not.toHaveTextContent("Estado:");

    const creditChip = screen.getByRole("button", { name: /Límite de crédito/i });
    expect(creditChip).toHaveTextContent("Créd. $80");

    const photosChip = screen.getByRole("button", { name: /Fotos/i });
    expect(photosChip).toBeVisible();
    expect(photosChip).toHaveTextContent("1/3");

    // Municipality dropdown becomes enabled and lists municipalities for selected state
    const munBtn = screen.getByRole("button", { name: "Municipio" });
    expect(munBtn).toBeEnabled();
    fireEvent.click(munBtn);
    expect(screen.getByRole("listbox", { name: "Lista de municipios" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Libertador" }));
    expect(munBtn).toHaveTextContent("Libertador");

    // Zone dropdown uses the same SearchableListPopover and supports selecting and creating a zone
    const zoneBtn = screen.getByRole("button", { name: "Zona" });
    expect(zoneBtn).toBeEnabled();
    fireEvent.click(zoneBtn);
    expect(screen.getByRole("listbox", { name: "Lista de zonas" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Catia" }));
    expect(zoneBtn).toHaveTextContent("Catia");

    // Creating a new zone via footerAction
    fireEvent.click(zoneBtn);
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar zona" }), {
      target: { value: "El Paraíso" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Agregar zona nueva «El Paraíso»/i }));
    expect(zoneBtn).toHaveTextContent("El Paraíso");
    expect(screen.getByLabelText(/Nombre de la nueva zona/i)).toHaveValue("El Paraíso");

    // Photos chip opens photos section
    fireEvent.click(photosChip);
    expect(screen.getByText(/Fachada del negocio/i)).toBeInTheDocument();
  });
});
