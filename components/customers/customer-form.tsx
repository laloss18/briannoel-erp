"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Camera, Check, DollarSign, MapPin } from "lucide-react";
import { AttributeChipRow } from "@/components/ui/attribute-chip-row";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Combobox } from "@/components/ui/combobox";
import { CompactFieldRow } from "@/components/ui/compact-field-row";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  getMunicipalitiesByState,
  getMunicipalityForZone,
  getZonesByMunicipality,
} from "@/lib/domain/geo";
import {
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_LABELS,
  type DocumentType,
  type Municipality,
  type State,
  type Zone,
} from "@/types";
import { LocationInput, type LocationValue } from "./location-input";
import { PhotoInput } from "./photo-input";

export const NEW_ZONE_SENTINEL = "__nueva__";
export const NEW_ZONE_VALUE = NEW_ZONE_SENTINEL;

export interface CustomerFormValues {
  nombre: string;
  telefono: string;
  cedula_tipo: DocumentType;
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
  ubicacion: LocationValue;
}

export interface CustomerFormProps {
  modo?: "crear" | "editar";
  mode?: "crear" | "editar";
  valoresIniciales?: CustomerFormValues;
  initialValues?: CustomerFormValues;
  estados?: State[];
  states?: State[];
  municipios?: Municipality[];
  municipalities?: Municipality[];
  zonas?: Zone[];
  zones?: Zone[];
  puedeGestionarCredito?: boolean;
  canManageCredit?: boolean;
  enviando?: boolean;
  submitting?: boolean;
  onCancelar?: () => void;
  onCancel?: () => void;
  onSubmit: (values: CustomerFormValues) => void | Promise<void>;
}

type ValidationErrors = Partial<Record<keyof CustomerFormValues | "ubicacion", string>>;

function validateCustomerForm(
  values: CustomerFormValues,
  canManageCredit: boolean,
): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!values.nombre.trim()) errors.nombre = "Escribe el nombre del cliente o del negocio.";
  if (!values.telefono.trim()) errors.telefono = "Escribe un número de teléfono.";
  if (!values.cedula_numero.trim()) {
    errors.cedula_numero = "Escribe el número de cédula o RIF.";
  } else if (!/^[0-9]+$/.test(values.cedula_numero.trim())) {
    errors.cedula_numero = "Usa solo números, sin puntos ni guiones.";
  }
  if (!values.direccion.trim()) errors.direccion = "Escribe la dirección donde está el cliente.";
  if (values.zona_id === NEW_ZONE_SENTINEL && !values.zona_nueva.trim()) {
    errors.zona_nueva = "Escribe el nombre del barrio o sector.";
  }

  const lat = Number(values.ubicacion.latitud);
  const lng = Number(values.ubicacion.longitud);
  if (
    !values.ubicacion.latitud.trim() ||
    !values.ubicacion.longitud.trim() ||
    Number.isNaN(lat) ||
    Number.isNaN(lng)
  ) {
    errors.ubicacion = "Necesitamos la ubicación. Usa el botón de GPS o escríbela manualmente.";
  }

  if (!values.consentimiento) {
    errors.consentimiento = "Debes marcar el consentimiento para guardar los datos del cliente.";
  }

  if (canManageCredit) {
    const creditLimit = Number(values.limite_credito);
    if (!values.limite_credito.trim() || Number.isNaN(creditLimit) || creditLimit < 0) {
      errors.limite_credito = "El límite de crédito debe ser un número igual o mayor a 0.";
    }
  }

  return errors;
}

const EMPTY_STATES: State[] = [];
const EMPTY_MUNICIPALITIES: Municipality[] = [];
const EMPTY_ZONES: Zone[] = [];

