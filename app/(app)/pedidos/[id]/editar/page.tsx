"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Ban, FileWarning, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { construirConfig, type AppConfig } from "@/lib/config";
import { getDataProvider } from "@/lib/data";
import { usd } from "@/lib/format";
import {
  ESTADO_PEDIDO_LABELS,
  ESTADO_PEDIDO_TONE,
  TIPO_VENTA_LABELS,
} from "@/lib/labels";
import { esTerminal, idCorto } from "@/lib/pedidos";
import { puedeEditarPedido, puedeVerPedido } from "@/lib/permisos";
import { useSession } from "@/lib/session/session-provider";
import type { Pedido, Profile, TipoVenta } from "@/types";
import { calcularTotalesPedido } from "@/types";

function aInputFecha(iso: string): string {
  return iso.slice(0, 10);
}

function sumarDias(iso: string, dias: number): string {
  const d = new Date(iso);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + dias);
  return d.toISOString();
}

export default function EditarPedidoPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useSession();
  const router = useRouter();

  const [pedido, setPedido] = useState<Pedido | null | undefined>(undefined);
  const [supervisores, setSupervisores] = useState<Profile[]>([]);
  const [promotores, setPromotores] = useState<Profile[]>([]);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const [cantidad, setCantidad] = useState("");
  const [precio, setPrecio] = useState("");
  const [ivaPct, setIvaPct] = useState("");
  const [descuento, setDescuento] = useState("0");
  const [tipoVenta, setTipoVenta] = useState<TipoVenta>("credito");
  const [supervisorId, setSupervisorId] = useState("");
  const [promotorId, setPromotorId] = useState("");
  const [diasCredito, setDiasCredito] = useState("15");
  const [fechaPedido, setFechaPedido] = useState("");
  const [fechaVencimiento, setFechaVencimiento] = useState("");

  const cargar = useCallback(() => {
    const provider = getDataProvider();
    Promise.all([
      provider.listPedidos(),
      provider.listProfiles("supervisor"),
      provider.listProfiles("promotor"),
      provider.getConfig(),
    ]).then(([pedidos, sups, proms, cfgRows]) => {
      const encontrado = pedidos.find((p) => p.id === id) ?? null;
      setPedido(encontrado);
      setSupervisores(sups);
      setPromotores(proms);
      setConfig(construirConfig(cfgRows));
      if (encontrado) {
        setCantidad(String(encontrado.cantidad));
        setPrecio(String(encontrado.precio_unitario_usd));
        setIvaPct(String(encontrado.iva_pct));
        setDescuento(String(encontrado.descuento_usd));
        setTipoVenta(encontrado.tipo_venta);
        setSupervisorId(encontrado.supervisor_id ?? "");
        setPromotorId(encontrado.promotor_id);
        setDiasCredito(String(encontrado.dias_credito));
        setFechaPedido(aInputFecha(encontrado.fecha_pedido));
        setFechaVencimiento(aInputFecha(encontrado.fecha_vencimiento));
      }
    });
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const totales = useMemo(() => {
    return calcularTotalesPedido({
      precioUnitario: Number(precio) || 0,
      cantidad: Number(cantidad) || 0,
      descuento: Number(descuento) || 0,
      ivaPct: Number(ivaPct) || 0,
      recargoMora: pedido?.recargo_mora_usd ?? 0,
    });
  }, [precio, cantidad, descuento, ivaPct, pedido]);

  const cambios = useMemo(() => {
    if (!pedido) return false;
    return (
      String(pedido.cantidad) !== cantidad ||
      String(pedido.precio_unitario_usd) !== precio ||
      String(pedido.iva_pct) !== ivaPct ||
      String(pedido.descuento_usd) !== descuento ||
      pedido.tipo_venta !== tipoVenta ||
      (pedido.supervisor_id ?? "") !== supervisorId ||
      pedido.promotor_id !== promotorId ||
      String(pedido.dias_credito) !== diasCredito ||
      aInputFecha(pedido.fecha_pedido) !== fechaPedido ||
      aInputFecha(pedido.fecha_vencimiento) !== fechaVencimiento
    );
  }, [pedido, cantidad, precio, ivaPct, descuento, tipoVenta, supervisorId, promotorId, diasCredito, fechaPedido, fechaVencimiento]);

  if (!user) return <LoadingScreen />;
  if (pedido === undefined) return <LoadingScreen label="Cargando pedido…" />;

  if (pedido === null) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Editar pedido" />
        <EmptyState
          icon={FileWarning}
          title="Pedido no encontrado"
          description="Es posible que se haya eliminado o que el enlace sea incorrecto."
          action={<Button onClick={() => router.push("/pedidos")}>Volver a pedidos</Button>}
        />
      </div>
    );
  }

  const terminal = esTerminal(pedido.estado);
  const esGerencia = user.role === "owner" || user.role === "admin";

  if (!puedeVerPedido(user.role, user.id, pedido)) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Editar pedido" />
        <EmptyState
          icon={Ban}
          title="No puedes editar este pedido"
          description="Este pedido no forma parte de tu cartera."
          action={<Button onClick={() => router.push("/pedidos")}>Volver a pedidos</Button>}
        />
      </div>
    );
  }

  if (!puedeEditarPedido(user.role, user.id, pedido) || terminal || !config) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Editar pedido" subtitle={idCorto(pedido.id)} />
        <EmptyState
          icon={Ban}
          title={terminal ? "Este pedido ya no se puede editar" : "No puedes editar este pedido"}
          description={
            terminal
              ? "Los pedidos rechazados, cancelados o saldados quedan cerrados. Si necesitas corregir algo, consulta a supervisión."
              : "Solo el personal con supervisión o el promotor dueño del pedido pueden editarlo."
          }
          action={<Button onClick={() => router.push(`/pedidos/${id}`)}>Ver el pedido</Button>}
        />
      </div>
    );
  }

  async function guardar() {
    const nuevos: Record<string, string> = {};

    if (esGerencia && !promotorId) {
      nuevos.captador = "Elige quién captó el pedido.";
    }

    const cant = Number(cantidad);
    if (!cantidad.trim() || !Number.isInteger(cant) || cant <= 0) {
      nuevos.cantidad = "Escribe una cantidad de unidades (número entero mayor a 0).";
    }
    const precioNum = Number(precio);
    if (!precio.trim() || Number.isNaN(precioNum) || precioNum < 0) {
      nuevos.precio = "El precio unitario debe ser un número igual o mayor a 0.";
    }
    const dias = Number(diasCredito);
    if (tipoVenta === "credito" && (!diasCredito.trim() || !Number.isInteger(dias) || dias <= 0)) {
      nuevos.diasCredito = "El plazo debe ser un número de días mayor a 0.";
    }
    const d = Number(descuento);
    if (Number.isNaN(d) || d < 0) nuevos.descuento = "El descuento debe ser 0 o mayor.";
    if (!fechaPedido) nuevos.fechaPedido = "Indica la fecha del pedido.";
    if (!fechaVencimiento) nuevos.fechaVencimiento = "Indica la fecha de vencimiento.";
    if (fechaPedido && fechaVencimiento && fechaVencimiento < fechaPedido) {
      nuevos.fechaVencimiento = "El vencimiento no puede ser antes de la fecha del pedido.";
    }
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;

    setEnviando(true);
    try {
      await getDataProvider().updatePedido(id, {
        cantidad: cant,
        precio_unitario_usd: precioNum,
        iva_pct: Number(ivaPct) || 0,
        descuento_usd: d,
        tipo_venta: tipoVenta,
        supervisor_id: supervisorId || null,
        ...(esGerencia ? { promotor_id: promotorId } : {}),
        dias_credito: dias,
        fecha_pedido: new Date(`${fechaPedido}T12:00:00`).toISOString(),
        fecha_vencimiento: new Date(`${fechaVencimiento}T12:00:00`).toISOString(),
      });
      router.push(`/pedidos/${id}`);
    } finally {
      setEnviando(false);
    }
  }

  function cambiarDias(valor: string) {
    setDiasCredito(valor);
    const dias = Number(valor);
    if (Number.isInteger(dias) && dias > 0 && pedido) {
      const base = pedido.fecha_entrega ?? `${fechaPedido}T12:00:00`;
      setFechaVencimiento(aInputFecha(sumarDias(base, dias)));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Editar pedido"
        subtitle={pedido.producto}
        action={<Badge tone={ESTADO_PEDIDO_TONE[pedido.estado]}>{ESTADO_PEDIDO_LABELS[pedido.estado]}</Badge>}
      />

      <p className="rounded-xl bg-surface-muted p-3 text-sm text-muted">
        Corrige los datos equivocados y guarda. Los totales se recalculan automáticamente.
      </p>

      <Card className="flex flex-col gap-4 p-4">
        <h2 className="text-lg font-semibold text-foreground">Venta</h2>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Cantidad de unidades" htmlFor="cantidad" required error={errores.cantidad}>
            <Input
              id="cantidad"
              inputMode="numeric"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              placeholder="Ej: 10"
            />
          </Field>

          <Field label="Precio unitario (USD)" htmlFor="precio" required error={errores.precio}>
            <Input
              id="precio"
              inputMode="decimal"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
            />
          </Field>

          <div className="md:col-span-2">
            <p className="mb-2 text-sm font-medium text-foreground">Tipo de venta</p>
            <div className="grid grid-cols-2 gap-2">
              {(["credito", "contado"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTipoVenta(t)}
                  aria-pressed={tipoVenta === t}
                  className={
                    tipoVenta === t
                      ? "min-h-11 rounded-2xl bg-primary-soft px-3 text-sm font-semibold text-primary"
                      : "min-h-11 rounded-2xl bg-surface-muted px-3 text-sm font-medium text-muted hover:bg-border/70"
                  }
                >
                  {TIPO_VENTA_LABELS[t]}
                </button>
              ))}
            </div>
          </div>

          <Field label="IVA (%)" htmlFor="iva" hint="El precio ya incluye el IVA. Pon 0 para exonerar.">
            <Input
              id="iva"
              inputMode="decimal"
              value={ivaPct}
              onChange={(e) => setIvaPct(e.target.value)}
            />
          </Field>

          <Field label="Descuento (USD)" htmlFor="descuento" error={errores.descuento}>
            <Input
              id="descuento"
              inputMode="decimal"
              value={descuento}
              onChange={(e) => setDescuento(e.target.value)}
            />
          </Field>

          {esGerencia ? (
            <Field
              label="Captado por"
              htmlFor="captador"
              required
              error={errores.captador}
              hint="Promotor responsable de la venta."
            >
              <Select
                id="captador"
                value={promotorId}
                onChange={(e) => setPromotorId(e.target.value)}
              >
                <option value="">Selecciona quién captó</option>
                {promotores.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}

          <Field label="Supervisor" htmlFor="supervisor">
            <Select
              id="supervisor"
              value={supervisorId}
              onChange={(e) => setSupervisorId(e.target.value)}
            >
              <option value="">Sin asignar</option>
              {supervisores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Card>

      <Card className="flex flex-col gap-4 p-4">
        <h2 className="text-lg font-semibold text-foreground">Fechas y plazo</h2>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Fecha del pedido" htmlFor="fecha-pedido" required error={errores.fechaPedido}>
            <Input
              id="fecha-pedido"
              type="date"
              value={fechaPedido}
              onChange={(e) => setFechaPedido(e.target.value)}
            />
          </Field>

          <Field
            label="Fecha de vencimiento"
            htmlFor="fecha-vencimiento"
            required
            error={errores.fechaVencimiento}
          >
            <Input
              id="fecha-vencimiento"
              type="date"
              value={fechaVencimiento}
              onChange={(e) => setFechaVencimiento(e.target.value)}
            />
          </Field>

          {tipoVenta === "credito" ? (
            <Field
              label="Plazo de crédito (días)"
              htmlFor="dias"
              error={errores.diasCredito}
              hint="Al cambiarlo se ajusta la fecha de vencimiento."
            >
              <Input
                id="dias"
                inputMode="numeric"
                value={diasCredito}
                onChange={(e) => cambiarDias(e.target.value)}
              />
            </Field>
          ) : null}
        </div>
      </Card>

      <Card className="flex flex-col gap-2 p-4">
        <h2 className="text-lg font-semibold text-foreground">Resumen</h2>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">Subtotal</span>
          <span className="font-medium text-foreground">{usd(totales.subtotal)}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">Descuento</span>
          <span className="font-medium text-foreground">− {usd(Number(descuento) || 0)}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">IVA incluido ({Number(ivaPct) || 0}%)</span>
          <span className="font-medium text-foreground">{usd(totales.iva)}</span>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="text-base font-semibold text-foreground">Total</span>
          <span className="text-lg font-bold text-foreground">{usd(totales.total)}</span>
        </div>
        {pedido.monto_pagado_usd > 0 ? (
          <p className="text-xs text-muted">
            Ya se han pagado {usd(pedido.monto_pagado_usd)} de este pedido.
          </p>
        ) : null}
      </Card>

      <div className="flex gap-3">
        <Button
          variant="secondary"
          size="lg"
          onClick={() => router.push(`/pedidos/${id}`)}
          disabled={enviando}
          className="flex-1"
        >
          Cancelar
        </Button>
        <Button size="lg" onClick={guardar} disabled={enviando || !cambios} className="flex-[2]">
          {enviando ? <Spinner className="h-5 w-5" /> : null}
          <Save className="h-4 w-4" aria-hidden />
          Guardar cambios
        </Button>
      </div>
    </div>
  );
}
