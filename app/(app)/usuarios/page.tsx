"use client";

import dynamic from "next/dynamic";
import {
  AlertTriangle,
  Edit2,
  KeyRound,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  WifiOff,
} from "lucide-react";
import { RoleGuard } from "@/components/app/role-guard";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { Card } from "@/components/ui/card";
import { DataLedgerTable, type DataLedgerColumn } from "@/components/ui/data-ledger-table";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterSearchBar } from "@/components/ui/filter-search-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Pill } from "@/components/ui/pill";
import { CardGridSkeleton, Skeleton } from "@/components/ui/skeleton";
import { StatusBanner } from "@/components/ui/status-banner";
import { ViewModeToggle, useResponsiveViewMode } from "@/components/ui/view-mode-toggle";
import {
  useUsersManagement,
  type UserStatusFilter,
} from "@/lib/hooks/use-users-management";
import { ROLE_LABELS, type Tone } from "@/lib/utils/labels";
import { ROLES, type Profile, type Role } from "@/types";

const UserFormDrawer = dynamic(
  () => import("@/components/users/user-form-drawer").then((m) => m.UserFormDrawer),
  { ssr: false },
);
const CredentialsCopyCard = dynamic(
  () => import("@/components/users/credentials-copy-card").then((m) => m.CredentialsCopyCard),
  { ssr: false },
);
const ReasonConfirmModal = dynamic(
  () => import("@/components/ui/reason-confirm-modal").then((m) => m.ReasonConfirmModal),
  { ssr: false },
);

const ROLE_BADGE_TONES: Record<Role, Tone> = {
  owner: "primary",
  admin: "info",
  almacen: "neutral",
  supervisor: "warning",
  cobrador: "success",
  promotor: "neutral",
};

