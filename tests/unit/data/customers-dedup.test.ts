import { describe, expect, it } from "vitest";
import { MockDataProvider } from "@/lib/data/mock-provider";
import type { ClienteInput } from "@/lib/data/provider";

function baseCustomerInput(overrides: Partial<ClienteInput> = {}): ClienteInput {
  return {
    user_id: "u-1",
    nombre: "Cliente Prueba",
    cedula_tipo: "V",
    cedula_numero: "26390718",
    telefono: "04121234567",
    direccion: "Av. Principal #10",
    latitud: null,
    longitud: null,
    ubicacion_fuente: null,
    limite_credito: 100,
    score_crediticio: 50,
    consentimiento: true,
    foto_fachada: null,
    foto_cliente: null,
    foto_identidad: null,
    zona_id: null,
    ...overrides,
  };
}

describe("customer document deduplication", () => {
  it("rejects creating a duplicate active customer with the same normalized document", async () => {
    const provider = new MockDataProvider();
    const first = await provider.createCliente(baseCustomerInput({ nombre: "Luis Pinto" }));
    expect(first.cedula_numero).toBe("26390718");

    await expect(
      provider.createCliente(
        baseCustomerInput({
          nombre: "Luis Duplicado",
          cedula_numero: "26.390.718",
        }),
      ),
    ).rejects.toThrow(/ya existe un cliente registrado/i);
  });

  it("allows creating a customer when the previous match was soft-deleted", async () => {
    const provider = new MockDataProvider();
    const first = await provider.createCliente(baseCustomerInput({ nombre: "Luis Viejo" }));
    await provider.deleteCliente(first.id);

    expect(await provider.findClienteByDocumento("V", "26390718")).toBeNull();

    const second = await provider.createCliente(baseCustomerInput({ nombre: "Luis Nuevo" }));
    expect(second.id).not.toBe(first.id);
    expect((await provider.findClienteByDocumento("V", "26-390-718"))?.id).toBe(second.id);
  });

  it("allows updating a customer with their own document but blocks colliding with another active customer", async () => {
    const provider = new MockDataProvider();
    const first = await provider.createCliente(
      baseCustomerInput({ nombre: "Primero", cedula_numero: "11111111" }),
    );
    const second = await provider.createCliente(
      baseCustomerInput({ nombre: "Segundo", cedula_numero: "22222222" }),
    );

    const updatedSelf = await provider.updateCliente(first.id, {
      nombre: "Primero Editado",
      cedula_tipo: "V",
      cedula_numero: "11111111",
    });
    expect(updatedSelf.nombre).toBe("Primero Editado");

    await expect(
      provider.updateCliente(second.id, {
        cedula_tipo: "V",
        cedula_numero: "11.111.111",
      }),
    ).rejects.toThrow(/ya existe un cliente registrado/i);
  });
});
