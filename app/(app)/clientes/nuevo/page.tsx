"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Ban } from "lucide-react";
import { ClienteForm, ZONA_NUEVA, type ClienteFormValues } from "@/components/clientes/cliente-form";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen } from "@/components/ui/spinner";
import type { AppConfig } from "@/lib/config";
import { construirConfig, limiteCreditoInicial } from "@/lib/config";
import { getDataProvider } from "@/lib/data";
import { puedeCapturarCliente, puedeGestionarCredito } from "@/lib/permisos";
import { useSession } from "@/lib/session/session-provider";
import type { Estado, Municipio, Zona } from "@/types";

function valoresIniciales(limite: string): ClienteFormValues {
  return {
    nombre: "",
    telefono: "",
    cedula_tipo: "V",
    cedula_numero: "",
    direccion: "",
    municipio_id: "",
    zona_id: "",
    zona_nueva: "",
    limite_credito: limite,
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
  const [estados, setEstados] = useState<Estado[]>([]);
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [zonas, setZonas] = useState<Zona[]>([]);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let activo = true;
    const provider = getDataProvider();
    Promise.all([
      provider.listEstados(),
      provider.listMunicipios(),
      provider.listZonas(),
      provider.getConfig(),
    ]).then(([e, m, z, cfg]) => {
      if (!activo) return;
      setEstados(e);
      setMunicipios(m);
      setZonas(z);
      setConfig(construirConfig(cfg));
    });
    return () => {
      activo = false;
    };
  }, []);

  const iniciales = useMemo(
    () => valoresIniciales(config ? String(limiteCreditoInicial(config)) : ""),
    [config],
  );

  if (!user) return <LoadingScreen />;

  if (!puedeCapturarCliente(user.role)) {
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

  const gestionaCredito = puedeGestionarCredito(user.role);

  async function guardar(valores: ClienteFormValues) {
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
      const cliente = await provider.createCliente({
        user_id: user!.id,
        nombre: valores.nombre.trim(),
        telefono: valores.telefono.trim(),
        cedula_tipo: valores.cedula_tipo,
        cedula_numero: valores.cedula_numero.trim(),
        direccion: valores.direccion.trim(),
        latitud: Number(valores.ubicacion.latitud),
        longitud: Number(valores.ubicacion.longitud),
        ubicacion_fuente: valores.ubicacion.fuente ?? "manual",
        zona_id: zonaId,
        limite_credito: gestionaCredito ? Number(valores.limite_credito) : 0,
        score_crediticio: null,
        consentimiento: valores.consentimiento,
        foto_fachada: valores.foto_fachada,
        foto_cliente: valores.foto_cliente,
        foto_identidad: valores.foto_identidad,
      });
      router.push(`/clientes/${cliente.id}`);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Capturar cliente"
        subtitle="Solo el nombre, la cédula, el teléfono y la ubicación son obligatorios."
      />
      <ClienteForm
        modo="crear"
        valoresIniciales={iniciales}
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
