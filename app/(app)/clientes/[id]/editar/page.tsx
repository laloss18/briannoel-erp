"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Ban, FileWarning } from "lucide-react";
import { ClienteForm, ZONA_NUEVA, type ClienteFormValues } from "@/components/clientes/cliente-form";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen } from "@/components/ui/spinner";
import { getDataProvider } from "@/lib/data";
import { puedeEditarCliente, puedeGestionarCredito } from "@/lib/permisos";
import { useSession } from "@/lib/session/session-provider";
import type { Cliente, Estado, Municipio, Zona } from "@/types";

function aValores(cliente: Cliente, zonas: Zona[]): ClienteFormValues {
  const zona = cliente.zona_id ? (zonas.find((z) => z.id === cliente.zona_id) ?? null) : null;
  return {
    nombre: cliente.nombre,
    telefono: cliente.telefono,
    cedula_tipo: cliente.cedula_tipo,
    cedula_numero: cliente.cedula_numero,
    direccion: cliente.direccion,
    municipio_id: zona?.municipio_id ?? "",
    zona_id: cliente.zona_id ?? "",
    zona_nueva: "",
    limite_credito: String(cliente.limite_credito),
    consentimiento: cliente.consentimiento,
    foto_fachada: cliente.foto_fachada,
    foto_cliente: cliente.foto_cliente,
    foto_identidad: cliente.foto_identidad,
    ubicacion: {
      latitud: String(cliente.latitud),
      longitud: String(cliente.longitud),
      fuente: cliente.ubicacion_fuente,
    },
  };
}

export default function EditarClientePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useSession();
  const router = useRouter();
  const [cliente, setCliente] = useState<Cliente | null | undefined>(undefined);
  const [estados, setEstados] = useState<Estado[]>([]);
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [zonas, setZonas] = useState<Zona[]>([]);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let activo = true;
    const provider = getDataProvider();
    Promise.all([
      provider.getCliente(id),
      provider.listEstados(),
      provider.listMunicipios(),
      provider.listZonas(),
    ]).then(([c, e, m, z]) => {
      if (!activo) return;
      setCliente(c);
      setEstados(e);
      setMunicipios(m);
      setZonas(z);
    });
    return () => {
      activo = false;
    };
  }, [id]);

  if (!user) return <LoadingScreen />;
  if (cliente === undefined) return <LoadingScreen label="Cargando cliente…" />;

  if (cliente === null) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Editar cliente" />
        <EmptyState
          icon={FileWarning}
          title="Cliente no encontrado"
          description="Es posible que se haya eliminado o que el enlace sea incorrecto."
          action={<Button onClick={() => router.push("/clientes")}>Volver a clientes</Button>}
        />
      </div>
    );
  }

  if (!puedeEditarCliente(user.role, user.id, cliente)) {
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

  const gestionaCredito = puedeGestionarCredito(user.role);

  async function guardar(valores: ClienteFormValues) {
    if (!cliente) return;
    setEnviando(true);
    try {
      const provider = getDataProvider();
      let zonaId = valores.zona_id || null;
      if (valores.zona_id === ZONA_NUEVA) {
        const zona = await provider.createZona({
          municipio_id: valores.municipio_id || null,
          nombre: valores.zona_nueva.trim(),
        });
        zonaId = zona.id;
      }
      const patch: Partial<Cliente> = {
        nombre: valores.nombre.trim(),
        telefono: valores.telefono.trim(),
        cedula_tipo: valores.cedula_tipo,
        cedula_numero: valores.cedula_numero.trim(),
        direccion: valores.direccion.trim(),
        latitud: Number(valores.ubicacion.latitud),
        longitud: Number(valores.ubicacion.longitud),
        ubicacion_fuente: valores.ubicacion.fuente ?? "manual",
        zona_id: zonaId,
        consentimiento: valores.consentimiento,
        foto_fachada: valores.foto_fachada,
        foto_cliente: valores.foto_cliente,
        foto_identidad: valores.foto_identidad,
      };
      if (gestionaCredito) {
        patch.limite_credito = Number(valores.limite_credito);
      }
      await provider.updateCliente(cliente.id, patch);
      router.push(`/clientes/${cliente.id}`);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Editar cliente" subtitle={cliente.nombre} />
      <ClienteForm
        modo="editar"
        valoresIniciales={aValores(cliente, zonas)}
        estados={estados}
        municipios={municipios}
        zonas={zonas}
        puedeGestionarCredito={gestionaCredito}
        enviando={enviando}
        onCancelar={() => router.back()}
        onSubmit={guardar}
      />
    </div>
  );
}
