"use client";

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Info } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ResponsiveContainer } from "@/components/ui/responsive-container";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBanner } from "@/components/ui/status-banner";
import { getDataProvider } from "@/lib/data";
import { ROLE_LABELS } from "@/lib/utils/labels";
import { useSession } from "@/lib/session/session-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Profile } from "@/types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function SupabaseLoginForm() {
  const { signInWithPassword } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");
  const callbackError =
    errorParam === "auth_callback"
      ? "El enlace expiró o no es válido. Solicita uno nuevo."
      : errorParam === "account_disabled"
        ? "Tu cuenta no está habilitada para ingresar. Contacta al administrador."
        : null;

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    let nextEmailError: string | null = null;
    let nextPasswordError: string | null = null;

    if (!trimmedEmail) {
      nextEmailError = "Ingresa tu correo electrónico.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextEmailError = "Ingresa un correo electrónico válido.";
    }

    if (!password) {
      nextPasswordError = "Ingresa tu contraseña.";
    }

    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setFormError(null);

    if (nextEmailError) {
      emailRef.current?.focus();
      return;
    }
    if (nextPasswordError) {
      passwordRef.current?.focus();
      return;
    }

    setSubmitting(true);
    const { error } = await signInWithPassword(trimmedEmail, password);
    if (error) {
      setFormError(error);
      setSubmitting(false);
      return;
    }

    // Check if the account requires TOTP MFA verification (AAL2)
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const verifiedTotp = factors?.totp?.find((f) => f.status === "verified");
        if (verifiedTotp) {
          setMfaFactorId(verifiedTotp.id);
          setSubmitting(false);
          return;
        }
      }
    } catch {
      // Proceed normally if MFA API is unavailable offline
    }

    router.replace("/");
  }

  async function handleMfaSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mfaFactorId || submitting) return;

    const cleanCode = mfaCode.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleanCode)) {
      setFormError("Ingresa el código de 6 dígitos de tu aplicación autenticadora.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: challenge, error: challengeError } =
        await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
      if (challengeError || !challenge) {
        setFormError("No se pudo iniciar la verificación MFA. Intenta nuevamente.");
        setSubmitting(false);
        return;
      }
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: challenge.id,
        code: cleanCode,
      });
      if (verifyError) {
        setFormError("Código incorrecto o expirado. Intenta nuevamente.");
        setSubmitting(false);
        return;
      }
      router.replace("/");
    } catch {
      setFormError("Error de conexión al verificar el código MFA.");
      setSubmitting(false);
    }
  }

  const activeBanner = formError ?? callbackError;

  if (mfaFactorId) {
    return (
      <Card className="bg-surface border border-border rounded-2xl p-6 shadow-card">
        <form onSubmit={handleMfaSubmit} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-bold text-foreground">Verificación en dos pasos</h2>
            <p className="text-xs text-muted">
              Ingresa el código de 6 dígitos generado por tu aplicación autenticadora.
            </p>
          </div>
          {activeBanner ? (
            <StatusBanner tone="danger" icon={AlertCircle} role="alert">
              {activeBanner}
            </StatusBanner>
          ) : null}
          <Field label="Código de verificación" htmlFor="mfa-login-code" required>
            <Input
              id="mfa-login-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123456"
              value={mfaCode}
              onChange={(e) => {
                setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                if (formError) setFormError(null);
              }}
            />
          </Field>
          <Button type="submit" disabled={submitting} className="w-full min-h-[44px]">
            {submitting ? "Verificando..." : "Verificar e ingresar"}
          </Button>
        </form>
      </Card>
    );
  }

  return (
    <Card className="bg-surface border border-border rounded-2xl p-6 shadow-card">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {activeBanner ? (
          <StatusBanner tone="danger" icon={AlertCircle} role="alert">
            {activeBanner}
          </StatusBanner>
        ) : null}

        <Field label="Correo electrónico" htmlFor="email" required>
          <Input
            ref={emailRef}
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            required
            placeholder="usuario@briannoel.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (emailError) setEmailError(null);
              if (formError) setFormError(null);
            }}
            aria-invalid={emailError ? "true" : "false"}
            aria-describedby={emailError ? "email-error" : undefined}
          />
          {emailError ? (
            <p id="email-error" className="mt-0.5 text-xs font-medium text-danger">
              {emailError}
            </p>
          ) : null}
        </Field>

        <Field label="Contraseña" htmlFor="password" required>
          <div className="relative flex items-center">
            <Input
              ref={passwordRef}
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              enterKeyHint="done"
              required
              placeholder="••••••••"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (passwordError) setPasswordError(null);
                if (formError) setFormError(null);
              }}
              aria-invalid={passwordError ? "true" : "false"}
              aria-describedby={passwordError ? "password-error" : undefined}
              className="pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              aria-pressed={showPassword}
              className="absolute right-0.5 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden />
              ) : (
                <Eye className="h-4 w-4" aria-hidden />
              )}
            </button>
          </div>
          {passwordError ? (
            <p id="password-error" className="mt-0.5 text-xs font-medium text-danger">
              {passwordError}
            </p>
          ) : null}
        </Field>

        <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting} className="mt-1">
          {submitting ? "Verificando…" : "Iniciar sesión"}
        </Button>

        <div className="flex flex-col items-center gap-0.5">
          <Link
            href="/recuperar"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] px-3 text-sm font-medium text-muted transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
          >
            ¿Olvidaste tu contraseña?
          </Link>
          <Link
            href="/registro"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] px-3 text-sm font-semibold text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
          >
            ¿No tienes cuenta? Solicitar acceso
          </Link>
        </div>
      </form>
    </Card>
  );
}

