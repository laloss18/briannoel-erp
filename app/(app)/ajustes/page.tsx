"use client";

import { Check, RefreshCw, ShieldCheck, Wifi } from "lucide-react";
import { AppUpdateCard } from "@/components/settings/app-update-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CompactFieldRow } from "@/components/ui/compact-field-row";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useSettingsPage } from "@/lib/hooks/use-settings-page";
import { useSync } from "@/lib/sync/sync-context";
import { ROLE_LABELS } from "@/lib/utils/labels";

export default function AjustesPage() {
  const {
    autoSyncEnabled,
    setAutoSyncEnabled,
    pendingCount,
    sincronizando,
    sincronizarAhora,
  } = useSync();

  const {
    user,
    loading,
    canManageConfig,
    name,
    setName,
    phone,
    setPhone,
    email,
    setEmail,
    savingProfile,
    profileMessage,
    profileError,
    handleSaveProfile,
    closeThreshold,
    setCloseThreshold,
    savingThreshold,
    thresholdMessage,
    thresholdError,
    handleSaveThreshold,
    prizeMinUnits,
    setPrizeMinUnits,
    prizeFullPrice,
    setPrizeFullPrice,
    savingPrizeRules,
    prizeRulesMessage,
    prizeRulesError,
    handleSavePrizeRules,
  } = useSettingsPage();

  if (loading || !user) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Ajustes" subtitle="Cargando configuración del sistema..." />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="flex flex-col gap-3 lg:col-span-5">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-80 w-full rounded-2xl" />
          </div>
          <div className="flex flex-col gap-5 lg:col-span-7">
            <Skeleton className="h-44 w-full rounded-2xl" />
            <Skeleton className="h-44 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Ajustes" subtitle="Perfil de usuario y configuración del negocio" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="flex flex-col gap-3 lg:col-span-5">
          <h2 className="text-lg font-semibold text-foreground">Mis datos</h2>
          <Card className="flex flex-col gap-4 p-4 sm:p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Nombre" htmlFor="nombre" required>
                <Input
                  id="nombre"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="min-h-[44px]"
                />
              </Field>
              <Field label="Teléfono" htmlFor="telefono">
                <Input
                  id="telefono"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="min-h-[44px] font-mono tabular-nums"
                />
              </Field>
            </div>
            <Field label="Correo" htmlFor="email" required>
              <Input
                id="email"
                type="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-[44px]"
              />
            </Field>
            <div className="flex flex-col gap-1.5">
              <CompactFieldRow
                label="Rol"
                icon={<ShieldCheck className="h-4 w-4" aria-hidden />}
              >
                <Badge tone="primary" size="sm">
                  {ROLE_LABELS[user.role]}
                </Badge>
              </CompactFieldRow>
              <p className="text-xs text-muted px-1">
                El rol lo asigna la empresa y no se puede cambiar aquí.
              </p>
            </div>

            {profileError ? <p className="text-sm font-medium text-danger">{profileError}</p> : null}
            {profileMessage ? (
              <p className="flex items-center gap-1.5 text-sm font-medium text-success">
                <Check className="h-4 w-4" aria-hidden />
                {profileMessage}
              </p>
            ) : null}

            <Button
              size="lg"
              fullWidth
              onClick={handleSaveProfile}
              disabled={savingProfile}
              className="min-h-[44px]"
            >
              {savingProfile ? <Spinner className="h-5 w-5" /> : null}
              Guardar
            </Button>
          </Card>

          <Card className="flex flex-col gap-3.5 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <Wifi className="h-4.5 w-4.5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-foreground">
                      Sincronización automática
                    </h3>
                    <Badge tone={autoSyncEnabled ? "success" : "neutral"} size="sm">
                      {autoSyncEnabled ? "Activa" : "Manual"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted mt-0.5">
                    {autoSyncEnabled
                      ? "Envía tus cambios automáticamente a la nube apenas haya conexión a internet."
                      : "Los cambios quedan guardados en este dispositivo hasta que pulses «Sincronizar ahora»."}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                id="toggle-auto-sync"
                aria-checked={autoSyncEnabled}
                aria-label="Activar o desactivar sincronización automática"
                onClick={() => setAutoSyncEnabled(!autoSyncEnabled)}
                className="inline-flex min-h-[44px] min-w-[48px] shrink-0 items-center justify-center cursor-pointer self-center active:scale-[0.97]"
              >
                <span
                  className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-colors ${
                    autoSyncEnabled
                      ? "bg-primary border-primary"
                      : "bg-surface-muted border-border-strong"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-surface shadow-xs transition-transform ${
                      autoSyncEnabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/50">
              <span className="text-xs text-muted font-medium">
                {pendingCount > 0 ? (
                  <>
                    Pendientes por subir:{" "}
                    <strong className="font-mono text-foreground">{pendingCount}</strong>
                  </>
                ) : (
                  "Todo sincronizado en este dispositivo"
                )}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={sincronizando}
                onClick={() => void sincronizarAhora()}
                className="min-h-[44px] text-xs font-bold gap-1.5"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${sincronizando ? "animate-spin" : ""}`}
                  aria-hidden
                />
                {sincronizando ? "Sincronizando…" : "Sincronizar ahora"}
              </Button>
            </div>
          </Card>

          <AppUpdateCard />
        </section>

        {canManageConfig ? (
          <section className="flex flex-col gap-5 lg:col-span-7">
            <Card className="flex flex-col gap-4 p-4 sm:p-5">
              <div>
                <h3 className="text-sm font-bold text-foreground">Cierre manual de pedidos y condonación</h3>
                <p className="text-xs text-muted">
                  Umbral máximo en USD para que dueños y administradores puedan cerrar una cuenta con saldo residual (ADR-38).
                </p>
              </div>

              <form onSubmit={handleSaveThreshold} className="flex flex-col gap-3.5">
                <Field
                  label="Umbral máximo de condonación ($ USD)"
                  htmlFor="umbral-cierre"
                  hint="Por defecto $1.00 USD. Si el saldo pendiente es menor o igual a este monto, se permite liquidar la cuenta."
                  required
                >
                  <Input
                    id="umbral-cierre"
                    type="number"
                    step="0.01"
                    min="0"
                    value={closeThreshold}
                    onChange={(e) => setCloseThreshold(e.target.value)}
                    className="min-h-[44px] font-mono tabular-nums"
                  />
                </Field>

                {thresholdError ? <p className="text-xs font-medium text-danger">{thresholdError}</p> : null}
                {thresholdMessage ? (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-success">
                    <Check className="h-4 w-4" aria-hidden />
                    {thresholdMessage}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  variant="secondary"
                  size="md"
                  aria-label="Guardar umbral"
                  className="min-h-[44px] text-xs font-bold gap-2 self-start"
                  disabled={savingThreshold}
                >
                  {savingThreshold ? <Spinner className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                  Guardar
                </Button>
              </form>
            </Card>

            <Card className="flex flex-col gap-4 p-4 sm:p-5">
              <div>
                <h3 className="text-sm font-bold text-foreground">Reglas de premios en stock</h3>
                <p className="text-xs text-muted">
                  Define el mínimo de unidades por bloque y el precio unitario full (USD) para pedidos a crédito con opción a premio (ADR-44).
                </p>
              </div>

              <form onSubmit={handleSavePrizeRules} className="flex flex-col gap-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field
                    label="Unidades mínimas por premio"
                    htmlFor="unidades-minimas-premio"
                    hint="Por defecto 42 unidades (1 caja)."
                    required
                  >
                    <Input
                      id="unidades-minimas-premio"
                      type="number"
                      step="1"
                      min="1"
                      value={prizeMinUnits}
                      onChange={(e) => setPrizeMinUnits(e.target.value)}
                      className="min-h-[44px] font-mono tabular-nums"
                    />
                  </Field>

                  <Field
                    label="Precio full con premio ($ USD/u)"
                    htmlFor="precio-unitario-premio"
                    hint="Por defecto $2.00 USD por unidad."
                    required
                  >
                    <Input
                      id="precio-unitario-premio"
                      type="number"
                      step="0.0001"
                      min="0.0001"
                      value={prizeFullPrice}
                      onChange={(e) => setPrizeFullPrice(e.target.value)}
                      className="min-h-[44px] font-mono tabular-nums"
                    />
                  </Field>
                </div>

                {prizeRulesError ? (
                  <p className="text-xs font-medium text-danger">{prizeRulesError}</p>
                ) : null}
                {prizeRulesMessage ? (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-success">
                    <Check className="h-4 w-4" aria-hidden />
                    {prizeRulesMessage}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  variant="secondary"
                  size="md"
                  className="min-h-[44px] text-xs font-bold gap-2 self-start"
                  disabled={savingPrizeRules}
                >
                  {savingPrizeRules ? <Spinner className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                  Guardar
                </Button>
              </form>
            </Card>
          </section>
        ) : null}
      </div>
    </div>
  );
}
