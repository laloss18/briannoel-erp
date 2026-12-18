"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { showToast } from "@/components/ui/toast";
import { getDataProvider } from "@/lib/data";
import { useSession } from "@/lib/session/session-provider";
import { syncEngine } from "@/lib/sync/sync-engine";
import { ROLE_LABELS } from "@/lib/utils/labels";
import type { Profile, Role } from "@/types";

export type UserStatusFilter = "todos" | "pendientes" | "activos" | "inactivos" | "rechazados";
export type UserRoleFilter = "all" | Role;

export interface CredentialsModalState {
  title: string;
  userName: string;
  email: string;
  temporaryPassword: string;
}

function getRegistrationStatus(profile: Profile): "pendiente" | "aprobado" | "rechazado" {
  return profile.estado_registro ?? "aprobado";
}

function getSortRank(profile: Profile): number {
  const regStatus = getRegistrationStatus(profile);
  if (regStatus === "pendiente") return 0;
  if (regStatus === "aprobado" && profile.activo !== false) return 1;
  if (regStatus === "aprobado") return 2;
  return 3;
}

function sortUsers(list: Profile[]): Profile[] {
  return [...list].sort((a, b) => {
    const rankDiff = getSortRank(a) - getSortRank(b);
    if (rankDiff !== 0) return rankDiff;
    return a.name.localeCompare(b.name, "es");
  });
}

function parseInitialStatusFilter(raw: string | null): UserStatusFilter {
  if (!raw) return "todos";
  const normalized = raw.toLowerCase();
  if (normalized === "pendiente" || normalized === "pendientes") return "pendientes";
  if (normalized === "activo" || normalized === "activos") return "activos";
  if (normalized === "inactivo" || normalized === "inactivos") return "inactivos";
  if (normalized === "rechazado" || normalized === "rechazados") return "rechazados";
  return "todos";
}

/**
 * Encapsulates user directory loading, filtering, registration approval/rejection,
 * credential generation, password resets, and account activation/deactivation state.
 */
