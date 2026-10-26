"use client";

import { useEffect, useState } from "react";
import { getDataProvider } from "@/lib/data";
import { resumenParaPerfil, type StatItem } from "@/lib/resumen";
import { idCorto } from "@/lib/pedidos";
import { usd } from "@/lib/format";
import { calcularAtencion, type ItemAtencion } from "@/lib/atencion";
import type { Cliente, Profile, TasaCambio } from "@/types";

export type TabInbox = "todos" | "pedidos" | "cobros";

export interface ItemJornada {
  id: string;
  tipo: "pedido" | "cobro" | "visita";
  timestamp: string;
  titulo: string;
  subtitulo: string;
  badgeLabel: string;
  badgeTone: "info" | "success" | "warning" | "danger" | "neutral";
  montoPrincipal?: string;
  montoSecundario?: string;
  href: string;
}

export function useDashboard(user: Profile | null) {
  const [stats, setStats] = useState<StatItem[] | null>(null);
  const [jornadaItems, setJornadaItems] = useState<ItemJornada[]>([]);
  const [itemsAtencion, setItemsAtencion] = useState<ItemAtencion[]>([]);
  const [tasaActual, setTasaActual] = useState<TasaCambio | null>(null);
  const [tabInbox, setTabInbox] = useState<TabInbox>("todos");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let activo = true;
    const provider = getDataProvider();
    Promise.all([
      provider.listClientes(),
      provider.listPedidos(),
      provider.listCobros(),
      provider.listVisitas(),
      provider.getTasaActual ? provider.getTasaActual() : Promise.resolve(null),
    ]).then(([clientes, pedidos, cobros, visitas, tasa]) => {
      if (!activo) return;
      setStats(resumenParaPerfil(user, { clientes, pedidos, cobros, visitas }));
      setTasaActual(tasa);
      setItemsAtencion(calcularAtencion(user, { pedidos, cobros, clientes }));

      const clientesMap = new Map<string, Cliente>();
      for (const c of clientes) clientesMap.set(c.id, c);

      // Determinar la fecha de referencia "hoy" (fecha más reciente o hoy)
      const fechas = [
        ...pedidos.map((p) => p.fecha_pedido.slice(0, 10)),
        ...cobros.map((c) => c.fecha_cobro.slice(0, 10)),
      ].sort();
      const fechaHoy = fechas.length > 0 ? fechas[fechas.length - 1] : new Date().toISOString().slice(0, 10);

      const items: ItemJornada[] = [];

      // Filtrar pedidos relevantes según rol
      const pedidosDeHoy = pedidos.filter((p) => {
        const f = (p.fecha_entrega ?? p.fecha_pedido).slice(0, 10);
        if (f !== fechaHoy) return false;
        if (user.role === "promotor") return p.promotor_id === user.id;
        if (user.role === "cobrador") return p.cobrador_asignado_id === user.id;
        return true;
      });

      for (const p of pedidosDeHoy) {
        const cli = clientesMap.get(p.cliente_id);
        const cliNombre = cli ? cli.nombre : "Cliente";
        const isEntregado = p.estado === "entregado" || p.estado === "pagado_total" || p.estado === "pagado_parcial";
        items.push({
          id: `p-${p.id}`,
          tipo: "pedido",
          timestamp: p.fecha_pedido,
          titulo: `${cliNombre}`,
          subtitulo: `Pedido ${idCorto(p.id)} · ${p.cantidad} bultos · ${p.tipo_venta === "credito" ? "Crédito 15d" : "Contado"}`,
          badgeLabel: p.estado.replace("_", " "),
          badgeTone: isEntregado ? "success" : p.estado === "rechazado" || p.estado === "cancelado" ? "danger" : "info",
          montoPrincipal: user.role === "promotor" ? `${p.cantidad} bjs` : usd(p.monto_total_usd),
          montoSecundario: user.role === "promotor" ? undefined : `Deuda: ${usd(p.monto_total_usd - p.monto_pagado_usd)}`,
          href: `/pedidos/${p.id}`,
        });
      }

      // Filtrar cobros relevantes según rol (promotores no ven cobros)
      if (user.role !== "promotor") {
        const cobrosDeHoy = cobros.filter((c) => {
          const f = c.fecha_cobro.slice(0, 10);
          if (f !== fechaHoy) return false;
          if (user.role === "cobrador") return c.registrado_por === user.id;
          return true;
        });

        for (const c of cobrosDeHoy) {
          const cli = clientesMap.get(c.cliente_id);
          const cliNombre = cli ? cli.nombre : "Cliente";
          items.push({
            id: `c-${c.id}`,
            tipo: "cobro",
            timestamp: c.fecha_cobro,
            titulo: `${cliNombre}`,
            subtitulo: `Cobro #${c.numero_recibo ?? c.id.slice(0, 8)} · ${c.metodo_pago.replace("_", " ")}`,
            badgeLabel: c.verificado ? "Verificado" : "Por conciliar",
            badgeTone: c.verificado ? "success" : "warning",
            montoPrincipal: usd(c.monto_usd),
            href: `/cobros/${c.id}`,
          });
        }
      }

      items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      setJornadaItems(items);
      setLoading(false);
    });

    return () => {
      activo = false;
    };
  }, [user]);

  const cantPedidos = jornadaItems.filter((i) => i.tipo === "pedido").length;
  const cantCobros = jornadaItems.filter((i) => i.tipo === "cobro").length;

  const itemsFiltrados = jornadaItems.filter((item) => {
    if (tabInbox === "todos") return true;
    if (tabInbox === "pedidos") return item.tipo === "pedido";
    if (tabInbox === "cobros") return item.tipo === "cobro";
    return true;
  });

  return {
    stats,
    jornadaItems: itemsFiltrados,
    totalItems: jornadaItems.length,
    cantPedidos,
    cantCobros,
    tabInbox,
    setTabInbox,
    itemsAtencion,
    tasaActual,
    loading,
  };
}
