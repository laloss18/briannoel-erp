"use client";

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Mail,
  WifiOff,
} from "lucide-react";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ResponsiveContainer } from "@/components/ui/responsive-container";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBanner } from "@/components/ui/status-banner";
import { useConnectivity } from "@/lib/connectivity/connectivity-provider";
import { getDataProvider } from "@/lib/data";
import { validateVenezuelanMobilePhone } from "@/lib/domain/customer-validation";
import { useSession } from "@/lib/session/session-provider";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const RESEND_COOLDOWN_SECONDS = 60;

interface FieldErrors {
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
}

function PendingConfirmedCard() {
  return (
    <Card className="bg-surface border border-border rounded-2xl p-6 shadow-card">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-info-soft text-info">
            <Clock className="h-5 w-5" aria-hidden />
          </span>
          <div className="flex flex-col">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Solicitud pendiente de aprobación
            </h2>
            <p className="text-xs font-medium text-muted">Correo verificado correctamente</p>
          </div>
        </div>

        <StatusBanner tone="info" icon={CheckCircle2} role="status">
          Tu correo fue confirmado. Un administrador debe aprobar tu cuenta y asignarte un rol antes
          de que puedas iniciar sesión.
        </StatusBanner>

        <Link
          href="/login"
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border border-border bg-surface px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Volver a iniciar sesión
        </Link>
      </div>
    </Card>
  );
}

