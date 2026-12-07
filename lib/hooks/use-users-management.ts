"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { showToast } from "@/components/ui/toast";
import { getDataProvider } from "@/lib/data";
import { useSession } from "@/lib/session/session-provider";
import { ROLE_LABELS } from "@/lib/utils/labels";
import type { Profile, Role } from "@/types";

export type UserStatusFilter = "todos" | "activos" | "inactivos";
export type UserRoleFilter = "all" | Role;

export interface CredentialsModalState {
  title: string;
  userName: string;
  email: string;
  temporaryPassword: string;
}

function sortUsers(list: Profile[]): Profile[] {
  return [...list].sort((a, b) => {
    const activeA = a.activo !== false ? 0 : 1;
    const activeB = b.activo !== false ? 0 : 1;
    if (activeA !== activeB) return activeA - activeB;
    return a.name.localeCompare(b.name, "es");
  });
}

/**
 * Encapsulates user directory loading, filtering, credential generation,
 * password resets, and account activation/deactivation state.
 */
export function useUsersManagement() {
  const { user: currentUser, authMode } = useSession();
  const isMockMode = authMode === "mock";

  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>("todos");
  const [roleFilter, setRoleFilter] = useState<UserRoleFilter>("all");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<Profile | null>(null);

  const [credentialsModal, setCredentialsModal] = useState<CredentialsModalState | null>(null);
  const [resettingUserId, setResettingUserId] = useState<string | null>(null);

  const [statusTarget, setStatusTarget] = useState<Profile | null>(null);
  const [statusReason, setStatusReason] = useState("");
  const [togglingStatus, setTogglingStatus] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoadError(null);
    if (isMockMode) {
      const profiles = await getDataProvider().listProfiles();
      setUsers(sortUsers(profiles));
      return;
    }

    const response = await fetch("/api/admin/users", { cache: "no-store" });
    const data = (await response.json().catch(() => ({}))) as {
      users?: Profile[];
      error?: string;
    };

    if (!response.ok || !Array.isArray(data.users)) {
      throw new Error(data.error ?? "No se pudo cargar la lista de usuarios.");
    }

    setUsers(sortUsers(data.users));
  }, [isMockMode]);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        if (isMockMode) {
          const profiles = await getDataProvider().listProfiles();
          if (active) {
            setUsers(sortUsers(profiles));
            setLoadError(null);
          }
        } else {
          const response = await fetch("/api/admin/users", { cache: "no-store" });
          const data = (await response.json().catch(() => ({}))) as {
            users?: Profile[];
            error?: string;
          };
          if (!response.ok || !Array.isArray(data.users)) {
            throw new Error(data.error ?? "No se pudo cargar la lista de usuarios.");
          }
          if (active) {
            setUsers(sortUsers(data.users));
            setLoadError(null);
          }
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : "No se pudo cargar la lista de usuarios.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [isMockMode]);

  async function handleRetryLoad() {
    setLoading(true);
    try {
      await fetchUsers();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "No se pudo cargar la lista de usuarios.");
    } finally {
      setLoading(false);
    }
  }

  const activeCount = useMemo(
    () => users.filter((profile) => profile.activo !== false).length,
    [users],
  );
  const inactiveCount = users.length - activeCount;

  const filteredUsers = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    return users.filter((profile) => {
      const isActive = profile.activo !== false;
      if (statusFilter === "activos" && !isActive) return false;
      if (statusFilter === "inactivos" && isActive) return false;
      if (roleFilter !== "all" && profile.role !== roleFilter) return false;

      if (!query) return true;
      const roleLabel = ROLE_LABELS[profile.role].toLowerCase();
      return (
        profile.name.toLowerCase().includes(query) ||
        profile.email.toLowerCase().includes(query) ||
        profile.phone.toLowerCase().includes(query) ||
        roleLabel.includes(query)
      );
    });
  }, [users, searchText, statusFilter, roleFilter]);

  function openCreateDrawer() {
    setEditingUser(null);
    setDrawerOpen(true);
  }

  function openEditDrawer(profile: Profile) {
    setEditingUser(profile);
    setDrawerOpen(true);
  }

  function handleUserCreated(result: { profile: Profile; temporaryPassword: string }) {
    setUsers((prev) => sortUsers([result.profile, ...prev]));
    showToast(`Usuario ${result.profile.name} creado.`);
    setCredentialsModal({
      title: "Usuario creado",
      userName: result.profile.name,
      email: result.profile.email,
      temporaryPassword: result.temporaryPassword,
    });
  }

  function handleUserUpdated(updated: Profile) {
    setUsers((prev) =>
      sortUsers(prev.map((item) => (item.id === updated.id ? updated : item))),
    );
    showToast(`Usuario ${updated.name} actualizado.`);
  }

  async function handleResetPassword(profile: Profile) {
    if (isMockMode || resettingUserId) return;
    setResettingUserId(profile.id);
    try {
      const response = await fetch(`/api/admin/users/${profile.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_password" }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        temporaryPassword?: string;
        error?: string;
      };

      if (!response.ok || !data.temporaryPassword) {
        showToast(data.error ?? "No se pudo restablecer la contraseña.");
        return;
      }

      setCredentialsModal({
        title: "Contraseña restablecida",
        userName: profile.name,
        email: profile.email,
        temporaryPassword: data.temporaryPassword,
      });
    } catch {
      showToast("Error de conexión al restablecer la contraseña.");
    } finally {
      setResettingUserId(null);
    }
  }

  function openToggleStatusModal(profile: Profile) {
    setStatusTarget(profile);
    setStatusReason("");
  }

  async function handleConfirmToggleStatus() {
    if (!statusTarget || isMockMode) return;
    const isCurrentlyActive = statusTarget.activo !== false;
    const nextActive = !isCurrentlyActive;

    setTogglingStatus(true);
    try {
      const response = await fetch(`/api/admin/users/${statusTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activo: nextActive,
          ...(statusReason.trim() ? { reason: statusReason.trim() } : {}),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        profile?: Profile;
        error?: string;
      };

      if (!response.ok || !data.profile) {
        showToast(data.error ?? "No se pudo actualizar el acceso del usuario.");
        return;
      }

      const updatedProfile = data.profile;
      setUsers((prev) =>
        sortUsers(prev.map((item) => (item.id === updatedProfile.id ? updatedProfile : item))),
      );
      showToast(
        nextActive
          ? `Acceso reactivado para ${updatedProfile.name}.`
          : `Acceso desactivado para ${updatedProfile.name}.`,
      );
      setStatusTarget(null);
      setStatusReason("");
    } catch {
      showToast("Error de conexión al cambiar el estado del usuario.");
    } finally {
      setTogglingStatus(false);
    }
  }

  return {
    currentUser,
    isMockMode,
    users,
    loading,
    loadError,
    searchText,
    setSearchText,
    statusFilter,
    setStatusFilter,
    roleFilter,
    setRoleFilter,
    drawerOpen,
    setDrawerOpen,
    editingUser,
    credentialsModal,
    setCredentialsModal,
    resettingUserId,
    statusTarget,
    setStatusTarget,
    statusReason,
    setStatusReason,
    togglingStatus,
    activeCount,
    inactiveCount,
    filteredUsers,
    handleRetryLoad,
    openCreateDrawer,
    openEditDrawer,
    handleUserCreated,
    handleUserUpdated,
    handleResetPassword,
    openToggleStatusModal,
    handleConfirmToggleStatus,
  };
}
