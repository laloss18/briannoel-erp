"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { AuthError, Session } from "@supabase/supabase-js";
import { dataCache } from "@/lib/data/cache";
import { clearAllOfflineData, countPending, getMeta, setMeta } from "@/lib/data/offline/db";
import { purgeClientSessionData } from "@/lib/session/session-cleanup";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseMode } from "@/lib/supabase/config";
import type { Profile, Role } from "@/types";
import {
  getServerSessionSnapshot,
  getSessionSnapshot,
  isServerSnapshot,
  parseProfileSnapshot,
  subscribeSession,
  writeSession,
} from "./session-store";

export interface SignUpWithPasswordInput {
  name: string;
  phone: string;
  email: string;
  password: string;
}

export interface SessionValue {
  user: Profile | null;
  ready: boolean;
  authMode: "supabase" | "mock";
  signIn: (profile: Profile) => void;
  signInWithPassword: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithPassword?: (input: SignUpWithPasswordInput) => Promise<{ error: string | null }>;
  resendSignupConfirmation?: (email: string) => Promise<{ error: string | null }>;
  sendPasswordReset: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
  signOut: (options?: { forceDiscardPending?: boolean }) => Promise<void> | void;
  updateUser: (profile: Profile) => void;
}

const SessionContext = createContext<SessionValue | null>(null);

const ACTIVE_USER_META_KEY = "activeUserId";
const DEMO_MODE_ERROR = "Modo demostración activo";

function isRetryableNetworkError(error: AuthError | null | undefined): boolean {
  if (!error) return false;
  if (error.name === "AuthRetryableFetchError") return true;
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const msg = error.message.toLowerCase();
  return msg.includes("failed to fetch") || msg.includes("network") || msg.includes("fetch");
}

function isInvalidSessionError(error: AuthError | null | undefined): boolean {
  if (!error || isRetryableNetworkError(error)) return false;
  if (error.status === 401 || error.status === 403) return true;
  const code = (error.code ?? "").toLowerCase();
  return (
    code === "user_banned" ||
    code === "session_not_found" ||
    code === "session_expired" ||
    code === "bad_jwt" ||
    code === "user_not_found"
  );
}

function mapSupabaseAuthError(error: AuthError): string {
  const code = (error.code ?? "").toLowerCase();
  const message = error.message.toLowerCase();

  if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
    return "Correo o contraseña incorrectos.";
  }
  if (code === "user_banned" || message.includes("banned")) {
    return "Tu cuenta no está habilitada para ingresar. Contacta al administrador.";
  }
  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    message.includes("already registered") ||
    message.includes("already exists")
  ) {
    return "Ya existe una cuenta registrada con ese correo.";
  }
  if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
    return "Tu correo electrónico aún no ha sido confirmado.";
  }
  if (code === "over_request_rate_limit" || error.status === 429) {
    return "Demasiados intentos. Espera un momento e intenta de nuevo.";
  }
  if (code === "weak_password" || message.includes("password should be at least")) {
    return "La contraseña debe tener al menos 8 caracteres.";
  }
  if (code === "same_password" || message.includes("different from the old password")) {
    return "La nueva contraseña debe ser diferente a la actual.";
  }
  if (isRetryableNetworkError(error)) {
    return "Sin conexión a internet. Verifica tu red e intenta nuevamente.";
  }
  return error.message || "Error de autenticación.";
}

function toProfile(row: Record<string, unknown>): Profile {
  const now = new Date().toISOString();
  const rawStatus = row.estado_registro;
  const estado_registro: Profile["estado_registro"] =
    rawStatus === "pendiente" || rawStatus === "rechazado" || rawStatus === "aprobado"
      ? rawStatus
      : "aprobado";
  return {
    id: String(row.id),
    role: row.role as Role,
    name: String(row.name ?? ""),
    phone: String(row.phone ?? ""),
    email: String(row.email ?? ""),
    activo: typeof row.activo === "boolean" ? row.activo : true,
    estado_registro,
    motivo_rechazo: typeof row.motivo_rechazo === "string" ? row.motivo_rechazo : null,
    revisado_por: typeof row.revisado_por === "string" ? row.revisado_por : null,
    revisado_en: typeof row.revisado_en === "string" ? row.revisado_en : null,
    compensation: (row.compensation ?? undefined) as Profile["compensation"],
    created_at: String(row.created_at ?? now),
    updated_at: String(row.updated_at ?? now),
  };
}

function getProfileBlockMessage(profile: Profile): string | null {
  const status = profile.estado_registro ?? "aprobado";
  if (status === "pendiente") {
    return "Tu solicitud de registro está pendiente de aprobación por un administrador.";
  }
  if (status === "rechazado") {
    return "Tu cuenta no está habilitada para ingresar. Contacta al administrador.";
  }
  if (profile.activo === false) {
    return "Tu usuario está desactivado. Contacta al administrador.";
  }
  return null;
}

