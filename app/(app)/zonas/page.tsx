"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownAZ,
  ArrowDownZA,
  ArrowLeft,
  DollarSign,
  Edit2,
  MapPin,
  Plus,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { CardMenu } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Combobox } from "@/components/ui/combobox";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { FilterSearchBar } from "@/components/ui/filter-search-bar";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { CardGridSkeleton, Skeleton } from "@/components/ui/skeleton";
import { useZonesPage } from "@/lib/hooks/use-zones-page";
import { formatNumber, formatUsd } from "@/lib/utils/format";

const Modal = dynamic(
  () => import("@/components/ui/modal").then((m) => m.Modal),
  { ssr: false },
);

const SheetDrawer = dynamic(
  () => import("@/components/ui/sheet-drawer").then((m) => m.SheetDrawer),
  { ssr: false },
);

export default function GestionZonasPage() {
  const router = useRouter();
  const {
    user,
    loading,
    canManage,
    zones,
    sortedStates,
    municipalitiesMap,
    statesMap,
    zoneStats,
    sortedAndFilteredZones,
    searchText,
    setSearchText,
    stateFilter,
    setStateFilter,
    sortBy,
    setSortBy,
    filtersOpen,
    setFiltersOpen,
    activeFiltersCount,
    clearFilters,
    modalOpen,
    setModalOpen,
    editingZone,
    formName,
    setFormName,
    formStateId,
    formStateText,
    formMunicipalityId,
    formMunicipalityText,
    stateComboboxOptions,
    municipalityComboboxOptions,
    saving,
    formError,
    openCreateModal,
    openEditModal,
    handleStateTextChange,
    handleSelectState,
    handleMunicipalityTextChange,
    handleSelectMunicipality,
    handleSaveZone,
    zoneToDelete,
    setZoneToDelete,
    deleting,
    handleConfirmDelete,
  } = useZonesPage();

  if (!user || loading) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader
          title="Gestión de Zonas"
          subtitle="Cargando zonas registradas..."
        />
        <div className="flex gap-2">
          <Skeleton className="h-11 flex-1 rounded-xl" />
          <Skeleton className="h-11 w-11 rounded-xl" />
        </div>
        <CardGridSkeleton count={4} />
      </div>
    );
  }

  if (!canManage) {
    return (
      <div className="flex flex-col gap-4 text-center">
        <EmptyState
          icon={AlertTriangle}
          title="Acceso restringido"
          description="Solo dueños, administradores o supervisores pueden gestionar las zonas comerciales."
          action={
            <Button onClick={() => router.push("/clientes")} className="min-h-[44px]">
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Volver a Clientes
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Gestión de Zonas"
        subtitle={`${formatNumber(zones.length)} zonas registradas · Organizadas según tu preferencia`}
        action={
          <Button onClick={openCreateModal} className="hidden md:inline-flex min-h-[44px]">
            <Plus className="h-4 w-4" aria-hidden />
            Nueva zona
          </Button>
        }
      />

      {/* Filter and Search Bar */}
      <FilterSearchBar
        value={searchText}
        onChange={setSearchText}
        placeholder="Buscar por zona, municipio o estado..."
        searchAriaLabel="Buscar zonas"
        onOpenFilters={() => setFiltersOpen(true)}
        activeFilterCount={activeFiltersCount}
      />

      {/* Sheet Drawer for Filters & Ordering */}
      <SheetDrawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filtros y Ordenamiento"
      >
        <div className="flex flex-col gap-5 p-4 text-xs">
          {/* Sort By section */}
          <div className="flex flex-col gap-2">
            <span className="font-semibold text-muted uppercase tracking-wider text-xs">
              Ordenar por
            </span>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setSortBy("name-asc")}
                className={`flex items-center justify-between min-h-[44px] p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  sortBy === "name-asc"
                    ? "border-primary bg-primary-soft/15 text-primary font-bold"
                    : "border-border/80 hover:bg-surface-muted text-foreground"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ArrowDownAZ className="h-4 w-4 shrink-0" aria-hidden />
                  <span>Nombre (A &rarr; Z)</span>
                </div>
                {sortBy === "name-asc" ? <span className="text-xs">&bull;</span> : null}
              </button>

              <button
                type="button"
                onClick={() => setSortBy("name-desc")}
                className={`flex items-center justify-between min-h-[44px] p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  sortBy === "name-desc"
                    ? "border-primary bg-primary-soft/15 text-primary font-bold"
                    : "border-border/80 hover:bg-surface-muted text-foreground"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ArrowDownZA className="h-4 w-4 shrink-0" aria-hidden />
                  <span>Nombre (Z &rarr; A)</span>
                </div>
                {sortBy === "name-desc" ? <span className="text-xs">&bull;</span> : null}
              </button>

              <button
                type="button"
                onClick={() => setSortBy("customers-desc")}
                className={`flex items-center justify-between min-h-[44px] p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  sortBy === "customers-desc"
                    ? "border-primary bg-primary-soft/15 text-primary font-bold"
                    : "border-border/80 hover:bg-surface-muted text-foreground"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 shrink-0" aria-hidden />
                  <span>Mayor cantidad de clientes</span>
                </div>
                {sortBy === "customers-desc" ? <span className="text-xs">&bull;</span> : null}
              </button>

              <button
                type="button"
                onClick={() => setSortBy("debt-desc")}
                className={`flex items-center justify-between min-h-[44px] p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  sortBy === "debt-desc"
                    ? "border-primary bg-primary-soft/15 text-primary font-bold"
                    : "border-border/80 hover:bg-surface-muted text-foreground"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <DollarSign className="h-4 w-4 shrink-0" aria-hidden />
                  <span>Mayor saldo pendiente por cobrar</span>
                </div>
                {sortBy === "debt-desc" ? <span className="text-xs">&bull;</span> : null}
              </button>
            </div>
          </div>

          {/* State Filter */}
          <div className="flex flex-col gap-2 pt-2 border-t border-border/50">
            <span className="font-semibold text-muted uppercase tracking-wider text-xs">
              Estado geográfico
            </span>
            <Select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="text-xs min-h-[44px]"
              aria-label="Filtrar por estado geográfico"
            >
              <option value="">Todos los estados</option>
              {sortedStates.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </Select>
          </div>

          {/* Action buttons in Sheet */}
          <div className="flex items-center justify-between pt-4 border-t border-border/50 mt-auto">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              disabled={!stateFilter && sortBy === "name-asc"}
              className="min-h-[44px]"
            >
              Limpiar filtros
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setFiltersOpen(false)}
              className="min-h-[44px]"
            >
              Listo
            </Button>
          </div>
        </div>
      </SheetDrawer>

      {/* Zones List */}
      {sortedAndFilteredZones.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title={searchText || stateFilter ? "Sin resultados" : "No hay zonas registradas"}
          description={
            searchText || stateFilter
              ? "Prueba cambiando el término de búsqueda o el estado seleccionado."
              : "Registra la primera zona para asignar clientes en ruta."
          }
          action={
            !searchText && !stateFilter ? (
              <Button onClick={openCreateModal} className="min-h-[44px]">
                <Plus className="h-4 w-4" aria-hidden />
                Registrar primera zona
              </Button>
            ) : null
          }
        />
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {sortedAndFilteredZones.map((z) => {
            const mun = z.municipio_id ? municipalitiesMap.get(z.municipio_id) : null;
            const est = mun?.estado_id ? statesMap.get(mun.estado_id) : null;
            const stats = zoneStats.get(z.id) ?? {
              totalCustomers: 0,
              activeCustomers: 0,
              inactiveCustomers: 0,
              totalDebtUsd: 0,
            };

            return (
              <li key={z.id}>
                <Card className="flex flex-col justify-between p-3.5 sm:p-4 gap-3 hover:border-border-strong hover:bg-surface-hover transition-colors">
                  {/* Top: Icon, Names and Actions */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary mt-0.5">
                        <MapPin className="h-5 w-5" aria-hidden />
                      </div>
                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-bold text-foreground leading-snug break-words">
                            {z.nombre}
                          </span>
                          <Badge tone={stats.totalCustomers > 0 ? "primary" : "neutral"} size="sm" className="tabular-nums">
                            {stats.totalCustomers === 1
                              ? "1 cliente"
                              : `${formatNumber(stats.totalCustomers)} clientes`}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted mt-0.5">
                          <span className="font-medium text-foreground">{mun ? mun.nombre : "Sin municipio"}</span>
                          <span>&bull;</span>
                          <span className="text-subtle">{est ? est.nombre : "Sin estado"}</span>
                        </div>
                      </div>
                    </div>

                    <CardMenu
                      items={[
                        {
                          key: "editar",
                          label: "Editar",
                          icon: Edit2,
                          ariaLabel: `Editar zona ${z.nombre}`,
                          onSelect: () => openEditModal(z),
                        },
                        {
                          key: "eliminar",
                          label: "Eliminar",
                          icon: Trash2,
                          tone: "danger",
                          ariaLabel: `Eliminar zona ${z.nombre}`,
                          onSelect: () => setZoneToDelete(z),
                        },
                      ]}
                      className="h-11 w-11 min-h-[44px] min-w-[44px] -mr-1.5 -mt-1.5 shrink-0"
                    />
                  </div>

                  {/* Bottom: KPI strip with Actives / Inactives and Debt */}
                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border text-xs">
                    <div className="flex items-center gap-3 text-muted">
                      <span className="inline-flex items-center gap-1" title="Clientes activos">
                        <UserCheck className="h-3.5 w-3.5 text-success" aria-hidden />
                        <span className="font-mono tabular-nums">{stats.activeCustomers} activos</span>
                      </span>
                      {stats.inactiveCustomers > 0 ? (
                        <span className="inline-flex items-center gap-1 text-subtle" title="Clientes inactivos">
                          <UserX className="h-3.5 w-3.5 text-muted" aria-hidden />
                          <span className="font-mono tabular-nums">{stats.inactiveCustomers} inactivos</span>
                        </span>
                      ) : null}
                    </div>

                    <div className="text-right">
                      <span className="text-xs text-muted block leading-none">Por cobrar</span>
                      <span
                        className={`text-xs font-mono font-bold tabular-nums ${
                          stats.totalDebtUsd > 0 ? "text-danger" : "text-foreground"
                        }`}
                      >
                        {formatUsd(stats.totalDebtUsd)}
                      </span>
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {/* Modal Creación / Edición con Combobox con búsqueda por tipeo y orden alfabético */}
      <Modal
        open={modalOpen}
        title={editingZone ? "Corregir / Editar Zona" : "Nueva Zona"}
        onClose={() => !saving && setModalOpen(false)}
      >
        <form onSubmit={handleSaveZone} className="flex flex-col gap-4">
          <p className="text-xs text-muted">
            {editingZone
              ? "Corrige el nombre o reasigna el municipio y estado si fue guardada incorrectamente."
              : "Registra una nueva zona territorial para la venta en ruta. Busca por tipeo el estado y municipio."}
          </p>

          <Field label="Nombre de la zona" htmlFor="form-zona-nombre" error={formError ?? undefined}>
            <Input
              id="form-zona-nombre"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Ej: Petare Centro, La Hoyada, Sabana Grande"
              required
              autoFocus
              className="min-h-[44px]"
            />
          </Field>

          <Field label="Estado geográfico" htmlFor="form-zona-estado">
            <Combobox
              id="form-zona-estado"
              texto={formStateText}
              onTextoChange={handleStateTextChange}
              opciones={stateComboboxOptions}
              valorSeleccion={formStateId}
              onSelect={handleSelectState}
              placeholder="Escribe o selecciona un estado..."
              emptyText="No se encontraron estados coincidentes"
              className="min-h-[44px]"
            />
          </Field>

          <Field
            label="Municipio"
            htmlFor="form-zona-municipio"
            hint={
              !formStateId
                ? "Selecciona primero un estado para desplegar sus municipios correspondientes."
                : undefined
            }
          >
            <Combobox
              id="form-zona-municipio"
              disabled={!formStateId}
              texto={formMunicipalityText}
              onTextoChange={handleMunicipalityTextChange}
              opciones={municipalityComboboxOptions}
              valorSeleccion={formMunicipalityId}
              onSelect={handleSelectMunicipality}
              placeholder={
                formStateId
                  ? "Escribe o selecciona un municipio..."
                  : "Selecciona primero un estado..."
              }
              emptyText={
                formStateId
                  ? "No hay municipios coincidentes en este estado"
                  : "Selecciona primero un estado"
              }
              className="min-h-[44px]"
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2 border-t border-border/40">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={saving}
              className="min-h-[44px]"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={saving}
              className="min-h-[44px]"
            >
              {saving ? "Guardando..." : editingZone ? "Guardar cambios" : "Crear zona"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Confirmación de Eliminación */}
      {zoneToDelete ? (
        <Modal
          open={Boolean(zoneToDelete)}
          title="Eliminar Zona"
          onClose={() => !deleting && setZoneToDelete(null)}
        >
          <div className="flex flex-col gap-4">
            {(zoneStats.get(zoneToDelete.id)?.totalCustomers ?? 0) > 0 ? (
              <div className="flex flex-col gap-3 rounded-2xl bg-danger-soft p-4 text-xs text-danger">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <AlertTriangle className="h-5 w-5" aria-hidden />
                  Zona en uso activo
                </div>
                <p>
                  La zona <strong>&ldquo;{zoneToDelete.nombre}&rdquo;</strong> tiene actualmente{" "}
                  <strong>{zoneStats.get(zoneToDelete.id)?.totalCustomers} clientes</strong> asociados.
                </p>
                <p>
                  Para proteger la integridad de los datos de cobranza y ruta, reasigna primero
                  esos clientes a otra zona antes de eliminarla. Si solo deseas corregir el nombre,
                  utiliza la opción de edición.
                </p>
                <div className="flex justify-end pt-2">
                  <Button
                    variant="secondary"
                    onClick={() => setZoneToDelete(null)}
                    className="min-h-[44px]"
                  >
                    Entendido
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 text-sm">
                <p>
                  ¿Estás seguro de que deseas eliminar la zona{" "}
                  <strong>&ldquo;{zoneToDelete.nombre}&rdquo;</strong>?
                </p>
                <p className="text-xs text-muted">
                  Esta zona no tiene clientes asociados actualmente. Esta acción es segura.
                </p>
                <div className="flex justify-end gap-2 pt-2 border-t border-border/40">
                  <Button
                    variant="secondary"
                    onClick={() => setZoneToDelete(null)}
                    disabled={deleting}
                    className="min-h-[44px]"
                  >
                    Cancelar
                  </Button>
                  <Button
                    variant="danger"
                    onClick={handleConfirmDelete}
                    disabled={deleting}
                    className="min-h-[44px]"
                  >
                    {deleting ? "Eliminando..." : "Eliminar zona"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
