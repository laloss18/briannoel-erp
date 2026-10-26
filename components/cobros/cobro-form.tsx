"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { cobradoPorId } from "@/lib/cobros";
import { getDataProvider } from "@/lib/data";
import { numero, usd, ves } from "@/lib/format";
import { METODO_PAGO_LABELS, MONEDA_LABELS } from "@/lib/labels";
import { idCorto, esCobrable } from "@/lib/pedidos";
import { BANCOS_VENEZUELA } from "@/lib/bancos";
import { puedeVerificarCobro } from "@/lib/permisos";
import { useSession } from "@/lib/session/session-provider";
import { obtenerTasaBcv, obtenerTasaLocal } from "@/lib/tasa";
import {
  cobroEnUsd,
  saldoPendienteUsd,
  type Cobro,
  type MetodoPago,
  type Moneda,
  type Pedido,
  type Profile,
} from "@/types";

const METODOS_USD: MetodoPago[] = ["efectivo_usd", "zelle", "binance"];
const METODOS_VES: MetodoPago[] = ["efectivo_bs", "pago_movil", "transferencia"];
const METODOS_CON_TRANSACCION: MetodoPago[] = ["zelle", "pago_movil", "transferencia", "binance"];
const METODOS_CON_BANCO: MetodoPago[] = ["pago_movil", "transferencia"];

export interface CobroFormProps {
  pedidos: Pedido[];
  pedidoIdInicial?: string;
  nombreCliente: (clienteId: string) => string;
  onGuardado: () => void;
  cobroInicial?: Cobro;
  onCancelar?: () => void;
}