function RegistrationFormContent() {
  const { authMode, user, ready, signUpWithPassword, resendSignupConfirmation } = useSession();
  const { online } = useConnectivity();
  const router = useRouter();
  const searchParams = useSearchParams();

  const isMockMode = authMode === "mock";
  const isOfflineBlocked = !isMockMode && !online;
  const isPendingCallback = searchParams.get("estado") === "pendiente";

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const [resending, setResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (ready && user) {
      router.replace("/");
    }
  }, [ready, user, router]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  if (isPendingCallback) {
    return <PendingConfirmedCard />;
  }

  function clearFieldError(field: keyof FieldErrors) {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (formError) setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || isOfflineBlocked) return;

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const nextErrors: FieldErrors = {};

    if (!trimmedName || trimmedName.length < 2) {
      nextErrors.name = "Ingresa tu nombre completo (mínimo 2 caracteres).";
    } else if (trimmedName.length > 150) {
      nextErrors.name = "El nombre no puede exceder 150 caracteres.";
    }

    if (!trimmedEmail) {
      nextErrors.email = "Ingresa tu correo electrónico.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail) || trimmedEmail.length > 255) {
      nextErrors.email = "Ingresa un correo electrónico válido.";
    }

    const phoneCheck = validateVenezuelanMobilePhone(phone);
    if (!phoneCheck.valid) {
      nextErrors.phone = phoneCheck.error;
    }

    if (!password) {
      nextErrors.password = "Crea una contraseña.";
    } else if (password.length < MIN_PASSWORD_LENGTH) {
      nextErrors.password = `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
    } else if (password.length > 128) {
      nextErrors.password = "La contraseña no puede exceder 128 caracteres.";
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = "Confirma tu contraseña.";
    } else if (confirmPassword !== password) {
      nextErrors.confirmPassword = "Las contraseñas no coinciden.";
    }

    setErrors(nextErrors);
    setFormError(null);

    if (nextErrors.name) {
      nameRef.current?.focus();
      return;
    }
    if (nextErrors.email) {
      emailRef.current?.focus();
      return;
    }
    if (nextErrors.phone) {
      phoneRef.current?.focus();
      return;
    }
    if (nextErrors.password) {
      passwordRef.current?.focus();
      return;
    }
    if (nextErrors.confirmPassword) {
      confirmPasswordRef.current?.focus();
      return;
    }

    setSubmitting(true);

    if (isMockMode) {
      try {
        const provider = getDataProvider();
        if (!provider.registerPendingProfile) {
          setFormError("El registro local no está disponible en este entorno.");
          setSubmitting(false);
          return;
        }
        await provider.registerPendingProfile({
          name: trimmedName,
          email: trimmedEmail,
          phone: phoneCheck.normalized,
        });
        setSubmittedEmail(trimmedEmail);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : "No se pudo enviar tu solicitud.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!signUpWithPassword) {
      setFormError("El registro no está disponible en este entorno.");
      setSubmitting(false);
      return;
    }

    const { error } = await signUpWithPassword({
      name: trimmedName,
      email: trimmedEmail,
      phone: phoneCheck.normalized,
      password,
    });
    setSubmitting(false);

    if (error) {
      setFormError(error);
      return;
    }

    setSubmittedEmail(trimmedEmail);
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
  }

  async function handleResendConfirmation() {
    if (!submittedEmail || isMockMode || resending || resendCooldown > 0 || !resendSignupConfirmation) return;
    setResending(true);
    setResendFeedback(null);
    const { error } = await resendSignupConfirmation(submittedEmail);
    setResending(false);
    if (error) {
      setResendFeedback(error);
      return;
    }
    setResendFeedback("Correo de confirmación reenviado. Revisa tu bandeja de entrada o spam.");
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
  }

  if (submittedEmail) {
    return (
      <Card className="bg-surface border border-border rounded-2xl p-6 shadow-card">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success-soft text-success">
              <Mail className="h-5 w-5" aria-hidden />
            </span>
            <div className="flex flex-col">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Solicitud enviada
              </h2>
              <p className="text-xs font-medium text-muted">{submittedEmail}</p>
            </div>
          </div>

          <StatusBanner tone="success" icon={CheckCircle2} role="status">
            {isMockMode ? (
              <>
                Tu solicitud quedó registrada en estado <strong>pendiente</strong> (modo
                demostración). Inicia sesión como administrador u owner para aprobarla en{" "}
                <strong>/usuarios</strong>.
              </>
            ) : (
              <>
                1) Abre el enlace de confirmación que enviamos a <strong>{submittedEmail}</strong>.{" "}
                2) Espera a que un administrador apruebe tu acceso y asigne tu rol.
              </>
            )}
          </StatusBanner>

          {resendFeedback ? (
            <p className="text-xs font-medium text-muted" role="status">
              {resendFeedback}
            </p>
          ) : null}

          <div className="flex flex-col gap-2">
            {!isMockMode ? (
              <Button
                type="button"
                variant="secondary"
                size="md"
                fullWidth
                loading={resending}
                disabled={resendCooldown > 0}
                onClick={handleResendConfirmation}
              >
                {resendCooldown > 0
                  ? `Reenviar correo (${resendCooldown}s)`
                  : "Reenviar correo de confirmación"}
              </Button>
            ) : null}

            <Link
              href="/login"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-3 text-sm font-medium text-muted transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Volver a iniciar sesión
            </Link>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="bg-surface border border-border rounded-2xl p-6 shadow-card">
      <div className="mb-4 flex flex-col gap-1">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">Solicitar acceso</h2>
        <p className="text-sm text-muted">
          Crea tus credenciales. Un administrador revisará tu solicitud y asignará tu rol.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {isOfflineBlocked ? (
          <StatusBanner tone="warning" icon={WifiOff} role="status">
            Necesitas conexión a internet para enviar una solicitud de registro.
          </StatusBanner>
        ) : null}

        {formError ? (
          <StatusBanner tone="danger" icon={AlertCircle} role="alert">
            {formError}
          </StatusBanner>
        ) : null}

        <Field label="Nombre completo" htmlFor="reg-name" required error={errors.name}>
          <Input
            ref={nameRef}
            id="reg-name"
            name="name"
            type="text"
            autoComplete="name"
            enterKeyHint="next"
            required
            placeholder="Ej. María González"
            value={name}
            error={errors.name}
            onChange={(event) => {
              setName(event.target.value);
              clearFieldError("name");
            }}
          />
        </Field>

        <Field label="Correo electrónico" htmlFor="reg-email" required error={errors.email}>
          <Input
            ref={emailRef}
            id="reg-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            required
            placeholder="nombre@empresa.com"
            value={email}
            error={errors.email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearFieldError("email");
            }}
          />
        </Field>

        <Field
          label="Teléfono móvil"
          htmlFor="reg-phone"
          required
          error={errors.phone}
        >
          <Input
            ref={phoneRef}
            id="reg-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            enterKeyHint="next"
            required
            placeholder="0422-1234567"
            value={phone}
            error={errors.phone}
            onChange={(event) => {
              setPhone(event.target.value);
              clearFieldError("phone");
            }}
          />
        </Field>

        <Field label="Contraseña" htmlFor="reg-password" required error={errors.password}>
          <div className="relative flex items-center">
            <Input
              ref={passwordRef}
              id="reg-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              enterKeyHint="next"
              required
              placeholder="Mínimo 8 caracteres"
              value={password}
              error={errors.password}
              onChange={(event) => {
                setPassword(event.target.value);
                clearFieldError("password");
              }}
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
        </Field>

        <Field
          label="Confirmar contraseña"
          htmlFor="reg-confirm-password"
          required
          error={errors.confirmPassword}
        >
          <div className="relative flex items-center">
            <Input
              ref={confirmPasswordRef}
              id="reg-confirm-password"
              name="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              enterKeyHint="done"
              required
              placeholder="Repite tu contraseña"
              value={confirmPassword}
              error={errors.confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                clearFieldError("confirmPassword");
              }}
              className="pr-12"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={
                showConfirmPassword
                  ? "Ocultar confirmación de contraseña"
                  : "Mostrar confirmación de contraseña"
              }
              aria-pressed={showConfirmPassword}
              className="absolute right-0.5 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden />
              ) : (
                <Eye className="h-4 w-4" aria-hidden />
              )}
            </button>
          </div>
        </Field>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={submitting}
          disabled={isOfflineBlocked}
          className="mt-1"
        >
          {submitting ? "Enviando solicitud…" : "Enviar solicitud de acceso"}
        </Button>

        <div className="flex justify-center">
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-3 text-sm font-medium text-muted transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            ¿Ya tienes cuenta? Iniciar sesión
          </Link>
        </div>
      </form>
    </Card>
  );
}

export default function RegisterPage() {
  return (
    <ResponsiveContainer
      size="narrow"
      className="flex min-h-dvh max-w-md flex-col justify-center gap-4 py-6"
    >
      <div className="flex items-center justify-center gap-3">
        <BrandIcon size="lg" />
        <div className="flex flex-col">
          <h1 className="text-xl font-bold tracking-tight text-foreground">Briannoel ERP</h1>
          <p className="text-xs font-medium text-muted">Registro de colaboradores</p>
        </div>
      </div>

      <Suspense
        fallback={
          <Card className="bg-surface border border-border rounded-2xl p-6 shadow-card">
            <div className="flex flex-col gap-4" role="status" aria-label="Cargando formulario">
              <Skeleton className="h-6 w-40 rounded-[var(--radius-control)]" />
              <Skeleton className="h-12 w-full rounded-[var(--radius-control)]" />
              <Skeleton className="h-12 w-full rounded-[var(--radius-control)]" />
              <Skeleton className="h-12 w-full rounded-[var(--radius-control)]" />
              <Skeleton className="h-14 w-full rounded-[var(--radius-control)]" />
            </div>
          </Card>
        }
      >
        <RegistrationFormContent />
      </Suspense>
    </ResponsiveContainer>
  );
}
