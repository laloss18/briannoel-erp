"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Combobox } from "@/components/ui/combobox";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { municipioDe, municipiosDeEstado, zonasDeMunicipio } from "@/lib/geo";
import type { CedulaTipo, Estado, Municipio, Zona } from "@/types";
import { CEDULA_TIPO_LABELS, CEDULA_TIPOS } from "@/types";
import { FotoInput } from "./foto-input";
import { UbicacionInput, type UbicacionValor } from "./ubicacion-input";

export const ZONA_NUEVA = "__nueva__";

export interface ClienteFormValues {
  nombre: string;
  telefono: string;
  cedula_tipo: CedulaTipo;
  cedula_numero: string;
  direccion: string;
  municipio_id: string;
  zona_id: string;
  zona_nueva: string;
  limite_credito: string;
  consentimiento: boolean;
  foto_fachada: string | null;
  foto_cliente: string | null;
  foto_identidad: string | null;
  ubicacion: UbicacionValor;
}

export interface ClienteFormProps {
  modo: "crear" | "editar";
  valoresIniciales: ClienteFormValues;
  estados: Estado[];
  municipios: Municipio[];
  zonas: Zona[];
  puedeGestionarCredito: boolean;
  enviando: boolean;
  onCancelar: () => void;
  onSubmit: (valores: ClienteFormValues) => void;
}

type Errores = Partial<Record<keyof ClienteFormValues | "ubicacion", string>>;

function validar(valores: ClienteFormValues, puedeGestionarCredito: boolean): Errores {
  const errores: Errores = {};
  if (!valores.nombre.trim()) errores.nombre = "Escribe el nombre del cliente o del negocio.";
  if (!valores.telefono.trim()) errores.telefono = "Escribe un número de teléfono.";
  if (!valores.cedula_numero.trim()) {
    errores.cedula_numero = "Escribe el número de cédula o RIF.";
  } else if (!/^[0-9]+$/.test(valores.cedula_numero.trim())) {
    errores.cedula_numero = "Usa solo números, sin puntos ni guiones.";
  }
  if (!valores.direccion.trim()) errores.direccion = "Escribe la dirección donde está el cliente.";
  if (valores.zona_id === ZONA_NUEVA && !valores.zona_nueva.trim()) {
    errores.zona_nueva = "Escribe el nombre del barrio o sector.";
  }

  const lat = Number(valores.ubicacion.latitud);
  const lng = Number(valores.ubicacion.longitud);
  if (!valores.ubicacion.latitud.trim() || !valores.ubicacion.longitud.trim() || Number.isNaN(lat) || Number.isNaN(lng)) {
    errores.ubicacion = "Necesitamos la ubicación. Usa el botón de GPS o escríbela manualmente.";
  }

  if (!valores.consentimiento) {
    errores.consentimiento = "Debes marcar el consentimiento para guardar los datos del cliente.";
  }

  if (puedeGestionarCredito) {
    const limite = Number(valores.limite_credito);
    if (!valores.limite_credito.trim() || Number.isNaN(limite) || limite < 0) {
      errores.limite_credito = "El límite de crédito debe ser un número igual o mayor a 0.";
    }
  }

  return errores;
}

