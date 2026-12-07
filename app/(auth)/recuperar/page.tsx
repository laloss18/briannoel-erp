"use client";

import { Suspense, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ResponsiveContainer } from "@/components/ui/responsive-container";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBanner } from "@/components/ui/status-banner";
import { useSession } from "@/lib/session/session-provider";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

function RequestResetForm() {
  const { sendPasswordReset } = useSession();
  const emailRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sentToEmail, setSentToEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setEmailError("Ingresa tu correo electrónico.");
      setFormError(null);
      emailRef.current?.focus();
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setEmailError("Ingresa un correo electrónico válido.");
      setFormError(null);
      emailRef.current?.focus();
      return;
    }

    setEmailError(null);
    setFormError(null);
    setSubmitting(true);

    const { error } = await sendPasswordReset(trimmedEmail);
    setSubmitting(false);

    if (error) {
      setFormError(error);
      return;
    }

    setSentToEmail(trimmedEmail);
  }

  return (
    <Card className="bg-surface border border-border rounded-2xl p-6 shadow-card">
      <div className="mb-4 flex flex-col gap-1">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Recuperar contraseña
        </h2>
        <p className="text-sm text-muted">
          Ingresa tu correo y te enviaremos un enlace para crear una nueva contraseña.
        </p>
      </div>

      {sentToEmail ? (
        <div className="flex flex-col gap-4">
          <StatusBanner tone="success" icon={CheckCircle2} role="status">
            Revisa tu correo electrónico ({sentToEmail}). Te enviamos un enlace para restablecer tu
            contraseña.
          </StatusBanner>
          <div className="flex flex-col items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => setSentToEmail(null)}
            >
              Enviar a otro correo
            </Button>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-3 text-sm font-medium text-muted transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Volver a iniciar sesión
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {formError ? (
            <StatusBanner tone="danger" icon={AlertCircle} role="alert">
              {formError}
            </StatusBanner>
          ) : null}

          <Field label="Correo electrónico" htmlFor="reset-email" required>
            <Input
              ref={emailRef}
              id="reset-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
              required
              placeholder="usuario@briannoel.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (emailError) setEmailError(null);
                if (formError) setFormError(null);
              }}
              aria-invalid={emailError ? "true" : "false"}
              aria-describedby={emailError ? "reset-email-error" : undefined}
            />
            {emailError ? (
              <p id="reset-email-error" className="mt-0.5 text-xs font-medium text-danger">
                {emailError}
              </p>
            ) : null}
          </Field>

          <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
            {submitting ? "Enviando enlace…" : "Enviar enlace de recuperación"}
          </Button>

          <div className="flex justify-center">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-3 text-sm font-medium text-muted transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Volver a iniciar sesión
            </Link>
          </div>
        </form>
      )}
    </Card>
  );
}

function UpdatePasswordForm() {
  const { updatePassword } = useSession();
  const router = useRouter();
  const passwordRef = useRef<HTMLInputElement>(null);

  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (!newPassword) {
      setPasswordError("Ingresa tu nueva contraseña.");
      setFormError(null);
      passwordRef.current?.focus();
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordError("La contraseña debe tener al menos 8 caracteres.");
      setFormError(null);
      passwordRef.current?.focus();
      return;
    }

    setPasswordError(null);
    setFormError(null);
    setSubmitting(true);

    const { error } = await updatePassword(newPassword);
    if (error) {
      setFormError(error);
      setSubmitting(false);
      return;
    }

    router.replace("/");
  }

  return (
    <Card className="bg-surface border border-border rounded-2xl p-6 shadow-card">
      <div className="mb-4 flex flex-col gap-1">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Nueva contraseña
        </h2>
        <p className="text-sm text-muted">
          Elige una contraseña segura de al menos 8 caracteres.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {formError ? (
          <StatusBanner tone="danger" icon={AlertCircle} role="alert">
            {formError}
          </StatusBanner>
        ) : null}

        <Field label="Nueva contraseña" htmlFor="new-password" required>
          <div className="relative flex items-center">
            <Input
              ref={passwordRef}
              id="new-password"
              name="new-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              enterKeyHint="done"
              required
              placeholder="Mínimo 8 caracteres"
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                if (passwordError) setPasswordError(null);
                if (formError) setFormError(null);
              }}
              aria-invalid={passwordError ? "true" : "false"}
              aria-describedby={passwordError ? "new-password-error" : undefined}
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
            <p id="new-password-error" className="mt-0.5 text-xs font-medium text-danger">
              {passwordError}
            </p>
          ) : null}
        </Field>

        <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
          {submitting ? "Guardando…" : "Guardar contraseña"}
        </Button>

        <div className="flex justify-center">
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-3 text-sm font-medium text-muted transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Volver a iniciar sesión
          </Link>
        </div>
      </form>
    </Card>
  );
}

function RecoveryStepRouter() {
  const searchParams = useSearchParams();
  const step = searchParams.get("step");
  const mode = searchParams.get("mode");
  const isResetStep = step === "reset" || mode === "reset";

  return isResetStep ? <UpdatePasswordForm /> : <RequestResetForm />;
}

export default function RecoverPasswordPage() {
  return (
    <ResponsiveContainer
      size="narrow"
      className="flex min-h-dvh max-w-md flex-col justify-center gap-4 py-6"
    >
      <div className="flex items-center justify-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-base font-bold text-primary-foreground shadow-soft">
          BN
        </span>
        <div className="flex flex-col">
          <h1 className="text-xl font-bold tracking-tight text-foreground">Briannoel ERP</h1>
          <p className="text-xs font-medium text-muted">Restablecer acceso</p>
        </div>
      </div>

      <Suspense
        fallback={
          <Card className="bg-surface border border-border rounded-2xl p-6 shadow-card">
            <div className="flex flex-col gap-4" role="status" aria-label="Cargando formulario">
              <Skeleton className="h-6 w-48 rounded-[var(--radius-control)]" />
              <Skeleton className="h-12 w-full rounded-[var(--radius-control)]" />
              <Skeleton className="h-14 w-full rounded-[var(--radius-control)]" />
            </div>
          </Card>
        }
      >
        <RecoveryStepRouter />
      </Suspense>
    </ResponsiveContainer>
  );
}