export function useUsersManagement() {
  const { user: currentUser, authMode } = useSession();
  const isMockMode = authMode === "mock";
  const searchParams = useSearchParams();

  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchText, setSearchText] = useState("");
  const deferredSearchText = useDeferredValue(searchText);
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>(() =>
    parseInitialStatusFilter(searchParams.get("estado")),
  );
  const [roleFilter, setRoleFilter] = useState<UserRoleFilter>("all");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<Profile | null>(null);

  const [credentialsModal, setCredentialsModal] = useState<CredentialsModalState | null>(null);
  const [resettingUserId, setResettingUserId] = useState<string | null>(null);

  const [statusTarget, setStatusTarget] = useState<Profile | null>(null);
  const [statusReason, setStatusReason] = useState("");
  const [togglingStatus, setTogglingStatus] = useState(false);

  const [approveTarget, setApproveTarget] = useState<Profile | null>(null);
  const [approveRole, setApproveRole] = useState<Role>("promotor");
  const [approving, setApproving] = useState(false);

  const [rejectTarget, setRejectTarget] = useState<Profile | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejecting, setRejecting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Profile | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  const pendingCount = useMemo(
    () => users.filter((profile) => getRegistrationStatus(profile) === "pendiente").length,
    [users],
  );
  const activeCount = useMemo(
    () =>
      users.filter(
        (profile) => getRegistrationStatus(profile) === "aprobado" && profile.activo !== false,
      ).length,
    [users],
  );
  const inactiveCount = useMemo(
    () =>
      users.filter(
        (profile) => getRegistrationStatus(profile) === "aprobado" && profile.activo === false,
      ).length,
    [users],
  );
  const rejectedCount = useMemo(
    () => users.filter((profile) => getRegistrationStatus(profile) === "rechazado").length,
    [users],
  );

  const filteredUsers = useMemo(() => {
    const query = deferredSearchText.trim().toLowerCase();
    return users.filter((profile) => {
      const regStatus = getRegistrationStatus(profile);
      const isActive = profile.activo !== false;

      if (statusFilter === "pendientes" && regStatus !== "pendiente") return false;
      if (statusFilter === "activos" && !(regStatus === "aprobado" && isActive)) return false;
      if (statusFilter === "inactivos" && !(regStatus === "aprobado" && !isActive)) return false;
      if (statusFilter === "rechazados" && regStatus !== "rechazado") return false;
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
  }, [users, deferredSearchText, statusFilter, roleFilter]);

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
    if (!isMockMode) {
      void syncEngine.pullEntity("perfil").catch(() => {});
    }
  }

  function handleUserUpdated(updated: Profile) {
    setUsers((prev) =>
      sortUsers(prev.map((item) => (item.id === updated.id ? updated : item))),
    );
    showToast(`Usuario ${updated.name} actualizado.`);
    if (!isMockMode) {
      void syncEngine.pullEntity("perfil").catch(() => {});
    }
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
      void syncEngine.pullEntity("perfil").catch(() => {});
    } catch {
      showToast("Error de conexión al cambiar el estado del usuario.");
    } finally {
      setTogglingStatus(false);
    }
  }

  function openApproveModal(profile: Profile) {
    setApproveTarget(profile);
    setApproveRole("promotor");
  }

  function closeApproveModal() {
    if (!approving) {
      setApproveTarget(null);
    }
  }

  async function handleConfirmApprove() {
    if (!approveTarget || approving) return;
    setApproving(true);
    try {
      if (isMockMode) {
        const provider = getDataProvider();
        if (!provider.reviewRegistration) {
          showToast("La revisión de solicitudes no está disponible en este entorno.");
          return;
        }
        const updated = await provider.reviewRegistration(approveTarget.id, {
          action: "approve",
          role: approveRole,
          reviewerId: currentUser?.id,
        });
        if (updated) {
          setUsers((prev) =>
            sortUsers(prev.map((item) => (item.id === updated.id ? updated : item))),
          );
          showToast(
            `Solicitud aprobada para ${updated.name} (${ROLE_LABELS[updated.role]}).`,
          );
        }
        setApproveTarget(null);
        return;
      }

      const response = await fetch(`/api/admin/users/${approveTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estado_registro: "aprobado",
          role: approveRole,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        profile?: Profile;
        error?: string;
      };

      if (!response.ok || !data.profile) {
        showToast(data.error ?? "No se pudo aprobar la solicitud.");
        return;
      }

      const updatedProfile = data.profile;
      setUsers((prev) =>
        sortUsers(prev.map((item) => (item.id === updatedProfile.id ? updatedProfile : item))),
      );
      showToast(
        `Solicitud aprobada para ${updatedProfile.name} (${ROLE_LABELS[updatedProfile.role]}).`,
      );
      setApproveTarget(null);
      void syncEngine.pullEntity("perfil").catch(() => {});
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error de conexión al aprobar la solicitud.");
    } finally {
      setApproving(false);
    }
  }

  function openRejectModal(profile: Profile) {
    setRejectTarget(profile);
    setRejectReason("");
  }

  function closeRejectModal() {
    if (!rejecting) {
      setRejectTarget(null);
      setRejectReason("");
    }
  }

  async function handleConfirmReject() {
    if (!rejectTarget || rejecting) return;
    const reason = rejectReason.trim();
    if (reason.length < 3) return;

    setRejecting(true);
    try {
      if (isMockMode) {
        const provider = getDataProvider();
        if (!provider.reviewRegistration) {
          showToast("La revisión de solicitudes no está disponible en este entorno.");
          return;
        }
        const updated = await provider.reviewRegistration(rejectTarget.id, {
          action: "reject",
          reason,
          reviewerId: currentUser?.id,
        });
        if (updated) {
          setUsers((prev) =>
            sortUsers(prev.map((item) => (item.id === updated.id ? updated : item))),
          );
          showToast(`Solicitud rechazada para ${updated.name}.`);
        }
        setRejectTarget(null);
        setRejectReason("");
        return;
      }

      const response = await fetch(`/api/admin/users/${rejectTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estado_registro: "rechazado",
          motivo_rechazo: reason,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        profile?: Profile;
        error?: string;
      };

      if (!response.ok || !data.profile) {
        showToast(data.error ?? "No se pudo rechazar la solicitud.");
        return;
      }

      const updatedProfile = data.profile;
      setUsers((prev) =>
        sortUsers(prev.map((item) => (item.id === updatedProfile.id ? updatedProfile : item))),
      );
      showToast(`Solicitud rechazada para ${updatedProfile.name}.`);
      setRejectTarget(null);
      setRejectReason("");
      void syncEngine.pullEntity("perfil").catch(() => {});
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error de conexión al rechazar la solicitud.");
    } finally {
      setRejecting(false);
    }
  }

  function openDeleteModal(profile: Profile) {
    setDeleteTarget(profile);
  }

  function closeDeleteModal() {
    if (!deleting) {
      setDeleteTarget(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      if (isMockMode) {
        const provider = getDataProvider();
        if (!provider.reviewRegistration) {
          showToast("La eliminación de solicitudes no está disponible en este entorno.");
          return;
        }
        await provider.reviewRegistration(deleteTarget.id, { action: "delete" });
        setUsers((prev) => prev.filter((item) => item.id !== deleteTarget.id));
        showToast(`Solicitud de ${deleteTarget.name} eliminada.`);
        setDeleteTarget(null);
        return;
      }

      const response = await fetch(`/api/admin/users/${deleteTarget.id}`, {
        method: "DELETE",
      });

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok) {
        showToast(data.error ?? "No se pudo eliminar la solicitud.");
        return;
      }

      setUsers((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      showToast(`Solicitud de ${deleteTarget.name} eliminada.`);
      setDeleteTarget(null);
      void syncEngine.pullEntity("perfil").catch(() => {});
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Error de conexión al eliminar la solicitud.",
      );
    } finally {
      setDeleting(false);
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
    approveTarget,
    approveRole,
    setApproveRole,
    approving,
    rejectTarget,
    rejectReason,
    setRejectReason,
    rejecting,
    deleteTarget,
    deleting,
    pendingCount,
    activeCount,
    inactiveCount,
    rejectedCount,
    filteredUsers,
    handleRetryLoad,
    openCreateDrawer,
    openEditDrawer,
    handleUserCreated,
    handleUserUpdated,
    handleResetPassword,
    openToggleStatusModal,
    handleConfirmToggleStatus,
    openApproveModal,
    closeApproveModal,
    handleConfirmApprove,
    openRejectModal,
    closeRejectModal,
    handleConfirmReject,
    openDeleteModal,
    closeDeleteModal,
    handleConfirmDelete,
  };
}
