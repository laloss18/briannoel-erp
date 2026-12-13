"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle, Ban, FileWarning } from "lucide-react";
import {
  CustomerForm,
  NEW_ZONE_VALUE,
  type CustomerFormValues,
} from "@/components/customers/customer-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen } from "@/components/ui/spinner";
import { StatusBanner } from "@/components/ui/status-banner";
import { getDataProvider } from "@/lib/data";
import { canEditCustomer, canGrantPrizeConcession, canManageCredit } from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import type { Customer, Estado, Municipio, Zona } from "@/types";

function toFormValues(customer: Customer, zones: Zona[]): CustomerFormValues {
  const zone = customer.zona_id ? (zones.find((z) => z.id === customer.zona_id) ?? null) : null;
  return {
    nombre: customer.nombre,
    telefono: customer.telefono,
    cedula_tipo: customer.cedula_tipo,
    cedula_numero: customer.cedula_numero,
    direccion: customer.direccion,
    municipio_id: zone?.municipio_id ?? "",
    zona_id: customer.zona_id ?? "",
    zona_nueva: "",
    limite_credito: String(customer.limite_credito),
    concesion_premio_habitual: Boolean(customer.concesion_premio_habitual),
    consentimiento: customer.consentimiento,
    foto_fachada: customer.foto_fachada,
    foto_cliente: customer.foto_cliente,
    foto_identidad: customer.foto_identidad,
    ubicacion: {
      latitud: customer.latitud !== null ? String(customer.latitud) : "",
      longitud: customer.longitud !== null ? String(customer.longitud) : "",
      fuente: customer.ubicacion_fuente,
      omitida: customer.latitud === null || customer.longitud === null,
    },
  };
}

export default function EditarClientePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useSession();
  const router = useRouter();
  const [customer, setCustomer] = useState<Customer | null | undefined>(undefined);
  const [states, setStates] = useState<Estado[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipio[]>([]);
  const [zones, setZones] = useState<Zona[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const provider = getDataProvider();
    Promise.all([
      provider.getCliente(id),
      provider.listEstados(),
      provider.listMunicipios(),
      provider.listZonas(),
    ]).then(([c, e, m, z]) => {
      if (!active) return;
      setCustomer(c);
      setStates(e);
      setMunicipalities(m);
      setZones(z);
    });
    return () => {
      active = false;
    };
  }, [id]);

  if (!user) return <LoadingScreen />;
  if (customer === undefined) return <LoadingScreen label="Cargando cliente…" />;

  if (customer === null) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Editar cliente" />
        <EmptyState
          icon={FileWarning}
          title="Cliente no encontrado"
          description="Es posible que se haya eliminado o que el enlace sea incorrecto."
          action={<Button onClick={() => router.push("/clientes")}>Volver</Button>}
        />
      </div>
    );
  }

  if (!canEditCustomer(user.role, user.id, customer)) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Editar cliente" />
        <EmptyState
          icon={Ban}
          title="No puedes editar este cliente"
          description="Solo su capturador o el personal con supervisión pueden modificarlo."
        />
      </div>
    );
  }

  const managesCredit = canManageCredit(user.role);

  async function handleSave(values: CustomerFormValues) {
    if (!customer) return;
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
      const patch: Partial<Customer> = {
        nombre: values.nombre.trim(),
        telefono: values.telefono.trim(),
        cedula_tipo: values.cedula_tipo,
        cedula_numero: values.cedula_numero.trim(),
        direccion: values.direccion.trim(),
        latitud: values.ubicacion.omitida ? null : Number(values.ubicacion.latitud),
        longitud: values.ubicacion.omitida ? null : Number(values.ubicacion.longitud),
        ubicacion_fuente: values.ubicacion.omitida ? null : (values.ubicacion.fuente ?? "manual"),
        zona_id: zoneId,
        consentimiento: values.consentimiento,
        foto_fachada: values.foto_fachada,
        foto_cliente: values.foto_cliente,
        foto_identidad: values.foto_identidad,
      };
      if (managesCredit) {
        patch.limite_credito = Number(values.limite_credito);
      }
      if (canGrantPrizeConcession(user!.role)) {
        patch.concesion_premio_habitual = Boolean(values.concesion_premio_habitual);
      }
      await provider.updateCliente(customer.id, patch);
      router.push(`/clientes/${customer.id}`);
    } catch (error) {
      setGeneralError(
        error instanceof Error
          ? error.message
          : "No pudimos actualizar el cliente. Intenta nuevamente.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 w-full max-w-3xl mx-auto">
      <PageHeader
        title="Editar cliente"
        subtitle={`${customer.nombre} · ${customer.cedula_tipo}-${customer.cedula_numero}`}
        action={
          <Badge tone={customer.activo ? "success" : "neutral"} size="sm">
            {customer.activo ? "Activo" : "Inactivo"}
          </Badge>
        }
      />
      {generalError ? (
        <StatusBanner tone="danger" icon={AlertCircle}>
          {generalError}
        </StatusBanner>
      ) : null}
      <CustomerForm
        mode="editar"
        excludeCustomerId={customer.id}
        initialValues={toFormValues(customer, zones)}
        states={states}
        municipalities={municipalities}
        zones={zones}
        canManageCredit={managesCredit}
        canManageConcession={canGrantPrizeConcession(user.role)}
        submitting={submitting}
        onCancel={() => router.push(`/clientes/${customer.id}`)}
        onSubmit={handleSave}
      />
    </div>
  );
}
