"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Camera,
  Check,
  ChevronDown,
  DollarSign,
  ExternalLink,
  MapPin,
  Plus,
  X,
} from "lucide-react";
import { AttributeChipRow } from "@/components/ui/attribute-chip-row";
import { Card } from "@/components/ui/card";
import { CompactFieldRow } from "@/components/ui/compact-field-row";
import { Field } from "@/components/ui/field";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { Input } from "@/components/ui/input";
import { SearchableListPopover } from "@/components/ui/searchable-list-popover";
import { getDataProvider } from "@/lib/data";
import { validateVenezuelanPhone } from "@/lib/domain/customer-validation";
import {
  getMunicipalitiesByState,
  getMunicipalityForZone,
  getZonesByMunicipality,
} from "@/lib/domain/geo";
import { cn } from "@/lib/utils/cn";
import {
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_LABELS,
  type Customer,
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
  concesion_premio_habitual?: boolean;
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
  canManageConcession?: boolean;
  enviando?: boolean;
  submitting?: boolean;
  excludeCustomerId?: string;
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
  const phoneCheck = validateVenezuelanPhone(values.telefono);
  if (!phoneCheck.valid) {
    errors.telefono = phoneCheck.error;
  }
  if (!values.cedula_numero.trim()) {
    errors.cedula_numero = "Escribe el número de cédula o RIF.";
  } else if (!/^[0-9]+$/.test(values.cedula_numero.trim())) {
    errors.cedula_numero = "Usa solo números, sin puntos ni guiones.";
  }
  if (!values.direccion.trim()) errors.direccion = "Escribe la dirección donde está el cliente.";
  if (values.zona_id === NEW_ZONE_SENTINEL && !values.zona_nueva.trim()) {
    errors.zona_nueva = "Escribe el nombre del barrio o sector.";
  }

  if (!values.ubicacion.omitida) {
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
  canManageConcession = false,
  enviando,
  submitting,
  excludeCustomerId,
  onCancelar,
  onCancel,
  onSubmit,
}: CustomerFormProps) {
  const activeInitial = initialValues ?? valoresIniciales!;
  const activeStates = states ?? estados ?? EMPTY_STATES;
  const activeMunicipalities = municipalities ?? municipios ?? EMPTY_MUNICIPALITIES;
  const activeZones = zones ?? zonas ?? EMPTY_ZONES;
  const activeCanManageCredit = Boolean(canManageCredit ?? puedeGestionarCredito);
  const activeSubmitting = Boolean(submitting ?? enviando);
  const handleCancel = onCancel ?? onCancelar ?? (() => {});
  const isEditMode = (mode ?? modo) === "editar";
  const hasInitialPhotos = Boolean(
    activeInitial.foto_fachada || activeInitial.foto_cliente || activeInitial.foto_identidad,
  );

  const [values, setValues] = useState<CustomerFormValues>(activeInitial);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [duplicateMatch, setDuplicateMatch] = useState<{
    key: string;
    customer: Customer;
  } | null>(null);
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [showGeoSection, setShowGeoSection] = useState(true);
  const [showCreditSection, setShowCreditSection] = useState(false);
  const [showPhotosSection, setShowPhotosSection] = useState(isEditMode && hasInitialPhotos);
  const [showDocPopover, setShowDocPopover] = useState(false);
  const [activeGeoPopover, setActiveGeoPopover] = useState<"estado" | "municipio" | "zona" | null>(
    null,
  );
  const [geoSearch, setGeoSearch] = useState("");
  const docBoxRef = useRef<HTMLDivElement>(null);
  const estadoBoxRef = useRef<HTMLDivElement>(null);
  const municipioBoxRef = useRef<HTMLDivElement>(null);
  const zonaBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showDocPopover && !activeGeoPopover) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (showDocPopover && docBoxRef.current && !docBoxRef.current.contains(target)) {
        setShowDocPopover(false);
      }
      if (
        activeGeoPopover === "estado" &&
        estadoBoxRef.current &&
        !estadoBoxRef.current.contains(target)
      ) {
        setActiveGeoPopover(null);
      }
      if (
        activeGeoPopover === "municipio" &&
        municipioBoxRef.current &&
        !municipioBoxRef.current.contains(target)
      ) {
        setActiveGeoPopover(null);
      }
      if (
        activeGeoPopover === "zona" &&
        zonaBoxRef.current &&
        !zonaBoxRef.current.contains(target)
      ) {
        setActiveGeoPopover(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowDocPopover(false);
        setActiveGeoPopover(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showDocPopover, activeGeoPopover]);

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

  const selectedStateName = useMemo(
    () => activeStates.find((s) => s.id === stateId)?.nombre ?? "",
    [activeStates, stateId],
  );
  const selectedMunicipalityName = useMemo(
    () => filteredMunicipalities.find((m) => m.id === municipalityId)?.nombre ?? "",
    [filteredMunicipalities, municipalityId],
  );
  const stateOptions = useMemo(
    () => [
      { id: "", label: "Sin estado" },
      ...activeStates.map((s) => ({ id: s.id, label: s.nombre })),
    ],
    [activeStates],
  );
  const municipalityOptions = useMemo(
    () => [
      { id: "", label: "Sin municipio" },
      ...filteredMunicipalities.map((m) => ({ id: m.id, label: m.nombre })),
    ],
    [filteredMunicipalities],
  );
  const zoneOptions = useMemo(
    () => [
      { id: "", label: "Sin zona" },
      ...filteredZones.map((z) => ({ id: z.id, label: z.nombre })),
    ],
    [filteredZones],
  );
  const selectedZoneName = useMemo(() => {
    if (values.zona_id === NEW_ZONE_SENTINEL) {
      return values.zona_nueva.trim() || "Nueva zona";
    }
    if (!values.zona_id) return "";
    return (
      filteredZones.find((z) => z.id === values.zona_id)?.nombre ??
      activeZones.find((z) => z.id === values.zona_id)?.nombre ??
      ""
    );
  }, [values.zona_id, values.zona_nueva, filteredZones, activeZones]);
  const hasExactZoneMatch = useMemo(() => {
    const trimmed = geoSearch.trim().toLowerCase();
    if (!trimmed) return false;
    return filteredZones.some((z) => z.nombre.trim().toLowerCase() === trimmed);
  }, [filteredZones, geoSearch]);
  const photoCount =
    Number(Boolean(values.foto_fachada)) +
    Number(Boolean(values.foto_identidad)) +
    Number(Boolean(values.foto_cliente));

  function setField<K extends keyof CustomerFormValues>(field: K, value: CustomerFormValues[K]) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (submittedOnce) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  const cleanDocNumber = values.cedula_numero.replace(/\D+/g, "");
  const currentDocKey = cleanDocNumber.length >= 4 ? `${values.cedula_tipo}:${cleanDocNumber}` : "";
  const duplicateCustomer =
    currentDocKey && duplicateMatch?.key === currentDocKey ? duplicateMatch.customer : null;

  useEffect(() => {
    if (!currentDocKey) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      getDataProvider()
        .findClienteByDocumento(values.cedula_tipo, cleanDocNumber)
        .then((found) => {
          if (cancelled) return;
          if (found && !found.deleted_at && found.id !== excludeCustomerId) {
            setDuplicateMatch({ key: currentDocKey, customer: found });
          } else {
            setDuplicateMatch(null);
          }
        })
        .catch(() => {
          if (!cancelled) setDuplicateMatch(null);
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [currentDocKey, values.cedula_tipo, cleanDocNumber, excludeCustomerId]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmittedOnce(true);
    const validationResult = validateCustomerForm(values, activeCanManageCredit);
    if (duplicateCustomer && !validationResult.cedula_numero) {
      validationResult.cedula_numero = "Ya existe un cliente registrado con este documento.";
    }
    setErrors(validationResult);
    if (Object.keys(validationResult).length === 0) {
      onSubmit(values);
    }
  }

const LIGHT_INPUT_CLASS =
  "h-11 min-h-[44px] rounded-xl border border-border/70 bg-surface px-3 text-sm font-medium text-foreground placeholder:text-muted/70 hover:bg-surface hover:border-border-strong focus:bg-surface focus:border-primary focus:ring-2 focus:ring-primary/15";

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3.5 pb-2 w-full min-w-0 max-w-3xl mx-auto"
      noValidate
    >
      <Card className="flex flex-col gap-3.5 p-4 sm:p-5 overflow-visible">
        <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
          1. Datos del cliente y contacto
        </h2>
        <Field label="Nombre del cliente o negocio" htmlFor="nombre" required error={errors.nombre}>
          <Input
            id="nombre"
            value={values.nombre}
            onChange={(e) => setField("nombre", e.target.value)}
            placeholder="Ej: Doña Carmen — Almacén La Esquina"
            autoComplete="off"
            className={LIGHT_INPUT_CLASS}
          />
        </Field>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Field label="Cédula o RIF" htmlFor="cedula" required error={errors.cedula_numero}>
            <div
              className={cn(
                "flex h-11 min-h-[44px] items-center rounded-xl border bg-surface transition-colors min-w-0",
                errors.cedula_numero
                  ? "border-danger ring-2 ring-danger/20"
                  : "border-border/70 hover:border-border-strong focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15",
              )}
            >
              <div ref={docBoxRef} className="relative shrink-0">
                <button
                  type="button"
                  id="cedula-tipo"
                  aria-label="Tipo de documento"
                  aria-haspopup="listbox"
                  aria-expanded={showDocPopover}
                  onClick={() => setShowDocPopover((prev) => !prev)}
                  className="flex h-10 w-[56px] items-center justify-center gap-1 rounded-l-xl px-2 text-xs font-bold text-foreground transition-colors hover:bg-surface-muted/60 cursor-pointer"
                >
                  <span>{values.cedula_tipo}</span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 text-muted transition-transform duration-150",
                      showDocPopover && "rotate-180 text-primary",
                    )}
                    aria-hidden
                  />
                </button>

                {showDocPopover ? (
                  <div
                    role="listbox"
                    aria-label="Tipos de documento"
                    className="absolute left-0 top-full mt-1.5 z-40 w-52 rounded-2xl border border-border bg-surface p-2.5 shadow-xl text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
                  >
                    <div className="flex items-center justify-between pb-2 px-1 border-b border-border/50">
                      <span className="font-bold text-xs text-foreground">Tipo de documento</span>
                      <button
                        type="button"
                        onClick={() => setShowDocPopover(false)}
                        className="h-6 w-6 flex items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted cursor-pointer"
                        aria-label="Cerrar selector de documento"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-col gap-1 pt-2">
                      {DOCUMENT_TYPES.map((type) => {
                        const active = values.cedula_tipo === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setField("cedula_tipo", type);
                              setShowDocPopover(false);
                            }}
                            className={cn(
                              "flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer",
                              active
                                ? "bg-primary/10 text-primary font-bold"
                                : "text-foreground hover:bg-surface-muted",
                            )}
                          >
                            <span>
                              {type} · {DOCUMENT_TYPE_LABELS[type]}
                            </span>
                            {active ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden /> : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="h-5 w-px bg-border/60 shrink-0" aria-hidden="true" />

              <Input
                id="cedula"
                inputMode="numeric"
                value={values.cedula_numero}
                onChange={(e) => setField("cedula_numero", e.target.value)}
                placeholder="Ej: 12345678"
                className="flex-1 min-w-0 h-10 min-h-0 border-0 bg-transparent rounded-none px-2.5 text-sm font-medium hover:bg-transparent focus:bg-transparent focus:ring-0"
              />
            </div>
            {duplicateCustomer ? (
              <div
                role="alert"
                className="mt-2 flex flex-col gap-1.5 rounded-xl border border-danger/30 bg-danger-soft/60 px-3 py-2.5 text-xs text-danger"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span className="font-medium leading-snug">
                    Ya existe un cliente con este documento:{" "}
                    <strong className="font-semibold">{duplicateCustomer.nombre}</strong>
                  </span>
                </div>
                <Link
                  href={`/clientes/${duplicateCustomer.id}`}
                  className="inline-flex items-center gap-1.5 self-start pl-5 font-semibold text-danger underline underline-offset-2 hover:opacity-80"
                >
                  <span>Ver cliente existente</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
                </Link>
              </div>
            ) : null}
          </Field>

          <Field label="Teléfono" htmlFor="telefono" required error={errors.telefono}>
            <Input
              id="telefono"
              type="tel"
              inputMode="tel"
              maxLength={14}
              value={values.telefono}
              onChange={(e) => setField("telefono", e.target.value)}
              placeholder="Ej: 0412 000 0000"
              className={LIGHT_INPUT_CLASS}
            />
          </Field>
        </div>

        <Field label="Dirección" htmlFor="direccion" required error={errors.direccion}>
          <Input
            id="direccion"
            value={values.direccion}
            onChange={(e) => setField("direccion", e.target.value)}
            placeholder="Ej: Av. Bolívar, local 3, Valencia"
            className={LIGHT_INPUT_CLASS}
          />
        </Field>

        <AttributeChipRow
          compact
          chips={[
            {
              id: "geo",
              label: selectedStateName || "Zona",
              ariaLabel: selectedStateName ? `Estado: ${selectedStateName}` : "Zona",
              labelClassName: "truncate max-w-[96px] sm:max-w-[160px]",
              icon: <MapPin className="h-3.5 w-3.5" />,
              active: showGeoSection,
              onClick: () => setShowGeoSection((prev) => !prev),
            },
            ...(activeCanManageCredit
              ? [
                  {
                    id: "credito",
                    label: `Créd. $${values.limite_credito || "0"}`,
                    ariaLabel: `Límite de crédito: $${values.limite_credito || "0"}`,
                    icon: <DollarSign className="h-3.5 w-3.5" />,
                    active: showCreditSection || Boolean(errors.limite_credito),
                    onClick: () => setShowCreditSection((prev) => !prev),
                  },
                ]
              : []),
            {
              id: "fotos",
              label: "Fotos",
              value: photoCount > 0 ? `${photoCount}/3` : undefined,
              icon: <Camera className="h-3.5 w-3.5" />,
              active: showPhotosSection,
              onClick: () => setShowPhotosSection((prev) => !prev),
            },
          ]}
        />

        {showGeoSection ? (
          <div className="flex flex-col gap-3 min-w-0">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 min-w-0">
              <div ref={estadoBoxRef} className="relative min-w-0">
                <CompactFieldRow
                  label="Estado"
                  className="min-w-0"
                  onClick={() => {
                    setGeoSearch("");
                    setShowDocPopover(false);
                    setActiveGeoPopover((prev) => (prev === "estado" ? null : "estado"));
                  }}
                >
                  <button
                    type="button"
                    id="estado"
                    aria-label="Estado"
                    aria-haspopup="listbox"
                    aria-expanded={activeGeoPopover === "estado"}
                    onClick={(e) => {
                      e.stopPropagation();
                      setGeoSearch("");
                      setShowDocPopover(false);
                      setActiveGeoPopover((prev) => (prev === "estado" ? null : "estado"));
                    }}
                    className="inline-flex h-8 items-center justify-end gap-1.5 text-xs font-semibold text-foreground min-w-0 max-w-full cursor-pointer"
                  >
                    <span className={cn("truncate", !selectedStateName && "font-medium text-muted")}>
                      {selectedStateName || "Sin estado"}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                        activeGeoPopover === "estado" && "rotate-180 text-primary",
                      )}
                      aria-hidden="true"
                    />
                  </button>
                </CompactFieldRow>

                {activeGeoPopover === "estado" ? (
                  <SearchableListPopover
                    title="Seleccionar estado"
                    closeAriaLabel="Cerrar selector de estado"
                    listboxAriaLabel="Lista de estados"
                    searchPlaceholder="Buscar estado…"
                    searchAriaLabel="Buscar estado"
                    searchValue={geoSearch}
                    onSearchChange={setGeoSearch}
                    options={stateOptions}
                    selectedId={stateId}
                    emptyLabel="No se encontraron estados"
                    onSelect={(nextStateId) => {
                      setStateId(nextStateId);
                      setMunicipalityId("");
                      setField("municipio_id", "");
                      setField("zona_id", "");
                      setField("zona_nueva", "");
                      setActiveGeoPopover(null);
                    }}
                    onClose={() => setActiveGeoPopover(null)}
                    className="left-0 right-0 sm:w-full"
                  />
                ) : null}
              </div>

              <div ref={municipioBoxRef} className="relative min-w-0">
                <CompactFieldRow
                  label="Municipio"
                  className={cn("min-w-0", !stateId && "opacity-60")}
                  onClick={
                    stateId
                      ? () => {
                          setGeoSearch("");
                          setShowDocPopover(false);
                          setActiveGeoPopover((prev) =>
                            prev === "municipio" ? null : "municipio",
                          );
                        }
                      : undefined
                  }
                >
                  <button
                    type="button"
                    id="municipio"
                    aria-label="Municipio"
                    aria-haspopup="listbox"
                    aria-expanded={activeGeoPopover === "municipio"}
                    disabled={!stateId}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!stateId) return;
                      setGeoSearch("");
                      setShowDocPopover(false);
                      setActiveGeoPopover((prev) =>
                        prev === "municipio" ? null : "municipio",
                      );
                    }}
                    className="inline-flex h-8 items-center justify-end gap-1.5 text-xs font-semibold text-foreground min-w-0 max-w-full cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span
                      className={cn(
                        "truncate",
                        !selectedMunicipalityName && "font-medium text-muted",
                      )}
                    >
                      {selectedMunicipalityName || "Sin municipio"}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                        activeGeoPopover === "municipio" && "rotate-180 text-primary",
                      )}
                      aria-hidden="true"
                    />
                  </button>
                </CompactFieldRow>

                {activeGeoPopover === "municipio" ? (
                  <SearchableListPopover
                    title="Seleccionar municipio"
                    closeAriaLabel="Cerrar selector de municipio"
                    listboxAriaLabel="Lista de municipios"
                    searchPlaceholder="Buscar municipio…"
                    searchAriaLabel="Buscar municipio"
                    searchValue={geoSearch}
                    onSearchChange={setGeoSearch}
                    options={municipalityOptions}
                    selectedId={municipalityId}
                    emptyLabel="No se encontraron municipios"
                    onSelect={(nextMunicipalityId) => {
                      setMunicipalityId(nextMunicipalityId);
                      setField("municipio_id", nextMunicipalityId);
                      setField("zona_id", "");
                      setField("zona_nueva", "");
                      setActiveGeoPopover(null);
                    }}
                    onClose={() => setActiveGeoPopover(null)}
                    className="left-0 right-0 sm:w-full"
                  />
                ) : null}
              </div>
            </div>

            <div ref={zonaBoxRef} className="relative min-w-0">
              <CompactFieldRow
                label="Zona"
                className={cn("min-w-0", !municipalityId && "opacity-60")}
                onClick={
                  municipalityId
                    ? () => {
                        setGeoSearch("");
                        setShowDocPopover(false);
                        setActiveGeoPopover((prev) => (prev === "zona" ? null : "zona"));
                      }
                    : undefined
                }
              >
                <button
                  type="button"
                  id="zona"
                  aria-label="Zona"
                  aria-haspopup="listbox"
                  aria-expanded={activeGeoPopover === "zona"}
                  disabled={!municipalityId}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!municipalityId) return;
                    setGeoSearch("");
                    setShowDocPopover(false);
                    setActiveGeoPopover((prev) => (prev === "zona" ? null : "zona"));
                  }}
                  className="inline-flex h-8 items-center justify-end gap-1.5 text-xs font-semibold text-foreground min-w-0 max-w-full cursor-pointer disabled:cursor-not-allowed"
                >
                  <span className={cn("truncate", !selectedZoneName && "font-medium text-muted")}>
                    {selectedZoneName ||
                      (municipalityId ? "Sin zona" : "Elige estado y municipio")}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                      activeGeoPopover === "zona" && "rotate-180 text-primary",
                    )}
                    aria-hidden="true"
                  />
                </button>
              </CompactFieldRow>

              {activeGeoPopover === "zona" ? (
                <SearchableListPopover
                  title="Seleccionar zona"
                  closeAriaLabel="Cerrar selector de zona"
                  listboxAriaLabel="Lista de zonas"
                  searchPlaceholder="Buscar o escribir zona nueva…"
                  searchAriaLabel="Buscar zona"
                  searchValue={geoSearch}
                  onSearchChange={setGeoSearch}
                  options={zoneOptions}
                  selectedId={values.zona_id === NEW_ZONE_SENTINEL ? "" : values.zona_id}
                  emptyLabel="No se encontraron zonas"
                  onSelect={(nextZoneId) => {
                    setField("zona_id", nextZoneId);
                    if (values.zona_nueva) setField("zona_nueva", "");
                    setActiveGeoPopover(null);
                  }}
                  onClose={() => setActiveGeoPopover(null)}
                  className="left-0 right-0 sm:w-full"
                  footerAction={
                    !hasExactZoneMatch ? (
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = geoSearch.trim();
                          setField("zona_id", NEW_ZONE_SENTINEL);
                          setField("zona_nueva", trimmed);
                          setActiveGeoPopover(null);
                        }}
                        className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {geoSearch.trim()
                            ? `Agregar zona nueva «${geoSearch.trim()}»`
                            : "Agregar zona nueva"}
                        </span>
                      </button>
                    ) : undefined
                  }
                />
              ) : null}
            </div>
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
              className={LIGHT_INPUT_CLASS}
            />
          </Field>
        ) : null}

        <LocationInput
          value={values.ubicacion}
          error={errors.ubicacion}
          onChange={(location) => setField("ubicacion", location)}
        />
      </Card>

      {activeCanManageCredit && (showCreditSection || Boolean(errors.limite_credito)) ? (
        <Card className="flex flex-col gap-3.5 p-4 sm:p-5 overflow-hidden">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
            2. Condiciones de crédito
          </h2>
          <Field
            label="Límite de crédito (USD)"
            htmlFor="limite"
            required
            error={errors.limite_credito}
            hint="Sugerido: 40 unidades a crédito. Ajusta o elige un valor rápido."
          >
            <Input
              id="limite"
              inputMode="decimal"
              value={values.limite_credito}
              onChange={(e) => setField("limite_credito", e.target.value)}
              placeholder="Ej: 80"
              className={cn(LIGHT_INPUT_CLASS, "font-mono tabular-nums")}
            />
            <div className="flex flex-wrap gap-1.5 pt-2">
              {["50", "100", "200", "500"].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setField("limite_credito", preset)}
                  className={cn(
                    "relative inline-flex h-8.5 items-center justify-center px-3 text-xs font-semibold font-mono tabular-nums rounded-full border transition-all cursor-pointer active:scale-[0.97] after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-['']",
                    values.limite_credito === preset
                      ? "bg-primary-soft text-primary border-primary/40"
                      : "bg-surface text-foreground/85 border-border/70 hover:bg-surface-muted/70",
                  )}
                >
                  ${preset}
                </button>
              ))}
            </div>
          </Field>
          {canManageConcession ? (
            <label className="flex items-start gap-3 rounded-xl border border-border/70 bg-surface-muted/35 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(values.concesion_premio_habitual)}
                onChange={(e) => setField("concesion_premio_habitual", e.target.checked)}
                className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-primary"
              />
              <span className="flex flex-col gap-0.5 text-xs">
                <span className="font-semibold text-foreground">Concesión de premio habitual</span>
                <span className="text-muted">
                  Referencia para evaluar premios fuera del plazo de 15 días.
                </span>
              </span>
            </label>
          ) : null}
        </Card>
      ) : null}

      {showPhotosSection ? (
        <Card className="flex flex-col gap-3.5 p-4 sm:p-5 overflow-visible">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
            {activeCanManageCredit ? "3. Fotos" : "2. Fotos"}{" "}
            <span className="font-normal normal-case tracking-normal text-muted">(opcional)</span>
          </h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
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
      ) : null}

      <section>
        <label className="flex items-start gap-3 rounded-xl border border-border/70 bg-surface p-3.5 cursor-pointer hover:border-border-strong transition-colors">
          <input
            type="checkbox"
            checked={values.consentimiento}
            onChange={(e) => setField("consentimiento", e.target.checked)}
            className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-primary"
          />
          <span className="flex flex-col gap-0.5 min-w-0">
            <span className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-foreground">
              <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
              El cliente autoriza guardar sus datos
            </span>
            <span className="text-xs text-muted">
              Fotos y datos personales se guardan de forma protegida.
            </span>
          </span>
        </label>
        {errors.consentimiento ? (
          <p className="mt-1.5 text-xs font-medium text-danger">{errors.consentimiento}</p>
        ) : null}
      </section>

      <FormActionBar
        sticky
        cancelLabel="Cancelar"
        submitLabel="Guardar"
        loading={activeSubmitting}
        onCancel={handleCancel}
      />
    </form>
  );
}

export const ZONA_NUEVA = NEW_ZONE_SENTINEL;
export type ClienteFormValues = CustomerFormValues;
export type ClienteFormProps = CustomerFormProps;
export const ClienteForm = CustomerForm;