export function ClienteForm({
  modo,
  valoresIniciales,
  estados,
  municipios,
  zonas,
  puedeGestionarCredito,
  enviando,
  onCancelar,
  onSubmit,
}: ClienteFormProps) {
  const [valores, setValores] = useState<ClienteFormValues>(valoresIniciales);
  const [errores, setErrores] = useState<Errores>({});
  const [intentado, setIntentado] = useState(false);

  const zonaInicial = valoresIniciales.zona_id
    ? zonas.find((z) => z.id === valoresIniciales.zona_id) ?? null
    : null;
  const municipioInicial = municipioDe(zonaInicial, municipios);
  const [estadoId, setEstadoId] = useState<string>(municipioInicial?.estado_id ?? "");
  const [municipioId, setMunicipioId] = useState<string>(
    valoresIniciales.municipio_id || municipioInicial?.id || "",
  );

  const municipiosFiltrados = useMemo(
    () => (estadoId ? municipiosDeEstado(municipios, estadoId) : []),
    [estadoId, municipios],
  );
  const zonasFiltradas = useMemo(
    () => (municipioId ? zonasDeMunicipio(zonas, municipioId) : []),
    [municipioId, zonas],
  );

  const [zonaTexto, setZonaTexto] = useState(() => {
    if (valoresIniciales.zona_id === ZONA_NUEVA) return valoresIniciales.zona_nueva;
    return zonas.find((z) => z.id === valoresIniciales.zona_id)?.nombre ?? "";
  });

  function set<K extends keyof ClienteFormValues>(campo: K, valor: ClienteFormValues[K]) {
    setValores((prev) => ({ ...prev, [campo]: valor }));
    if (intentado) {
      setErrores((prev) => ({ ...prev, [campo]: undefined }));
    }
  }

  function cambiarZonaTexto(t: string) {
    setZonaTexto(t);
    if (!t.trim()) {
      if (valores.zona_id) set("zona_id", "");
      if (valores.zona_nueva) set("zona_nueva", "");
      return;
    }
    if (valores.zona_id === ZONA_NUEVA) {
      set("zona_nueva", t);
    } else if (valores.zona_id) {
      set("zona_id", "");
    }
  }

  function manejarEnvio(event: FormEvent) {
    event.preventDefault();
    setIntentado(true);
    const resultado = validar(valores, puedeGestionarCredito);
    setErrores(resultado);
    if (Object.keys(resultado).length === 0) {
      onSubmit(valores);
    }
  }

  return (
    <form onSubmit={manejarEnvio} className="flex flex-col gap-5 pb-28 max-w-3xl mx-auto" noValidate>
      <Card className="flex flex-col gap-4 p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-foreground">1. Datos del cliente y contacto</h2>
        <Field label="Nombre del cliente o negocio" htmlFor="nombre" required error={errores.nombre}>
          <Input
            id="nombre"
            value={valores.nombre}
            onChange={(e) => set("nombre", e.target.value)}
            placeholder="Ej: Doña Carmen — Almacén La Esquina"
            autoComplete="off"
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Cédula o RIF" htmlFor="cedula" required error={errores.cedula_numero}>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select
                aria-label="Tipo de documento"
                value={valores.cedula_tipo}
                onChange={(e) => set("cedula_tipo", e.target.value as CedulaTipo)}
                className="w-full sm:w-36"
              >
                {CEDULA_TIPOS.map((tipo) => (
                  <option key={tipo} value={tipo}>
                    {CEDULA_TIPO_LABELS[tipo]}
                  </option>
                ))}
              </Select>
              <Input
                id="cedula"
                inputMode="numeric"
                value={valores.cedula_numero}
                onChange={(e) => set("cedula_numero", e.target.value)}
                placeholder="Ej: 12345678"
              />
            </div>
          </Field>

          <Field label="Teléfono" htmlFor="telefono" required error={errores.telefono}>
            <Input
              id="telefono"
              type="tel"
              inputMode="tel"
              value={valores.telefono}
              onChange={(e) => set("telefono", e.target.value)}
              placeholder="Ej: +58 412 000 0000"
            />
          </Field>
        </div>

        <Field label="Dirección" htmlFor="direccion" required error={errores.direccion}>
          <Input
            id="direccion"
            value={valores.direccion}
            onChange={(e) => set("direccion", e.target.value)}
            placeholder="Ej: Av. Bolívar, local 3, Valencia"
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Estado" htmlFor="estado">
            <Select
              id="estado"
              value={estadoId}
              onChange={(e) => {
                setEstadoId(e.target.value);
                setMunicipioId("");
                set("municipio_id", "");
                set("zona_id", "");
                set("zona_nueva", "");
                setZonaTexto("");
              }}
            >
              <option value="">Sin estado</option>
              {estados.map((estado) => (
                <option key={estado.id} value={estado.id}>
                  {estado.nombre}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Municipio" htmlFor="municipio" hint="Elige primero el estado.">
            <Select
              id="municipio"
              value={municipioId}
              disabled={!estadoId}
              onChange={(e) => {
                setMunicipioId(e.target.value);
                set("municipio_id", e.target.value);
                set("zona_id", "");
                set("zona_nueva", "");
                setZonaTexto("");
              }}
            >
              <option value="">Sin municipio</option>
              {municipiosFiltrados.map((municipio) => (
                <option key={municipio.id} value={municipio.id}>
                  {municipio.nombre}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field
          label="Zona"
          htmlFor="zona"
          hint="Escribe para buscar. Si no está en la lista, pulsa «Agregar zona nueva». Déjalo vacío si no aplica."
        >
          <Combobox
            id="zona"
            texto={zonaTexto}
            onTextoChange={cambiarZonaTexto}
            valorSeleccion={valores.zona_id}
            opciones={zonasFiltradas.map((z) => ({ value: z.id, label: z.nombre }))}
            onSelect={(o) => {
              setZonaTexto(o.label);
              set("zona_id", o.value);
              if (valores.zona_id === ZONA_NUEVA) set("zona_nueva", "");
            }}
            onCrear={(t) => {
              setZonaTexto(t);
              set("zona_id", ZONA_NUEVA);
              set("zona_nueva", t);
            }}
            etiquetaCrear={(t) => `Agregar zona nueva «${t}»`}
            placeholder={municipioId ? "Ej: Barrio San José" : "Elige el estado y el municipio"}
            disabled={!municipioId}
          />
        </Field>

        {valores.zona_id === ZONA_NUEVA ? (
          <Field
            label="Nombre de la nueva zona"
            htmlFor="zona-nueva"
            required
            error={errores.zona_nueva}
            hint="Ej: Urbanización El Trébol, Barrio La Vega, Sector Los Samanes."
          >
            <Input
              id="zona-nueva"
              value={valores.zona_nueva}
              onChange={(e) => set("zona_nueva", e.target.value)}
              placeholder="Ej: Barrio San José"
            />
          </Field>
        ) : null}

        <UbicacionInput
          value={valores.ubicacion}
          error={errores.ubicacion}
          onChange={(ubicacion) => set("ubicacion", ubicacion)}
        />
      </Card>

      {puedeGestionarCredito ? (
        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-foreground">2. Condiciones de crédito</h2>
          <Field
            label="Límite de crédito (USD)"
            htmlFor="limite"
            required
            error={errores.limite_credito}
            hint="Por defecto se sugiere 40 unidades por el precio de venta a crédito. Puedes ajustarlo."
          >
            <Input
              id="limite"
              inputMode="decimal"
              value={valores.limite_credito}
              onChange={(e) => set("limite_credito", e.target.value)}
              placeholder="Ej: 80"
            />
          </Field>
          <p className="text-sm text-muted">
            El score crediticio se calcula automáticamente según el comportamiento del cliente.
          </p>
        </Card>
      ) : null}

      <Card className="flex flex-col gap-4 p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-foreground">
          {puedeGestionarCredito ? "3. Fotos" : "2. Fotos"}{" "}
          <span className="text-sm font-normal text-muted">(puedes omitirlas)</span>
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FotoInput
            etiqueta="Fachada del negocio"
            value={valores.foto_fachada}
            onChange={(v) => set("foto_fachada", v)}
          />
          <FotoInput
            etiqueta="Documento de identidad (frente)"
            value={valores.foto_identidad}
            onChange={(v) => set("foto_identidad", v)}
          />
          <FotoInput
            etiqueta="Cliente"
            value={valores.foto_cliente}
            onChange={(v) => set("foto_cliente", v)}
          />
        </div>
      </Card>

      <section>
        <label className="flex items-start gap-3 rounded-2xl border border-border/80 bg-surface p-4 shadow-soft cursor-pointer">
          <input
            type="checkbox"
            checked={valores.consentimiento}
            onChange={(e) => set("consentimiento", e.target.checked)}
            className="mt-0.5 h-6 w-6 shrink-0 accent-primary"
          />
          <span className="flex flex-col gap-1">
            <span className="flex items-center gap-1.5 text-base font-medium text-foreground">
              <Check className="h-4 w-4 text-success" aria-hidden />
              El cliente autoriza guardar sus datos
            </span>
            <span className="text-sm text-muted">
              Fotos y datos personales se guardan de forma protegida.
            </span>
          </span>
        </label>
        {errores.consentimiento ? (
          <p className="mt-1.5 text-sm font-medium text-danger">{errores.consentimiento}</p>
        ) : null}
      </section>

      <div className="sticky bottom-16 md:bottom-4 z-20 -mx-2 rounded-2xl border border-border/80 bg-surface/95 p-3 shadow-float backdrop-blur-md flex gap-3">
        <Button variant="secondary" size="lg" onClick={onCancelar} disabled={enviando} className="flex-1">
          Cancelar
        </Button>
        <Button type="submit" size="lg" disabled={enviando} className="flex-[2]">
          {enviando ? <Spinner className="h-5 w-5" /> : null}
          {modo === "crear" ? "Guardar cliente" : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
