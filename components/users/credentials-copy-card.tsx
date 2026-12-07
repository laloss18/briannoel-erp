"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Copy, KeyRound, Mail, ShieldAlert, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { StatusBanner } from "@/components/ui/status-banner";
import { cn } from "@/lib/utils/cn";

export interface CredentialsCopyCardProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  userName?: string;
  email: string;
  temporaryPassword: string;
}

type CopyStatus = "idle" | "copied" | "failed";

/**
 * Displays newly created or reset access credentials inside a modal with an
 * accessible clipboard copy button and live status region.
 */
export function CredentialsCopyCard({
  open,
  onClose,
  title = "Credenciales de acceso",
  userName,
  email,
  temporaryPassword,
}: CredentialsCopyCardProps) {
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");
  const [statusText, setStatusText] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastMessageRef = useRef("");

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  function clearPendingFeedback() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setCopyStatus("idle");
    setStatusText("");
  }

  function handleClose() {
    clearPendingFeedback();
    onClose();
  }

  async function handleCopy() {
    const payload = `Correo: ${email}\nContraseña temporal: ${temporaryPassword}`;
    let ok = false;

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    const baseMessage = ok ? "Copiado" : "No se pudo copiar";
    // Append a non-breaking space when repeating the same outcome so VoiceOver re-announces it
    const nextMessage =
      baseMessage === lastMessageRef.current ? `${baseMessage}\u00A0` : baseMessage;
    lastMessageRef.current = nextMessage;

    setCopyStatus(ok ? "copied" : "failed");
    setStatusText("");
    requestAnimationFrame(() => {
      setStatusText(nextMessage);
    });

    timerRef.current = setTimeout(() => {
      setCopyStatus("idle");
      setStatusText("");
      timerRef.current = null;
    }, 2000);
  }

  return (
    <Modal open={open} title={title} onClose={handleClose}>
      <div className="flex flex-col gap-4">
        <StatusBanner tone="warning" icon={ShieldAlert}>
          Comparte estas credenciales de forma segura. La contraseña temporal no volverá a mostrarse.
        </StatusBanner>

        <Card className="p-4 bg-surface-muted/40 space-y-3 shadow-none">
          {userName ? (
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-border/60">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <UserRound className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted">Usuario</p>
                <p className="text-sm font-bold text-foreground truncate">{userName}</p>
              </div>
            </div>
          ) : null}

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>Correo electrónico</span>
            </div>
            <p className="rounded-xl border border-border/70 bg-surface px-3 py-2.5 font-mono text-sm font-semibold text-foreground break-all select-all">
              {email}
            </p>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
              <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>Contraseña temporal</span>
            </div>
            <p className="rounded-xl border border-border/70 bg-surface px-3 py-2.5 font-mono text-base font-bold tracking-wide text-foreground break-all select-all">
              {temporaryPassword}
            </p>
          </div>
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label="Copiar credenciales de acceso"
            data-copied={copyStatus === "copied" ? "" : undefined}
            data-failed={copyStatus === "failed" ? "" : undefined}
            className={cn(
              "inline-flex min-h-[44px] min-w-[44px] flex-1 items-center justify-center gap-2 rounded-[var(--radius-control)] px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              "active:scale-[0.98] motion-reduce:transform-none",
              copyStatus === "copied"
                ? "bg-success-soft text-success border border-success/30"
                : copyStatus === "failed"
                  ? "bg-danger-soft text-danger border border-danger/30"
                  : "bg-primary text-primary-foreground shadow-soft hover:bg-primary-hover active:bg-primary-active",
            )}
          >
            {copyStatus === "copied" ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden />
            ) : copyStatus === "failed" ? (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden />
            )}
            <span>Copiar credenciales</span>
          </button>

          <span
            role="status"
            aria-live="polite"
            className={cn(
              "inline-flex min-h-[44px] items-center rounded-full px-3 text-xs font-bold transition-opacity duration-150 motion-reduce:transition-none",
              statusText ? "opacity-100" : "opacity-0 pointer-events-none",
              copyStatus === "failed"
                ? "bg-danger-soft text-danger"
                : "bg-success-soft text-success",
            )}
          >
            {statusText}
          </span>
        </div>

        <Button
          type="button"
          variant="secondary"
          fullWidth
          onClick={handleClose}
          className="min-h-[44px]"
        >
          Listo
        </Button>
      </div>
    </Modal>
  );
}
