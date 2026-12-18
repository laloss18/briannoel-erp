"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, KeyRound, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { StatusBanner } from "@/components/ui/status-banner";
import { useSession } from "@/lib/session/session-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface TotpFactorSummary {
  id: string;
  friendly_name?: string;
  status: string;
}

interface EnrollmentState {
  factorId: string;
  qrCode: string;
  secret: string;
}

export function MfaSecurityCard() {
  const { user, authMode } = useSession();
  const [loading, setLoading] = useState(true);
  const [factors, setFactors] = useState<TotpFactorSummary[]>([]);
  const [currentAal, setCurrentAal] = useState<string | null>(null);
  const [enrollment, setEnrollment] = useState<EnrollmentState | null>(null);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isPrivilegedRole = user?.role === "owner" || user?.role === "admin";

  const refreshMfaState = useCallback(async () => {
    if (authMode !== "supabase") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const [factorsRes, aalRes] = await Promise.all([
        supabase.auth.mfa.listFactors(),
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      ]);
      if (!factorsRes.error && factorsRes.data) {
        const verified = (factorsRes.data.totp ?? []).filter((f) => f.status === "verified");
        setFactors(verified);
      }
      if (!aalRes.error && aalRes.data) {
        setCurrentAal(aalRes.data.currentLevel ?? null);
      }
    } catch {
      // Offline or unavailable: keep current state
    } finally {
      setLoading(false);
    }
  }, [authMode]);

  useEffect(() => {
    if (authMode !== "supabase") return;
    let active = true;
    const supabase = createSupabaseBrowserClient();
    void Promise.all([
      supabase.auth.mfa.listFactors(),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    ])
      .then(([factorsRes, aalRes]) => {
        if (!active) return;
        if (!factorsRes.error && factorsRes.data) {
          const verified = (factorsRes.data.totp ?? []).filter((f) => f.status === "verified");
          setFactors(verified);
        }
        if (!aalRes.error && aalRes.data) {
          setCurrentAal(aalRes.data.currentLevel ?? null);
        }
      })
      .catch(() => {
        // Offline or unavailable: keep current state
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authMode]);

  if (authMode !== "supabase" || !user) {
    return null;
  }

  const hasVerifiedTotp = factors.length > 0;

  async function handleStartEnroll() {
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Briannoel ERP",
      });
      if (enrollError || !data?.totp) {
        setError("No se pudo iniciar la configuración de 2FA. Intenta de nuevo.");
        return;
      }
      setEnrollment({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
      setCode("");
    } catch {
      setError("No se pudo conectar para configurar 2FA.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyEnroll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enrollment || submitting) return;
    const cleanCode = code.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleanCode)) {
      setError("Ingresa el código de 6 dígitos de tu aplicación autenticadora.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: challengeData, error: challengeError } =
        await supabase.auth.mfa.challenge({ factorId: enrollment.factorId });

      if (challengeError || !challengeData) {
        setError("No se pudo validar el reto de seguridad. Intenta de nuevo.");
        return;
      }

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: enrollment.factorId,
        challengeId: challengeData.id,
        code: cleanCode,
      });

      if (verifyError) {
        setError("Código incorrecto o expirado. Verifica tu app autenticadora.");
        return;
      }

      setEnrollment(null);
      setCode("");
      setSuccess("Verificación en dos pasos (MFA TOTP) activada correctamente.");
      await refreshMfaState();
    } catch {
      setError("Error de conexión al verificar el código.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemoveFactor(factorId: string) {
    if (submitting) return;
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId });
      if (unenrollError) {
        setError("No se pudo desactivar el factor MFA.");
        return;
      }
      setSuccess("Factor MFA eliminado. Recomendamos configurar uno nuevo de inmediato.");
      await refreshMfaState();
    } catch {
      setError("Error de conexión al eliminar el factor MFA.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4 p-5 border border-border/80 bg-surface shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              hasVerifiedTotp ? "bg-success-soft text-success" : "bg-warning-soft text-warning"
            }`}
          >
            {hasVerifiedTotp ? (
              <ShieldCheck className="h-5 w-5" aria-hidden />
            ) : (
              <ShieldAlert className="h-5 w-5" aria-hidden />
            )}
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">
              Verificación en dos pasos (MFA)
            </h3>
            <p className="text-xs text-muted">
              {hasVerifiedTotp
                ? `Protegida con autenticador TOTP (${currentAal === "aal2" ? "sesión verificada AAL2" : "verificación requerida al iniciar sesión"})`
                : isPrivilegedRole
                  ? "Obligatoria para cuentas administrativas (Owner / Admin)."
                  : "Agrega una capa extra de seguridad con Google Authenticator o Authy."}
            </p>
          </div>
        </div>
      </div>

      {isPrivilegedRole && !loading && !hasVerifiedTotp && !enrollment ? (
        <StatusBanner tone="warning" icon={ShieldAlert}>
          Tu cuenta tiene privilegios administrativos. Activa la verificación en dos pasos (TOTP)
          para proteger el acceso y las operaciones sensibles.
        </StatusBanner>
      ) : null}

      {error ? (
        <StatusBanner tone="danger" icon={AlertCircle} role="alert">
          {error}
        </StatusBanner>
      ) : null}

      {success ? (
        <StatusBanner tone="success" icon={CheckCircle2}>
          {success}
        </StatusBanner>
      ) : null}

      {enrollment ? (
        <form onSubmit={handleVerifyEnroll} className="flex flex-col gap-4 rounded-xl border border-border/70 bg-canvas p-4">
          <p className="text-sm font-medium text-foreground">
            1. Escanea este código QR con tu app autenticadora (Google Authenticator, Microsoft Authenticator o Authy):
          </p>
          <div className="flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={enrollment.qrCode}
              alt="Código QR para configurar verificación en dos pasos"
              width={192}
              height={192}
              className="rounded-lg border border-border bg-white p-2"
            />
          </div>
          <div className="rounded-lg bg-surface p-3 border border-border/60">
            <p className="text-xs font-semibold text-muted">Clave manual de respaldo:</p>
            <p className="mt-1 select-all break-all font-mono text-xs text-foreground">
              {enrollment.secret}
            </p>
          </div>

          <Field label="2. Código de 6 dígitos" htmlFor="mfa-enroll-code" required>
            <Input
              id="mfa-enroll-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123456"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={submitting} className="min-h-[44px]">
              {submitting ? "Verificando..." : "Confirmar y activar MFA"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => {
                setEnrollment(null);
                setCode("");
                setError(null);
              }}
              className="min-h-[44px]"
            >
              Cancelar
            </Button>
          </div>
        </form>
      ) : hasVerifiedTotp ? (
        <div className="flex flex-col gap-2">
          {factors.map((factor) => (
            <div
              key={factor.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-canvas px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-4 w-4 text-primary" aria-hidden />
                <span className="text-sm font-medium text-foreground">
                  {factor.friendly_name || "Autenticador TOTP"}
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                disabled={submitting}
                onClick={() => void handleRemoveFactor(factor.id)}
                className="min-h-[44px] text-danger hover:text-danger"
              >
                <Trash2 className="h-4 w-4 mr-1.5" aria-hidden />
                Eliminar
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <div>
          <Button
            type="button"
            variant="primary"
            disabled={loading || submitting}
            onClick={() => void handleStartEnroll()}
            className="min-h-[44px]"
          >
            <KeyRound className="h-4 w-4 mr-2" aria-hidden />
            {submitting ? "Preparando..." : "Configurar verificación en dos pasos"}
          </Button>
        </div>
      )}
    </Card>
  );
}