export function CustomerForm({
  modo,
  mode,
  valoresIniciales,
  initialValues,
  estados,
  states,
  municipios,
  municipalities,
  zonas,
  zones,
  puedeGestionarCredito,
  canManageCredit,
  enviando,
  submitting,
  onCancelar,
  onCancel,
  onSubmit,
}: CustomerFormProps) {
  const activeMode = mode ?? modo ?? "crear";
  const activeInitial = initialValues ?? valoresIniciales!;
  const activeStates = states ?? estados ?? EMPTY_STATES;
  const activeMunicipalities = municipalities ?? municipios ?? EMPTY_MUNICIPALITIES;
  const activeZones = zones ?? zonas ?? EMPTY_ZONES;
  const activeCanManageCredit = Boolean(canManageCredit ?? puedeGestionarCredito);
  const activeSubmitting = Boolean(submitting ?? enviando);
  const handleCancel = onCancel ?? onCancelar ?? (() => {});

  const [values, setValues] = useState<CustomerFormValues>(activeInitial);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [showGeoSection, setShowGeoSection] = useState(true);
  const [showPhotosSection, setShowPhotosSection] = useState(true);

  const initialZone = activeInitial.zona_id
    ? (activeZones.find((z) => z.id === activeInitial.zona_id) ?? null)
    : null;
  const initialMunicipality = getMunicipalityForZone(initialZone, activeMunicipalities);
  const [stateId, setStateId] = useState<string>(initialMunicipality?.estado_id ?? "");
  const [municipalityId, setMunicipalityId] = useState<string>(
    activeInitial.municipio_id || initialMunicipality?.id || "",
  );

  const filteredMunicipalities = useMemo(
    () => (stateId ? getMunicipalitiesByState(activeMunicipalities, stateId) : []),
    [stateId, activeMunicipalities],
  );
  const filteredZones = useMemo(
    () => (municipalityId ? getZonesByMunicipality(activeZones, municipalityId) : []),
    [municipalityId, activeZones],
  );

  const [zoneText, setZoneText] = useState(() => {
    if (activeInitial.zona_id === NEW_ZONE_SENTINEL) return activeInitial.zona_nueva;
    return activeZones.find((z) => z.id === activeInitial.zona_id)?.nombre ?? "";
  });

  function setField<K extends keyof CustomerFormValues>(field: K, value: CustomerFormValues[K]) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (submittedOnce) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function handleZoneTextChange(text: string) {
    setZoneText(text);
    if (!text.trim()) {
      if (values.zona_id) setField("zona_id", "");
      if (values.zona_nueva) setField("zona_nueva", "");
      return;
    }
    if (values.zona_id === NEW_ZONE_SENTINEL) {
      setField("zona_nueva", text);
    } else if (values.zona_id) {
      setField("zona_id", "");
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmittedOnce(true);
    const validationResult = validateCustomerForm(values, activeCanManageCredit);
    setErrors(validationResult);
    if (Object.keys(validationResult).length === 0) {
      onSubmit(values);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-5 pb-28 max-w-3xl mx-auto"
      noValidate
    >
      <Card className="flex flex-col gap-4 p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-foreground">1. Datos del cliente y contacto</h2>
        <Field label="Nombre del cliente o negocio" htmlFor="nombre" required error={errors.nombre}>
          <Input
            id="nombre"
            value={values.nombre}
            onChange={(e) => setField("nombre", e.target.value)}
            placeholder="Ej: Doña Carmen — Almacén La Esquina"
            autoComplete="off"
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Cédula o RIF" htmlFor="cedula" required error={errors.cedula_numero}>
            <div className="flex gap-2 items-center">
              <Select
                aria-label="Tipo de documento"
                value={values.cedula_tipo}
                onChange={(e) => setField("cedula_tipo", e.target.value as DocumentType)}
                className="w-24 shrink-0 font-bold"
              >
                {DOCUMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {DOCUMENT_TYPE_LABELS[type]}
                  </option>
                ))}
              </Select>
              <Input
                id="cedula"
                inputMode="numeric"
                value={values.cedula_numero}
                onChange={(e) => setField("cedula_numero", e.target.value)}
                placeholder="Ej: 12345678"
                className="flex-1 min-w-0"
              />
            </div>
          </Field>

          <Field label="Teléfono" htmlFor="telefono" required error={errors.telefono}>
            <Input
              id="telefono"
              type="tel"
              inputMode="tel"
              value={values.telefono}
              onChange={(e) => setField("telefono", e.target.value)}
              placeholder="Ej: +58 412 000 0000"
            />
          </Field>
        </div>

        <Field label="Dirección" htmlFor="direccion" required error={errors.direccion}>
          <Input
            id="direccion"
            value={values.direccion}
            onChange={(e) => setField("direccion", e.target.value)}
            placeholder="Ej: Av. Bolívar, local 3, Valencia"
          />
        </Field>

        <AttributeChipRow
          chips={[
            {
              id: "geo",
              label: stateId
                ? `Estado: ${activeStates.find((s) => s.id === stateId)?.nombre ?? ""}`
                : "Zona geográfica",
              icon: <MapPin className="h-3.5 w-3.5" />,
              active: showGeoSection,
              onClick: () => setShowGeoSection((prev) => !prev),
            },
            ...(activeCanManageCredit
              ? [
                  {
                    id: "credito",
                    label: `Crédito: $${values.limite_credito || "0"} USD`,
                    icon: <DollarSign className="h-3.5 w-3.5" />,
                    active: true,
                    onClick: () => {},
                  },
                ]
              : []),
            {
              id: "fotos",
              label: "Fotos opcionales",
              icon: <Camera className="h-3.5 w-3.5" />,
              active: showPhotosSection,
              onClick: () => setShowPhotosSection((prev) => !prev),
            },
          ]}
        />

        {showGeoSection ? (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <CompactFieldRow label="Estado">
                <Select
                  id="estado"
                  aria-label="Estado"
                  value={stateId}
                  onChange={(e) => {
                    setStateId(e.target.value);
                    setMunicipalityId("");
                    setField("municipio_id", "");
                    setField("zona_id", "");
                    setField("zona_nueva", "");
                    setZoneText("");
                  }}
                  className="h-9 min-h-[36px] text-xs font-semibold"
                >
                  <option value="">Sin estado</option>
                  {activeStates.map((state) => (
                    <option key={state.id} value={state.id}>
                      {state.nombre}
                    </option>
                  ))}
                </Select>
              </CompactFieldRow>

              <CompactFieldRow label="Municipio">
                <Select
                  id="municipio"
                  aria-label="Municipio"
                  value={municipalityId}
                  disabled={!stateId}
                  onChange={(e) => {
                    setMunicipalityId(e.target.value);
                    setField("municipio_id", e.target.value);
                    setField("zona_id", "");
                    setField("zona_nueva", "");
                    setZoneText("");
                  }}
                  className="h-9 min-h-[36px] text-xs font-semibold"
                >
                  <option value="">Sin municipio</option>
                  {filteredMunicipalities.map((municipality) => (
                    <option key={municipality.id} value={municipality.id}>
                      {municipality.nombre}
                    </option>
                  ))}
                </Select>
              </CompactFieldRow>
            </div>

            <Field
              label="Zona"
              htmlFor="zona"
              hint="Escribe para buscar. Si no está en la lista, pulsa «Agregar zona nueva». Déjalo vacío si no aplica."
            >
              <Combobox
                id="zona"
                texto={zoneText}
                onTextoChange={handleZoneTextChange}
                valorSeleccion={values.zona_id}
                opciones={filteredZones.map((z) => ({ value: z.id, label: z.nombre }))}
                onSelect={(option) => {
                  setZoneText(option.label);
                  setField("zona_id", option.value);
                  if (values.zona_id === NEW_ZONE_SENTINEL) setField("zona_nueva", "");
                }}
                onCrear={(text) => {
                  setZoneText(text);
                  setField("zona_id", NEW_ZONE_SENTINEL);
                  setField("zona_nueva", text);
                }}
                etiquetaCrear={(text) => `Agregar zona nueva «${text}»`}
                placeholder={
                  municipalityId ? "Ej: Barrio San José" : "Elige el estado y el municipio"
                }
                disabled={!municipalityId}
              />
            </Field>
          </div>
        ) : null}

        {values.zona_id === NEW_ZONE_SENTINEL ? (
          <Field
            label="Nombre de la nueva zona"
            htmlFor="zona-nueva"
            required
            error={errors.zona_nueva}
            hint="Ej: Urbanización El Trébol, Barrio La Vega, Sector Los Samanes."
          >
            <Input
              id="zona-nueva"
              value={values.zona_nueva}
              onChange={(e) => setField("zona_nueva", e.target.value)}
              placeholder="Ej: Barrio San José"
            />
          </Field>
        ) : null}

        <LocationInput
          value={values.ubicacion}
          error={errors.ubicacion}
          onChange={(location) => setField("ubicacion", location)}
        />
      </Card>

      {puedeGestionarCredito ? (
        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-foreground">2. Condiciones de crédito</h2>
          <Field
            label="Límite de crédito (USD)"
            htmlFor="limite"
            required
            error={errors.limite_credito}
            hint="Por defecto se sugiere 40 unidades por el precio de venta a crédito. Puedes ajustarlo o usar los valores rápidos."
          >
            <Input
              id="limite"
              inputMode="decimal"
              value={values.limite_credito}
              onChange={(e) => setField("limite_credito", e.target.value)}
              placeholder="Ej: 80"
            />
            <div className="flex flex-wrap gap-1.5 pt-2">
              {["50", "100", "200", "500"].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setField("limite_credito", preset)}
                  className={`px-3 py-1 text-xs font-bold rounded-full border transition-all cursor-pointer ${
                    values.limite_credito === preset
                      ? "bg-primary text-white border-primary shadow-xs"
                      : "bg-surface-muted/60 text-muted border-border/60 hover:border-primary/50"
                  }`}
                >
                  ${preset} USD
                </button>
              ))}
            </div>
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
          <PhotoInput
            etiqueta="Fachada del negocio"
            value={values.foto_fachada}
            onChange={(v) => setField("foto_fachada", v)}
          />
          <PhotoInput
            etiqueta="Documento de identidad (frente)"
            value={values.foto_identidad}
            onChange={(v) => setField("foto_identidad", v)}
          />
          <PhotoInput
            etiqueta="Cliente"
            value={values.foto_cliente}
            onChange={(v) => setField("foto_cliente", v)}
          />
        </div>
      </Card>

      <section>
        <label className="flex items-start gap-3 rounded-2xl border border-border/80 bg-surface p-4 shadow-soft cursor-pointer">
          <input
            type="checkbox"
            checked={values.consentimiento}
            onChange={(e) => setField("consentimiento", e.target.checked)}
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
        {errors.consentimiento ? (
          <p className="mt-1.5 text-sm font-medium text-danger">{errors.consentimiento}</p>
        ) : null}
      </section>

      <div className="sticky bottom-4 z-20 -mx-2 rounded-2xl border border-border/80 bg-surface/95 p-3 shadow-float backdrop-blur-md flex gap-3">
        <Button
          variant="secondary"
          size="lg"
          onClick={handleCancel}
          disabled={activeSubmitting}
          className="flex-1"
        >
          Cancelar
        </Button>
        <Button type="submit" size="lg" disabled={activeSubmitting} className="flex-[2]">
          {activeSubmitting ? <Spinner className="h-5 w-5" /> : null}
          {activeMode === "crear" ? "Guardar cliente" : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}

export const ZONA_NUEVA = NEW_ZONE_SENTINEL;
export type ClienteFormValues = CustomerFormValues;
export type ClienteFormProps = CustomerFormProps;
export const ClienteForm = CustomerForm;