/**
 * Ensures IndexedDB offline storage and in-memory dataCache belong to the active user.
 * Clears previous user's local data before any new cache hydration runs.
 */
async function ensureActiveUserOfflineScope(authUserId: string): Promise<void> {
  if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
    return;
  }
  try {
    const activeUserId = await getMeta<string>(ACTIVE_USER_META_KEY);
    if (activeUserId !== authUserId) {
      await clearAllOfflineData();
      dataCache.clear();
      await setMeta(ACTIVE_USER_META_KEY, authUserId);
    }
  } catch {
    // Ignore IndexedDB failures in restricted browsing contexts
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const supabaseEnabled = isSupabaseMode();
  const authMode: "supabase" | "mock" = supabaseEnabled ? "supabase" : "mock";

  const snapshot = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSessionSnapshot,
  );
  const clientHydrated = !isServerSnapshot(snapshot);
  const user = useMemo(() => parseProfileSnapshot(snapshot), [snapshot]);
  const [authChecked, setAuthChecked] = useState(!supabaseEnabled);

  // For offline cold-start in Supabase mode, a cached profile allows immediate render;
  // when no cached profile exists, wait until initial session check finishes.
  const ready = supabaseEnabled ? clientHydrated && (user !== null || authChecked) : clientHydrated;

  useEffect(() => {
    if (!supabaseEnabled) return;

    let active = true;
    const supabase = createSupabaseBrowserClient();

    async function hydrateFromSupabaseSession(session: Session | null): Promise<void> {
      if (!active) return;

      if (!session?.user) {
        if (parseProfileSnapshot(getSessionSnapshot()) !== null) {
          writeSession(null);
          dataCache.clear();
        }
        if (active) setAuthChecked(true);
        return;
      }

      const authUserId = session.user.id;

      // Validate profile BEFORE touching IndexedDB so a pending/rejected/inactive user
      // on a shared device never wipes another operator's unsynced offline records.
      const { data: profileRow, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", authUserId)
        .single();

      if (!active) return;

      if (profileRow) {
        const profile = toProfile(profileRow as Record<string, unknown>);
        if (getProfileBlockMessage(profile)) {
          await supabase.auth.signOut();
          const cached = parseProfileSnapshot(getSessionSnapshot());
          if (cached?.id === authUserId) {
            writeSession(null);
            dataCache.clear();
          }
          if (active) setAuthChecked(true);
          return;
        }
        await ensureActiveUserOfflineScope(authUserId);
        if (!active) return;
        writeSession(profile);
      } else if (profileError) {
        const cached = parseProfileSnapshot(getSessionSnapshot());
        if (!cached || cached.id !== authUserId) {
          writeSession(null);
        }
      }

      if (typeof navigator === "undefined" || navigator.onLine) {
        const { error: userError } = await supabase.auth.getUser();
        if (!active) return;
        if (isInvalidSessionError(userError)) {
          await supabase.auth.signOut();
          await purgeClientSessionData({ clearIndexedDb: true });
        }
      }

      if (active) setAuthChecked(true);
    }

    void (async () => {
      try {
        const cached = parseProfileSnapshot(getSessionSnapshot());
        if (cached?.id) {
          await ensureActiveUserOfflineScope(cached.id);
        }

        const { data, error } = await supabase.auth.getSession();
        if (!active) return;

        if (error && isRetryableNetworkError(error)) {
          // Offline cold-start: preserve cached profile when token refresh cannot reach Supabase
          setAuthChecked(true);
          return;
        }

        await hydrateFromSupabaseSession(data.session);
      } catch {
        if (active) setAuthChecked(true);
      }
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        void purgeClientSessionData({ clearIndexedDb: true });
        if (active) setAuthChecked(true);
        return;
      }
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        // Defer query outside Supabase's internal auth lock to prevent deadlocks
        setTimeout(() => {
          void hydrateFromSupabaseSession(session);
        }, 0);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabaseEnabled]);

  const signIn = useCallback((profile: Profile) => {
    writeSession(profile);
  }, []);

  const updateUser = useCallback((profile: Profile) => {
    writeSession(profile);
  }, []);

  const signInWithPassword = useCallback(
    async (email: string, password: string): Promise<{ error: string | null }> => {
      if (!supabaseEnabled) {
        return { error: DEMO_MODE_ERROR };
      }

      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error || !data.user) {
        return {
          error: error ? mapSupabaseAuthError(error) : "No se pudo iniciar sesión.",
        };
      }

      // Validate profile BEFORE touching IndexedDB to protect shared-device offline queues
      const { data: profileRow, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", data.user.id)
        .single();

      if (profileError || !profileRow) {
        await supabase.auth.signOut();
        return { error: "No se encontró el perfil del usuario en el sistema." };
      }

      const profile = toProfile(profileRow as Record<string, unknown>);
      const blockMessage = getProfileBlockMessage(profile);
      if (blockMessage) {
        await supabase.auth.signOut();
        return { error: blockMessage };
      }

      await ensureActiveUserOfflineScope(data.user.id);
      writeSession(profile);
      setAuthChecked(true);
      return { error: null };
    },
    [supabaseEnabled],
  );

  const signUpWithPassword = useCallback(
    async (input: SignUpWithPasswordInput): Promise<{ error: string | null }> => {
      if (!supabaseEnabled) {
        return { error: DEMO_MODE_ERROR };
      }

      const supabase = createSupabaseBrowserClient();
      const emailRedirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}/auth/callback?next=${encodeURIComponent("/registro?estado=pendiente")}`
          : undefined;

      const { data, error } = await supabase.auth.signUp({
        email: input.email.trim().toLowerCase(),
        password: input.password,
        options: {
          emailRedirectTo,
          data: {
            name: input.name.trim(),
            phone: input.phone.trim(),
          },
        },
      });

      if (error) {
        return { error: mapSupabaseAuthError(error) };
      }

      // If Supabase returned a session immediately (e.g., email confirmation disabled),
      // sign out right away since the new profile starts in 'pendiente' state.
      if (data.session) {
        await supabase.auth.signOut();
      }

      // Treat identities: [] (duplicate email anti-enumeration) as generic success
      return { error: null };
    },
    [supabaseEnabled],
  );

  const resendSignupConfirmation = useCallback(
    async (email: string): Promise<{ error: string | null }> => {
      if (!supabaseEnabled) {
        return { error: DEMO_MODE_ERROR };
      }

      const supabase = createSupabaseBrowserClient();
      const emailRedirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}/auth/callback?next=${encodeURIComponent("/registro?estado=pendiente")}`
          : undefined;

      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo },
      });

      if (error) {
        return { error: mapSupabaseAuthError(error) };
      }

      // Immediately revoke all other active sessions on password change
      try {
        await supabase.auth.signOut({ scope: "others" });
      } catch {
        // Best-effort revocation of sibling sessions
      }

      return { error: null };
    },
    [supabaseEnabled],
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<{ error: string | null }> => {
      if (!supabaseEnabled) {
        return { error: DEMO_MODE_ERROR };
      }

      const supabase = createSupabaseBrowserClient();
      const redirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}/auth/callback?next=/recuperar?step=reset`
          : undefined;

      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo,
      });

      if (error) {
        return { error: mapSupabaseAuthError(error) };
      }

      // Immediately revoke all other active sessions on password change
      try {
        await supabase.auth.signOut({ scope: "others" });
      } catch {
        // Best-effort revocation of sibling sessions
      }

      return { error: null };
    },
    [supabaseEnabled],
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<{ error: string | null }> => {
      if (!supabaseEnabled) {
        return { error: DEMO_MODE_ERROR };
      }

      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });

      if (error) {
        return { error: mapSupabaseAuthError(error) };
      }

      // Immediately revoke all other active sessions on password change
      try {
        await supabase.auth.signOut({ scope: "others" });
      } catch {
        // Best-effort revocation of sibling sessions
      }

      return { error: null };
    },
    [supabaseEnabled],
  );

  const signOut = useCallback(
    async (options?: { forceDiscardPending?: boolean }): Promise<void> => {
      if (!supabaseEnabled) {
        await purgeClientSessionData({ clearIndexedDb: false });
        return;
      }

      let pending = 0;
      try {
        pending = await countPending();
      } catch {
        pending = 0;
      }

      if (pending > 0 && !options?.forceDiscardPending && typeof window !== "undefined") {
        const proceed = window.confirm(
          `Tienes ${pending} operación${pending === 1 ? "" : "es"} pendiente${pending === 1 ? "" : "s"} por sincronizar. ` +
            "Si cierras sesión ahora, esos cambios no sincronizados se borrarán de este dispositivo para proteger los datos.\n\n" +
            "¿Deseas forzar el cierre de sesión y descartarlos?",
        );
        if (!proceed) {
          return;
        }
      }

      try {
        const supabase = createSupabaseBrowserClient();
        await supabase.auth.signOut();
      } catch {
        // Allow local sign-out even when offline
      }

      if (typeof window !== "undefined" && navigator.onLine) {
        try {
          await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "same-origin",
          });
        } catch {
          // Best-effort server Clear-Site-Data header
        }
      }

      await purgeClientSessionData({ clearIndexedDb: true });
    },
    [supabaseEnabled],
  );

  const value = useMemo<SessionValue>(
    () => ({
      user,
      ready,
      authMode,
      signIn,
      signInWithPassword,
      signUpWithPassword,
      resendSignupConfirmation,
      sendPasswordReset,
      updatePassword,
      signOut,
      updateUser,
    }),
    [
      user,
      ready,
      authMode,
      signIn,
      signInWithPassword,
      signUpWithPassword,
      resendSignupConfirmation,
      sendPasswordReset,
      updatePassword,
      signOut,
      updateUser,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}