function hoyIso(): string {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

function aFechaInput(iso: string): string {
  const d = new Date(iso);
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

export function CobroForm({
  pedidos,
  pedidoIdInicial,
  nombreCliente,
  onGuardado,
  cobroInicial,
  onCancelar,
}: CobroFormProps) {
  const { user } = useSession();
  const esEdicion = Boolean(cobroInicial);
  const esGerencia = user?.role === "owner" || user?.role === "admin";
  const [perfiles, setPerfiles] = useState<Profile[]>([]);
  const [cobradoPor, setCobradoPor] = useState(() =>
    cobroInicial ? cobradoPorId(cobroInicial) : "",
  );
  const pedidosCobrables = useMemo(() => pedidos.filter((p) => esCobrable(p.estado)), [pedidos]);
  const [pedidoId, setPedidoId] = useState(() => {
    if (cobroInicial) return cobroInicial.pedido_id;
    if (pedidoIdInicial && pedidosCobrables.some((p) => p.id === pedidoIdInicial)) {
      return pedidoIdInicial;
    }
    return pedidosCobrables[0]?.id ?? "";
  });
  const [fecha, setFecha] = useState(cobroInicial ? aFechaInput(cobroInicial.fecha_cobro) : hoyIso());
  const [monto, setMonto] = useState(cobroInicial ? String(cobroInicial.monto) : "");
  const [moneda, setMoneda] = useState<Moneda>(cobroInicial?.moneda ?? "VES");
  const [metodo, setMetodo] = useState<MetodoPago>(cobroInicial?.metodo_pago ?? "efectivo_bs");
  const [numeroTransaccion, setNumeroTransaccion] = useState(
    cobroInicial?.numero_transaccion ?? "",
  );
  const [bancoEmisor, setBancoEmisor] = useState(cobroInicial?.banco_emisor ?? "");
  const [tasa, setTasa] = useState(() => cobroInicial?.tasa_aplicada ?? obtenerTasaLocal() ?? 0);
  const [cargandoTasa, setCargandoTasa] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [montoRecibido, setMontoRecibido] = useState("");
  // La edición invalida la verificación (ADR-24); este toggle re-aplica la marca al guardar (ADR-27).
  const [marcarVerificado, setMarcarVerificado] = useState(false);

  useEffect(() => {
    const guardada = obtenerTasaLocal();
    let activo = true;
    obtenerTasaBcv()
      .then((t) => {
        if (!activo) return;
        if (t) {
          setTasa(t);
        } else {
          const provider = getDataProvider();
          provider.getTasaActual().then((row) => {
            if (!activo) return;
            setTasa(guardada ?? row?.tasa ?? 1);
          });
        }
      })
      .finally(() => {
        if (activo) setCargandoTasa(false);
      });
    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    let activo = true;
    getDataProvider()
      .listProfiles()
      .then((lista) => {
        if (activo) setPerfiles(lista);
      });
    return () => {
      activo = false;
    };
  }, []);

  const perfilesCobro = useMemo(
    () => perfiles.filter((p) => p.role === "cobrador" || p.role === "supervisor"),
    [perfiles],
  );
  const nombreCobradoPor = useMemo(() => {
    const id = cobradoPor || user?.id || "";
    return perfiles.find((p) => p.id === id)?.name ?? "—";
  }, [perfiles, cobradoPor, user?.id]);

  const metodos = moneda === "USD" ? METODOS_USD : METODOS_VES;
  const conTransaccion = METODOS_CON_TRANSACCION.includes(metodo);
  const metodoUsaBanco = METODOS_CON_BANCO.includes(metodo);

  function cambiarMetodo(m: MetodoPago) {
    setMetodo(m);
    if (!METODOS_CON_BANCO.includes(m)) setBancoEmisor("");
    if (!METODOS_CON_TRANSACCION.includes(m)) setNumeroTransaccion("");
  }

  function cambiarMoneda(m: Moneda) {
    setMoneda(m);
    const nuevos = m === "USD" ? METODOS_USD : METODOS_VES;
    if (!nuevos.includes(metodo)) cambiarMetodo(nuevos[0]);
    if (m === "USD") setBancoEmisor("");
  }

  const pedidoSel = pedidos.find((p) => p.id === pedidoId) ?? null;
  const saldoSel = pedidoSel ? saldoPendienteUsd(pedidoSel) : 0;
  const montoNum = Number(monto);
  const montoUsd =
    Number.isFinite(montoNum) && montoNum > 0 ? cobroEnUsd(montoNum, moneda, tasa) : 0;

  async function refrescarTasa() {
    setCargandoTasa(true);
    try {
      const t = await obtenerTasaBcv();
      if (t) {
        setTasa(t);
      } else {
        setError("No hay internet para obtener la tasa. Puedes escribirla manualmente.");
      }
    } finally {
      setCargandoTasa(false);
    }
  }

  async function guardar() {
    setError(null);
    if (!user) {
      setError("Tu sesión no está activa. Vuelve a entrar.");
      return;
    }
    if (!pedidoSel) {
      setError("Selecciona un pedido.");
      return;
    }
    if (!esEdicion && esGerencia && !cobradoPor) {
      setError("Elige quién cobró el pago.");
      return;
    }
    if (!esEdicion && !esCobrable(pedidoSel.estado)) {
      setError("Este pedido aún no ha sido entregado. Primero registra la entrega para poder cobrar.");
      return;
    }
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      setError("Ingresa un monto mayor a cero.");
      return;
    }
    if (moneda === "VES" && (!Number.isFinite(tasa) || tasa <= 0)) {
      setError("La tasa debe ser un número mayor a 0.");
      return;
    }
    if (metodoUsaBanco && !bancoEmisor) {
      setError("Elige el banco desde donde se hizo el pago.");
      return;
    }
    let digitos = "";
    if (conTransaccion) {
      digitos = numeroTransaccion.replace(/\D/g, "");
      if (!digitos) {
        setError("Escribe el número de transacción para evitar pagos duplicados.");
        return;
      }
      if (digitos.length < 6) {
        setError("El número de transacción debe tener al menos 6 dígitos.");
        return;
      }
    }

    const fechaIso = new Date(`${fecha}T12:00:00`).toISOString();
    const nro = conTransaccion ? digitos : null;
    const banco = metodoUsaBanco ? bancoEmisor || null : null;
    const perfilCobro = esGerencia
      ? perfilesCobro.find((p) => p.id === cobradoPor) ?? null
      : null;

    setProcesando(true);
    try {
      if (conTransaccion) {
        const existentes = await getDataProvider().listCobros();
        const duplicado = existentes.some((c) => {
          if (esEdicion && cobroInicial && c.id === cobroInicial.id) return false;
          if (c.moneda !== moneda || c.monto !== montoNum) return false;
          if ((c.numero_transaccion ?? "").replace(/\D/g, "") !== digitos) return false;
          if ((c.banco_emisor ?? null) !== banco) return false;
          return aFechaInput(c.fecha_cobro) === fecha;
        });
        if (duplicado) {
          setError(
            "Ya existe un pago con ese número de transacción, banco, fecha y monto. Revisa antes de guardar.",
          );
          return;
        }
      }

      const provider = getDataProvider();
      if (esEdicion && cobroInicial) {
        await provider.updateCobro(cobroInicial.id, {
          monto: montoNum,
          moneda,
          metodo_pago: metodo,
          numero_transaccion: nro,
          banco_emisor: banco,
          tasa_bcv: tasa,
          fecha_cobro: fechaIso,
          editado_por: user.id,
        });
        // Guardar invalida la verificación; si el editor la marcó, se re-aplica en el mismo flujo.
        if (marcarVerificado) {
          await provider.verificarCobro(cobroInicial.id, true, user.id);
        }
      } else {
        await provider.createCobro({
          pedido_id: pedidoSel.id,
          cliente_id: pedidoSel.cliente_id,
          monto: montoNum,
          moneda,
          metodo_pago: metodo,
          numero_transaccion: nro,
          banco_emisor: banco,
          tasa_bcv: tasa,
          fecha_cobro: fechaIso,
          registrado_por: user.id,
          cobrador_id: perfilCobro?.role === "cobrador" ? perfilCobro.id : null,
          supervisor_id: perfilCobro?.role === "supervisor" ? perfilCobro.id : null,
        });
      }
      onGuardado();
    } finally {
      setProcesando(false);
    }
  }

  if (!esEdicion && pedidosCobrables.length === 0) {
    return (
      <p className="rounded-xl bg-warning-soft p-3 text-sm font-medium text-warning">
        No hay pedidos entregados con saldo por cobrar. Primero registra la entrega del pedido.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {!esEdicion && pedidosCobrables.length > 1 ? (
        <Field label="Pedido" htmlFor="cobro-pedido">
          <Select
            id="cobro-pedido"
            value={pedidoId}
            onChange={(e) => setPedidoId(e.target.value)}
          >
            {pedidosCobrables.map((p) => (
              <option key={p.id} value={p.id}>
                {nombreCliente(p.cliente_id)} · {idCorto(p.id)}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      {!esEdicion && esGerencia ? (
        <Field
          label="Cobrado por"
          htmlFor="cobro-cobrado-por"
          required
          hint="Cobrador o supervisor que recibió el pago."
        >
          <Select
            id="cobro-cobrado-por"
            value={cobradoPor}
            onChange={(e) => setCobradoPor(e.target.value)}
          >
            <option value="">Selecciona quién cobró</option>
            {perfilesCobro.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      {esEdicion && esGerencia ? (
        <div className="flex items-center justify-between rounded-xl bg-surface-muted px-3 py-2 text-sm">
          <span className="text-muted">Cobrado por</span>
          <span className="font-semibold text-foreground">{nombreCobradoPor}</span>
        </div>
      ) : null}

      <div className="flex items-center justify-between rounded-xl bg-surface-muted px-3 py-2 text-sm">
        <span className="text-muted">Saldo pendiente</span>
        <span className="font-semibold text-foreground">{usd(saldoSel)}</span>
      </div>

      <Field label="Fecha del pago" htmlFor="cobro-fecha" required>
        <Input
          id="cobro-fecha"
          type="date"
          value={fecha}
          max={hoyIso()}
          onChange={(e) => setFecha(e.target.value)}
        />
      </Field>

      <div>
        <p className="mb-2 text-sm font-medium text-foreground">Moneda</p>
        <div className="grid grid-cols-2 gap-2">
          {(["VES", "USD"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => cambiarMoneda(m)}
              aria-pressed={moneda === m}
              className={
                moneda === m
                  ? "min-h-11 rounded-2xl bg-primary-soft px-3 text-sm font-semibold text-primary"
                  : "min-h-11 rounded-2xl bg-surface-muted px-3 text-sm font-medium text-muted hover:bg-border/70"
              }
            >
              {MONEDA_LABELS[m]}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-foreground">Método de pago</p>
        <div className="grid grid-cols-2 gap-2">
          {metodos.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => cambiarMetodo(m)}
              aria-pressed={metodo === m}
              className={
                metodo === m
                  ? "min-h-11 rounded-2xl bg-primary-soft px-3 text-sm font-semibold text-primary"
                  : "min-h-11 rounded-2xl bg-surface-muted px-3 text-sm font-medium text-muted hover:bg-border/70"
              }
            >
              {METODO_PAGO_LABELS[m]}
            </button>
          ))}
        </div>
      </div>

      <Field label={`Monto en ${MONEDA_LABELS[moneda]}`} htmlFor="cobro-monto" required>
        <Input
          id="cobro-monto"
          inputMode="decimal"
          value={monto}
          onChange={(e) => setMonto(e.target.value)}
          placeholder="0"
        />
      </Field>

      {/* Asistente de cálculo de vuelto instantáneo (útil para efectivo en calle) */}
      <Field
        label="Monto recibido del cliente (opcional)"
        htmlFor="cobro-recibido"
        hint="Ingresa el billete o importe recibido para calcular el vuelto en vivo."
      >
        <Input
          id="cobro-recibido"
          inputMode="decimal"
          value={montoRecibido}
          onChange={(e) => setMontoRecibido(e.target.value)}
          placeholder={monto ? `Ej: ${monto}` : "0"}
        />
      </Field>

      {(() => {
        const recibidoNum = Number(montoRecibido);
        if (!montoRecibido || Number.isNaN(recibidoNum) || recibidoNum <= 0) return null;
        const cobroNum = Number(monto) || 0;
        const diferencia = recibidoNum - cobroNum;

        if (diferencia < 0) {
          return (
            <div className="rounded-xl border border-warning/40 bg-warning-soft/60 p-3 text-xs text-warning-foreground flex items-center justify-between">
              <span>⚠️ El monto recibido es menor al monto a cobrar.</span>
              <span className="font-bold">Faltan {moneda === "USD" ? usd(Math.abs(diferencia)) : ves(Math.abs(diferencia))}</span>
            </div>
          );
        }

        const vueltoMoneda = diferencia;
        let vueltoAltTexto = "";
        if (moneda === "USD" && tasa > 0) {
          vueltoAltTexto = `(${ves(vueltoMoneda * tasa)})`;
        } else if (moneda === "VES" && tasa > 0) {
          vueltoAltTexto = `(${usd(vueltoMoneda / tasa)})`;
        }

        return (
          <div className="rounded-2xl border border-success/35 bg-success-soft p-3.5 shadow-2xs flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-success">
              Vuelto a entregar al cliente
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-black text-success">
                {moneda === "USD" ? usd(vueltoMoneda) : ves(vueltoMoneda)}
              </span>
              {vueltoAltTexto ? (
                <span className="text-xs sm:text-sm font-semibold text-muted">
                  {vueltoAltTexto}
                </span>
              ) : null}
            </div>
          </div>
        );
      })()}

      <Field
        label="Tasa de cambio (Bs/USD)"
        htmlFor="cobro-tasa"
        required={moneda === "VES"}
        hint="Tasa de referencia"
      >
        <div className="flex gap-2">
          <Input
            id="cobro-tasa"
            inputMode="decimal"
            value={tasa ? String(tasa) : ""}
            onChange={(e) => {
              setTasa(Number(e.target.value) || 0);
            }}
            placeholder="Ej: 62,50"
          />
          <Button
            variant="secondary"
            onClick={refrescarTasa}
            disabled={cargandoTasa}
            aria-label="Actualizar tasa de cambio"
            className="shrink-0"
          >
            {cargandoTasa ? (
              <Spinner className="h-4 w-4" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden />
            )}
          </Button>
        </div>
      </Field>

      {conTransaccion ? (
        <Field
          label="Número de transacción"
          htmlFor="cobro-transaccion"
          required
          hint="Solo números (mínimo 6 dígitos). Evita pagos duplicados."
        >
          <Input
            id="cobro-transaccion"
            inputMode="numeric"
            value={numeroTransaccion}
            onChange={(e) => setNumeroTransaccion(e.target.value.replace(/\D/g, ""))}
            placeholder="Ej: 123456"
          />
        </Field>
      ) : null}

      {metodoUsaBanco ? (
        <Field label="Banco emisor" htmlFor="cobro-banco" required hint="Banco desde donde se hizo el pago.">
          <Select id="cobro-banco" value={bancoEmisor} onChange={(e) => setBancoEmisor(e.target.value)}>
            <option value="">Selecciona el banco</option>
            {BANCOS_VENEZUELA.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      {moneda === "VES" && montoUsd > 0 ? (
        <p className="text-sm text-muted">
          Equivale a <span className="font-semibold text-foreground">{usd(montoUsd)}</span>
        </p>
      ) : null}
      {moneda === "USD" && Number.isFinite(montoNum) && montoNum > 0 ? (
        <p className="text-sm text-muted">
          {tasa > 0 ? (
            <>
              Equivale a{" "}
              <span className="font-semibold text-foreground">
                Bs {ves(montoNum * tasa)}
              </span>{" "}
              · tasa {numero(tasa)} Bs/USD
            </>
          ) : cargandoTasa ? (
            "Obteniendo tasa…"
          ) : (
            "Escribe la tasa de cambio arriba para ver el equivalente en Bs."
          )}
        </p>
      ) : null}
      {montoUsd > saldoSel && saldoSel > 0 ? (
        <p className="text-sm text-warning">
          El monto supera el saldo pendiente ({usd(saldoSel)}).
        </p>
      ) : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {esEdicion && user && puedeVerificarCobro(user.role) ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-surface-muted/70 p-3">
          <p className="text-sm font-medium text-foreground">Verificación del pago</p>
          <button
            type="button"
            onClick={() => setMarcarVerificado((v) => !v)}
            aria-pressed={marcarVerificado}
            className={
              marcarVerificado
                ? "flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-success-soft px-4 text-sm font-semibold text-success"
                : "flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-surface px-4 text-sm font-medium text-muted shadow-soft"
            }
          >
            <ShieldCheck className="h-4 w-4" aria-hidden />
            {marcarVerificado ? "Marcado como verificado" : "Sin verificar"}
          </button>
          <p className="text-xs text-muted">
            Al guardar, la edición deja el pago sin verificar. Marca esta opción si quieres que
            quede verificado.
          </p>
        </div>
      ) : null}

      {esEdicion ? (
        <div className="flex gap-3">
          {onCancelar ? (
            <Button variant="secondary" size="lg" onClick={onCancelar} disabled={procesando} className="flex-1">
              Cancelar
            </Button>
          ) : null}
          <Button size="lg" onClick={guardar} disabled={procesando} className={onCancelar ? "flex-[2]" : ""}>
            {procesando ? <Spinner className="h-5 w-5" /> : null}
            Guardar cambios
          </Button>
        </div>
      ) : (
        <Button size="lg" fullWidth disabled={procesando} onClick={guardar}>
          {procesando ? <Spinner className="h-5 w-5" /> : null}
          Guardar cobro
        </Button>
      )}
    </div>
  );
}
