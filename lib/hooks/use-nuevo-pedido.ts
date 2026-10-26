"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { construirConfig, type AppConfig } from "@/lib/config";
import { getDataProvider } from "@/lib/data";
import { resumenCliente } from "@/lib/clientes";
import { calcularTotalesPedido, type Cliente, type Estado, type Municipio, type Pedido, type Profile, type TipoVenta, type Zona } from "@/types";

export function useNuevoPedido(user: Profile | null) {
  const router = useRouter();
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [supervisores, setSupervisores] = useState<Profile[]>([]);
  const [promotores, setPromotores] = useState<Profile[]>([]);
  const [estados, setEstados] = useState<Estado[]>([]);
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [zonas, setZonas] = useState<Zona[]>([]);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [listo, setListo] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [creandoClienteNuevo, setCreandoClienteNuevo] = useState(false);

  const [tipoVenta, setTipoVenta] = useState<TipoVenta>("credito");
  const [cantidad, setCantidad] = useState("");
  const [precio, setPrecio] = useState("");
  const [ivaPct, setIvaPct] = useState("");
  const [supervisorId, setSupervisorId] = useState("");
  const [captadorId, setCaptadorId] = useState("");
  const [diasCredito, setDiasCredito] = useState("15");
  const [descuento, setDescuento] = useState("0");
  const [errores, setErrores] = useState<Record<string, string>>({});

  useEffect(() => {
    let activo = true;
    const provider = getDataProvider();
    Promise.all([
      provider.listClientes(),
      provider.listPedidos(),
      provider.listProfiles("supervisor"),
      provider.listProfiles("promotor"),
      provider.getConfig(),
      provider.listEstados(),
      provider.listMunicipios(),
      provider.listZonas(),
    ]).then(([c, p, s, promotoresLista, cfgRows, est, mun, zon]) => {
      if (!activo) return;
      const cfg = construirConfig(cfgRows);
      setClientes(c);
      setPedidos(p);
      setSupervisores(s);
      setPromotores(promotoresLista);
      setConfig(cfg);
      setEstados(est);
      setMunicipios(mun);
      setZonas(zon);
      setPrecio(String(cfg.precioUnitarioCredito));
      setIvaPct(String(cfg.ivaPct));
      setDiasCredito(String(cfg.plazoCreditoDefault));
      setListo(true);
    });
    return () => {
      activo = false;
    };
  }, []);

  const bloqueadoPorInactivo = useMemo(() => {
    if (!cliente || cliente.activo) return false;
    return resumenCliente(cliente.id, pedidos).deudaUsd <= 0;
  }, [cliente, pedidos]);

  const totales = useMemo(() => {
    const p = Number(precio) || 0;
    const c = Number(cantidad) || 0;
    return calcularTotalesPedido({
      precioUnitario: p,
      cantidad: c,
      descuento: Number(descuento) || 0,
      ivaPct: Number(ivaPct) || 0,
      recargoMora: 0,
    });
  }, [precio, cantidad, descuento, ivaPct]);

  function cambiarTipoVenta(tipo: TipoVenta) {
    setTipoVenta(tipo);
    if (config) {
      setPrecio(
        String(tipo === "contado" ? config.precioUnitarioContado : config.precioUnitarioCredito),
      );
    }
  }

  async function guardar() {
    if (!user) return;
    const nuevos: Record<string, string> = {};
    const esGerencia = user.role === "owner" || user.role === "admin";

    if (esGerencia && !captadorId) {
      nuevos.captador = "Elige quién captó el pedido.";
    }

    if (!cliente) {
      nuevos.cliente = "Selecciona o registra un cliente.";
    }

    if (bloqueadoPorInactivo) {
      nuevos.cliente = "El cliente está inactivo y no tiene deudas pendientes.";
    }

    const cant = Number(cantidad);
    if (!cantidad || Number.isNaN(cant) || cant <= 0 || !Number.isInteger(cant)) {
      nuevos.cantidad = "Ingresa una cantidad entera mayor a 0.";
    }

    const pr = Number(precio);
    if (!precio || Number.isNaN(pr) || pr <= 0) {
      nuevos.precio = "Ingresa un precio mayor a 0.";
    }

    const iv = Number(ivaPct);
    if (Number.isNaN(iv) || iv < 0) {
      nuevos.ivaPct = "El IVA debe ser 0 o mayor.";
    }

    const dc = Number(diasCredito);
    if (tipoVenta === "credito" && (Number.isNaN(dc) || dc <= 0 || !Number.isInteger(dc))) {
      nuevos.diasCredito = "Los días de crédito deben ser un entero mayor a 0.";
    }

    const desc = Number(descuento);
    if (Number.isNaN(desc) || desc < 0) {
      nuevos.descuento = "El descuento no puede ser negativo.";
    }

    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;

    setEnviando(true);
    try {
      const pedidoCreado = await getDataProvider().createPedido({
        cliente_id: cliente!.id,
        cantidad: cant,
        tipo_venta: tipoVenta,
        precio_unitario_usd: pr,
        iva_pct: iv,
        dias_credito: tipoVenta === "credito" ? dc : undefined,
        supervisor_id: supervisorId || null,
        promotor_id: esGerencia ? captadorId : user.id,
        descuento_usd: desc,
      });

      router.push(`/pedidos/${pedidoCreado.id}`);
    } catch (e) {
      setErrores({
        general: e instanceof Error ? e.message : "Error al guardar el pedido.",
      });
    } finally {
      setEnviando(false);
    }
  }

  return {
    clientes,
    pedidos,
    supervisores,
    promotores,
    estados,
    municipios,
    zonas,
    config,
    listo,
    enviando,
    cliente,
    setCliente,
    creandoClienteNuevo,
    setCreandoClienteNuevo,
    tipoVenta,
    cambiarTipoVenta,
    cantidad,
    setCantidad,
    precio,
    setPrecio,
    ivaPct,
    setIvaPct,
    supervisorId,
    setSupervisorId,
    captadorId,
    setCaptadorId,
    diasCredito,
    setDiasCredito,
    descuento,
    setDescuento,
    errores,
    bloqueadoPorInactivo,
    totales,
    guardar,
  };
}
