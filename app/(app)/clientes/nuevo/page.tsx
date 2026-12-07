"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, AlertCircle } from "lucide-react";
import {
  CustomerForm,
  NEW_ZONE_VALUE,
  type CustomerFormValues,
} from "@/components/customers/customer-form";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen } from "@/components/ui/spinner";
import { StatusBanner } from "@/components/ui/status-banner";
import type { AppConfig } from "@/lib/domain/config";
import { buildAppConfig, getInitialCreditLimitUsd } from "@/lib/domain/config";
import { getDataProvider } from "@/lib/data";
import { canCreateCustomer, canGrantPrizeConcession, canManageCredit } from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import type { Estado, Municipio, Zona } from "@/types";

function createInitialValues(creditLimit: string): CustomerFormValues {
  return {
    nombre: "",
    telefono: "",
    cedula_tipo: "V",
    cedula_numero: "",
    direccion: "",
    municipio_id: "",
    zona_id: "",
    zona_nueva: "",
    limite_credito: creditLimit,
    consentimiento: false,
    foto_fachada: null,
    foto_cliente: null,
    foto_identidad: null,
    ubicacion: { latitud: "", longitud: "", fuente: null },
  };
}

export default function NuevoClientePage() {
  const { user } = useSession();
  const router = useRouter();
  const [states, setStates] = useState<Estado[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipio[]>([]);
  const [zones, setZones] = useState<Zona[]>([]);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const provider = getDataProvider();
    Promise.all([
      provider.listEstados(),
      provider.listMunicipios(),
      provider.listZonas(),
      provider.getConfig(),
    ]).then(([e, m, z, cfg]) => {
      if (!active) return;
      setStates(e);
      setMunicipalities(m);
      setZones(z);
      setConfig(buildAppConfig(cfg));
    });
    return () => {
      active = false;
    };
  }, []);

  const initialValues = useMemo(
    () => createInitialValues(config ? String(getInitialCreditLimitUsd(config)) : ""),
    [config],
  );

  if (!user) return <LoadingScreen />;

  if (!canCreateCustomer(user.role)) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Capturar cliente" />
        <EmptyState
          icon={Ban}
          title="No puedes capturar clientes"
          description="Solo el promotor y el personal con supervisión pueden registrar clientes."
        />
      </div>
    );
  }

  if (!config) return <LoadingScreen label="Preparando el formulario…" />;

  const managesCredit = canManageCredit(user.role);

  async function handleSave(values: CustomerFormValues) {
    setSubmitting(true);
    setGeneralError(null);
    try {
      const provider = getDataProvider();
      let zoneId = values.zona_id || null;
      if (values.zona_id === NEW_ZONE_VALUE) {
        const zone = await provider.createZona({
          municipio_id: values.municipio_id || null,
          nombre: values.zona_nueva.trim(),
        });
        zoneId = zone.id;
      }
      const customer = await provider.createCliente({
        user_id: user!.id,
        nombre: values.nombre.trim(),
        telefono: values.telefono.trim(),
        cedula_tipo: values.cedula_tipo,
        cedula_numero: values.cedula_numero.trim(),
        direccion: values.direccion.trim(),
        latitud: values.ubicacion.omitida ? null : Number(values.ubicacion.latitud),
        longitud: values.ubicacion.omitida ? null : Number(values.ubicacion.longitud),
        ubicacion_fuente: values.ubicacion.omitida ? null : (values.ubicacion.fuente ?? "manual"),
        zona_id: zoneId,
        limite_credito: managesCredit ? Number(values.limite_credito) : 0,
        score_crediticio: null,
        consentimiento: values.consentimiento,
        foto_fachada: values.foto_fachada,
        foto_cliente: values.foto_cliente,
        foto_identidad: values.foto_identidad,
        concesion_premio_habitual: canGrantPrizeConcession(user!.role)
          ? Boolean(values.concesion_premio_habitual)
          : false,
      });
      router.push(`/clientes/${customer.id}`);
    } catch (err) {
      setGeneralError(err instanceof Error ? err.message : "Error al guardar el cliente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Capturar cliente"
        subtitle="Nombre, cédula, teléfono nacional y ubicación (o marca «Fuera del local»)."
      />
      {generalError ? (
        <StatusBanner tone="danger" icon={AlertCircle}>
          {generalError}
        </StatusBanner>
      ) : null}
      <CustomerForm
        mode="crear"
        initialValues={initialValues}
        states={states}
        municipalities={municipalities}
        zones={zones}
        canManageCredit={managesCredit}
        canManageConcession={canGrantPrizeConcession(user.role)}
        submitting={submitting}
        onCancel={() => router.push("/clientes")}
        onSubmit={handleSave}
      />
    </div>
  );
}