function UsersManagementContent() {
  const { viewMode, effectiveMode, setViewMode } = useResponsiveViewMode("table");
  const {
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
  } = useUsersManagement();

  function buildRowActions(profile: Profile): CardAction[] {
    const isActive = profile.activo !== false;
    const isSelf = profile.id === currentUser?.id;
    const isProtectedOwner = profile.role === "owner" && currentUser?.role !== "owner";
    const canModifyTarget = !isMockMode && !isProtectedOwner;

    const disabledReason = isMockMode
      ? "Requiere modo Supabase en línea"
      : isProtectedOwner
        ? "Solo el dueño puede gestionar esta cuenta"
        : undefined;

    return [
      {
        key: "edit",
        label: "Editar usuario",
        icon: Edit2,
        disabled: !canModifyTarget,
        description: disabledReason,
        onSelect: () => openEditDrawer(profile),
      },
      {
        key: "reset-password",
        label: "Restablecer contraseña",
        icon: KeyRound,
        disabled: !canModifyTarget || resettingUserId === profile.id,
        description: disabledReason ?? "Genera una nueva contraseña temporal",
        onSelect: () => void handleResetPassword(profile),
      },
      {
        key: "toggle-status",
        label: isActive ? "Desactivar acceso" : "Reactivar acceso",
        icon: isActive ? UserX : UserCheck,
        tone: isActive ? "danger" : "default",
        disabled: !canModifyTarget || (isActive && isSelf),
        description:
          isActive && isSelf
            ? "No puedes desactivar tu propio usuario"
            : disabledReason,
        onSelect: () => openToggleStatusModal(profile),
      },
    ];
  }

  const columns: DataLedgerColumn<Profile>[] = [
    {
      key: "usuario",
      header: "Usuario",
      render: (profile) => {
        const isSelf = profile.id === currentUser?.id;
        return (
          <div className="flex items-center gap-3 min-w-0">
            <Avatar nombre={profile.name} size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-foreground truncate">{profile.name}</span>
                {isSelf ? (
                  <Badge tone="primary" size="sm">
                    Tú
                  </Badge>
                ) : null}
              </div>
              <span className="font-mono text-xs text-muted break-all">{profile.email}</span>
            </div>
          </div>
        );
      },
    },
    {
      key: "telefono",
      header: "Teléfono",
      render: (profile) => (
        <span className="font-mono text-xs text-muted tabular-nums whitespace-nowrap">
          {profile.phone || "—"}
        </span>
      ),
    },
    {
      key: "rol",
      header: "Rol",
      render: (profile) => (
        <Badge tone={ROLE_BADGE_TONES[profile.role]} size="sm">
          {ROLE_LABELS[profile.role]}
        </Badge>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      render: (profile) => {
        const isActive = profile.activo !== false;
        return (
          <Badge tone={isActive ? "success" : "danger"} size="sm">
            {isActive ? "Activo" : "Inactivo"}
          </Badge>
        );
      },
    },
    {
      key: "acciones",
      header: "Acciones",
      align: "right",
      render: (profile) => (
        <div className="inline-flex justify-end" data-card-menu>
          <CardMenu
            items={buildRowActions(profile)}
            ariaLabel={`Acciones para ${profile.name}`}
          />
        </div>
      ),
    },
  ];

  const clearFilters = () => {
    setSearchText("");
    setStatusFilter("todos");
    setRoleFilter("all");
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader
          title="Usuarios y accesos"
          subtitle="Control de cuentas y roles del equipo"
        />
        <Skeleton className="h-12 w-full rounded-full" />
        <div className="flex gap-2">
          <Skeleton className="h-11 w-44 rounded-full" />
          <Skeleton className="h-11 w-32 rounded-full" />
        </div>
        <CardGridSkeleton count={4} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Usuarios y accesos"
        subtitle="Control de cuentas y roles del equipo"
        action={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={openCreateDrawer}
            disabled={isMockMode}
            className="min-h-[44px]"
          >
            <UserPlus className="h-4 w-4 shrink-0" aria-hidden />
            <span>Nuevo usuario</span>
          </Button>
        }
      />

      {isMockMode ? (
        <StatusBanner tone="warning" icon={WifiOff}>
          Modo demostración activo: estás viendo perfiles locales de prueba. Crear, editar,
          restablecer contraseñas o desactivar accesos requiere conexión en línea con Supabase.
        </StatusBanner>
      ) : null}

      {loadError ? (
        <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger-soft text-danger">
              <AlertTriangle className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-bold text-foreground">No se pudieron cargar los usuarios</p>
              <p className="text-xs text-muted mt-0.5">{loadError}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void handleRetryLoad()}
            className="min-h-[44px] shrink-0"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            <span>Reintentar</span>
          </Button>
        </Card>
      ) : null}

      <div className="flex flex-col gap-3">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <FilterSearchBar
            value={searchText}
            onChange={setSearchText}
            placeholder="Buscar por nombre, correo, teléfono o rol…"
            searchAriaLabel="Buscar usuarios"
            className="flex-1"
          />

          <div className="flex items-center justify-between gap-2">
            <CapsuleToggle<UserStatusFilter>
              ariaLabel="Filtrar por estado de acceso"
              value={statusFilter}
              onChange={setStatusFilter}
              size="sm"
              options={[
                { value: "todos", label: `Todos (${users.length})` },
                { value: "activos", label: `Activos (${activeCount})` },
                { value: "inactivos", label: `Inactivos (${inactiveCount})` },
              ]}
            />
            <ViewModeToggle value={viewMode} onChange={setViewMode} className="shrink-0" />
          </div>
        </div>

        <div
          role="group"
          aria-label="Filtrar por rol"
          className="flex items-center gap-2 overflow-x-auto pb-1 scroll-fade-x"
        >
          <Pill
            chevron={false}
            active={roleFilter === "all"}
            onClick={() => setRoleFilter("all")}
            label="Todos los roles"
          />
          {ROLES.map((roleItem) => (
            <Pill
              key={roleItem}
              chevron={false}
              active={roleFilter === roleItem}
              onClick={() => setRoleFilter(roleItem)}
              label={ROLE_LABELS[roleItem]}
            />
          ))}
        </div>
      </div>

      {filteredUsers.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            users.length === 0
              ? "Sin usuarios registrados"
              : "Ningún usuario coincide con el filtro"
          }
          description={
            users.length === 0
              ? "Crea la primera cuenta del equipo para asignar roles y permisos."
              : "Prueba ajustando la búsqueda o limpiando los filtros de estado y rol."
          }
          action={
            users.length > 0 ? (
              <Button
                type="button"
                variant="secondary"
                onClick={clearFilters}
                className="min-h-[44px]"
              >
                Limpiar filtros
              </Button>
            ) : !isMockMode ? (
              <Button
                type="button"
                variant="primary"
                onClick={openCreateDrawer}
                className="min-h-[44px]"
              >
                <UserPlus className="h-4 w-4" aria-hidden />
                <span>Nuevo usuario</span>
              </Button>
            ) : undefined
          }
        />
      ) : effectiveMode === "table" ? (
        <DataLedgerTable<Profile>
          columns={columns}
          rows={filteredUsers}
          getRowKey={(profile) => profile.id}
          ariaLabel="Listado de usuarios y accesos"
          className="overflow-x-auto lg:overflow-visible"
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredUsers.map((profile) => {
            const isActive = profile.activo !== false;
            const isSelf = profile.id === currentUser?.id;

            return (
              <Card key={profile.id} className="p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar nombre={profile.name} size="md" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-bold text-foreground truncate">{profile.name}</p>
                        {isSelf ? (
                          <Badge tone="primary" size="sm">
                            Tú
                          </Badge>
                        ) : null}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge tone={ROLE_BADGE_TONES[profile.role]} size="sm">
                          <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden />
                          <span>{ROLE_LABELS[profile.role]}</span>
                        </Badge>
                        <Badge tone={isActive ? "success" : "danger"} size="sm">
                          {isActive ? "Activo" : "Inactivo"}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <CardMenu
                    items={buildRowActions(profile)}
                    ariaLabel={`Acciones para ${profile.name}`}
                  />
                </div>

                <div className="flex flex-col gap-1.5 rounded-2xl bg-surface-muted/50 px-3 py-2.5 text-xs">
                  <div className="flex items-center gap-2 text-foreground min-w-0">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden />
                    <span className="font-mono break-all">{profile.email}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted min-w-0">
                    <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span className="font-mono tabular-nums">
                      {profile.phone || "Sin teléfono registrado"}
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <UserFormDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        editingUser={editingUser}
        currentUserRole={currentUser?.role ?? "admin"}
        onCreated={handleUserCreated}
        onUpdated={handleUserUpdated}
      />

      {credentialsModal ? (
        <CredentialsCopyCard
          open
          onClose={() => setCredentialsModal(null)}
          title={credentialsModal.title}
          userName={credentialsModal.userName}
          email={credentialsModal.email}
          temporaryPassword={credentialsModal.temporaryPassword}
        />
      ) : null}

      <ReasonConfirmModal
        open={statusTarget !== null}
        title={
          statusTarget?.activo !== false
            ? `Desactivar acceso de ${statusTarget?.name ?? ""}`
            : `Reactivar acceso de ${statusTarget?.name ?? ""}`
        }
        fieldLabel="Motivo de la acción (opcional)"
        fieldId="user-status-reason"
        hint={
          statusTarget?.activo !== false
            ? "La sesión activa de este usuario se revocará inmediatamente y no podrá iniciar sesión hasta que un administrador reactive su cuenta."
            : "El usuario recuperará el acceso inmediato al sistema con su rol asignado y credenciales vigentes."
        }
        placeholder={
          statusTarget?.activo !== false
            ? "Ej. Fin de relación laboral o suspensión temporal"
            : "Ej. Reincorporación al equipo"
        }
        reason={statusReason}
        onReasonChange={setStatusReason}
        onConfirm={() => void handleConfirmToggleStatus()}
        onClose={() => {
          if (!togglingStatus) {
            setStatusTarget(null);
            setStatusReason("");
          }
        }}
        processing={togglingStatus}
        confirmText={statusTarget?.activo !== false ? "Desactivar acceso" : "Reactivar acceso"}
        confirmVariant={statusTarget?.activo !== false ? "danger" : "primary"}
      />
    </div>
  );
}

export default function UsuariosPage() {
  return (
    <RoleGuard roles={["owner", "admin"]}>
      <UsersManagementContent />
    </RoleGuard>
  );
}