export default function LoginPage() {
  const { authMode, user, ready, signIn } = useSession();
  const router = useRouter();
  const [profiles, setProfiles] = useState<Profile[] | null>(null);

  useEffect(() => {
    if (ready && user) {
      router.replace("/");
    }
  }, [ready, user, router]);

  useEffect(() => {
    if (authMode !== "mock") return;
    let active = true;
    getDataProvider()
      .listProfiles()
      .then((list) => {
        if (active) {
          setProfiles(
            list.filter(
              (profile) =>
                profile.activo !== false &&
                (profile.estado_registro ?? "aprobado") === "aprobado",
            ),
          );
        }
      });
    return () => {
      active = false;
    };
  }, [authMode]);

  function handleSelectProfile(profile: Profile) {
    signIn(profile);
    router.replace("/");
  }

  if (authMode === "supabase") {
    return (
      <ResponsiveContainer
        size="narrow"
        className="flex min-h-dvh max-w-md flex-col justify-center gap-4 py-6"
      >
        <div className="flex items-center justify-center gap-3">
          <BrandIcon size="lg" />
          <div className="flex flex-col">
            <h1 className="text-xl font-bold tracking-tight text-foreground">Briannoel ERP</h1>
            <p className="text-xs font-medium text-muted">Venta de campo en ruta</p>
          </div>
        </div>

        <Suspense
          fallback={
            <Card className="bg-surface border border-border rounded-2xl p-6 shadow-card">
              <div className="flex flex-col gap-4" role="status" aria-label="Cargando acceso">
                <Skeleton className="h-12 w-full rounded-[var(--radius-control)]" />
                <Skeleton className="h-12 w-full rounded-[var(--radius-control)]" />
                <Skeleton className="h-14 w-full rounded-[var(--radius-control)]" />
              </div>
            </Card>
          }
        >
          <SupabaseLoginForm />
        </Suspense>

        <p className="text-center text-xs text-muted">
          Sistema de uso interno corporativo — toda actividad queda registrada para auditoría.
          Soporte TI: soporte@briannoel.com
        </p>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer size="narrow" className="flex min-h-dvh max-w-md flex-col justify-center gap-6 py-10">
      <div className="flex flex-col items-center gap-2 text-center">
        <BrandIcon size="xl" />
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Briannoel ERP</h1>
        <p className="text-sm text-muted">Venta de campo en ruta — crédito y contado</p>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-info-border bg-info-soft p-4 text-xs font-medium text-info">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p>
          Modo demostración: elige un usuario para entrar. La autenticación real (Supabase) se
          conectará más adelante.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-xs font-bold uppercase tracking-wider text-muted">Usuarios de prueba</p>
        {profiles ? (
          <ul className="flex flex-col gap-2">
            {profiles.map((profile) => (
              <li key={profile.id}>
                <Card className="overflow-hidden p-0 border border-border bg-surface shadow-none transition-colors hover:border-primary/40 hover:bg-surface-hover">
                  <button
                    type="button"
                    onClick={() => handleSelectProfile(profile)}
                    className="flex w-full min-h-16 items-center gap-3.5 p-3.5 text-left transition-colors hover:bg-surface-hover active:scale-[0.99] cursor-pointer"
                  >
                    <Avatar nombre={profile.name} size="md" />
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="text-base font-semibold text-foreground leading-snug">{profile.name}</span>
                      <span className="text-xs font-semibold text-muted">{ROLE_LABELS[profile.role]}</span>
                    </div>
                  </button>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col gap-2" role="status" aria-label="Cargando usuarios de prueba">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-2xl" />
            ))}
          </div>
        )}
      </div>
      <div className="flex justify-center">
        <Link
          href="/registro"
          className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] px-4 text-sm font-semibold text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
        >
          ¿No tienes cuenta? Solicitar acceso
        </Link>
      </div>
      <p className="text-center text-xs text-muted">
        Sistema de uso interno corporativo — toda actividad queda registrada para auditoría.
        Soporte TI: soporte@briannoel.com
      </p>
    </ResponsiveContainer>
  );
}
