"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getDataProvider } from "@/lib/data";
import { resumenCliente, zonaDe } from "@/lib/clientes";
import { rutaZona } from "@/lib/geo";
import { calcularScore } from "@/lib/score";
import { puedeVerCliente, puedeVerMontos } from "@/lib/permisos";
import type { Cliente, Cobro, Estado, Municipio, Pedido, Profile, Zona } from "@/types";

export function useClienteDetalle(id: string, user: Profile | null) {
  const [cliente, setCliente] = useState<Cliente | null | undefined>(undefined);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [cobros, setCobros] = useState<Cobro[]>([]);
  const [zonas, setZonas] = useState<Zona[]>([]);
  const [estados, setEstados] = useState<Estado[]>([]);
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [eliminando, setEliminando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);

  const cargar = useCallback(() => {
    const provider = getDataProvider();
    return Promise.all([
      provider.getCliente(id),
      provider.listPedidos(),
      provider.listCobros(),
      provider.listZonas(),
      provider.listEstados(),
      provider.listMunicipios(),
    ]).then(([c, p, co, z, e, m]) => {
      setCliente(c);
      setPedidos(p);
      setCobros(co);
      setZonas(z);
      setEstados(e);
      setMunicipios(m);
    });
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const pedidosCliente = useMemo(
    () =>
      pedidos
        .filter((p) => p.cliente_id === id && p.deleted_at === null)
        .sort((a, b) => (a.fecha_pedido < b.fecha_pedido ? 1 : -1)),
    [pedidos, id],
  );

  const cobrosCliente = useMemo(
    () =>
      cobros
        .filter((c) => c.cliente_id === id && c.deleted_at === null)
        .sort((a, b) => (a.fecha_cobro < b.fecha_cobro ? 1 : -1)),
    [cobros, id],
  );

  const zona = useMemo(() => (cliente ? zonaDe(cliente, zonas) : null), [cliente, zonas]);
  const rutaCompleta = useMemo(
    () => (zona ? rutaZona(zona, municipios, estados) : ""),
    [zona, municipios, estados],
  );

  const resumen = useMemo(() => (cliente ? resumenCliente(id, pedidos) : null), [cliente, id, pedidos]);
  const score = useMemo(
    () => (cliente ? calcularScore(id, pedidosCliente) : 0),
    [cliente, id, pedidosCliente],
  );

  const verMontos = user ? puedeVerMontos(user.role) : false;
  const accesoPermitido = Boolean(user && cliente && puedeVerCliente(user.role, user.id, cliente));

  async function eliminarCliente(onExito: () => void) {
    if (!cliente) return;
    setEliminando(true);
    setErrorEliminar(null);
    try {
      await getDataProvider().deleteCliente(cliente.id);
      onExito();
    } catch (e) {
      setErrorEliminar(e instanceof Error ? e.message : "No se pudo eliminar el cliente.");
    } finally {
      setEliminando(false);
    }
  }

  return {
    cliente,
    pedidosCliente,
    cobrosCliente,
    zona,
    rutaCompleta,
    resumen,
    score,
    verMontos,
    accesoPermitido,
    eliminando,
    errorEliminar,
    setErrorEliminar,
    cargar,
    eliminarCliente,
  };
}
