"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Edit2,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CardMenu } from "@/components/ui/action-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen } from "@/components/ui/spinner";
import { getDataProvider } from "@/lib/data";
import { formatNumber } from "@/lib/utils/format";
import { useSession } from "@/lib/session/session-provider";
import type { Customer, Estado, Municipio, Zona } from "@/types";

export default function GestionZonasPage() {
  const router = useRouter();
  const { user } = useSession();

  const [zones, setZones] = useState<Zona[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipio[]>([]);
  const [states, setStates] = useState<Estado[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchText, setSearchText] = useState("");
  const [stateFilter, setStateFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<Zona | null>(null);
  const [formName, setFormName] = useState("");
  const [formStateId, setFormStateId] = useState("");
  const [formMunicipalityId, setFormMunicipalityId] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [zoneToDelete, setZoneToDelete] = useState<Zona | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canManage =
    user?.role === "owner" || user?.role === "admin" || user?.role === "supervisor";

  async function loadData() {
    const provider = getDataProvider();
    const [z, m, e, c] = await Promise.all([
      provider.listZonas(),
      provider.listMunicipios(),
      provider.listEstados(),
      provider.listClientes(),
    ]);
    setZones(z);
    setMunicipalities(m);
    setStates(e);
    setCustomers(c);
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    const provider = getDataProvider();
    Promise.all([
      provider.listZonas(),
      provider.listMunicipios(),
      provider.listEstados(),
      provider.listClientes(),
    ]).then(([z, m, e, c]) => {
      if (!active) return;
      setZones(z);
      setMunicipalities(m);
      setStates(e);
      setCustomers(c);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const municipalitiesMap = useMemo(
    () => new Map(municipalities.map((m) => [m.id, m])),
    [municipalities],
  );
  const statesMap = useMemo(
    () => new Map(states.map((e) => [e.id, e])),
    [states],
  );

  const customersPerZone = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of customers) {
      if (c.deleted_at === null && c.zona_id) {
        map.set(c.zona_id, (map.get(c.zona_id) ?? 0) + 1);
      }
    }
    return map;
  }, [customers]);

  const sortedZones = useMemo(() => {
    return [...zones].sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
    );
  }, [zones]);

  const filteredZones = useMemo(() => {
    return sortedZones.filter((z) => {
      if (stateFilter) {
        if (!z.municipio_id) return false;
        const m = municipalitiesMap.get(z.municipio_id);
        if (!m || m.estado_id !== stateFilter) return false;
      }
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const matchesName = z.nombre.toLowerCase().includes(q);
        const m = z.municipio_id ? municipalitiesMap.get(z.municipio_id) : null;
        const matchesMun = m ? m.nombre.toLowerCase().includes(q) : false;
        if (!matchesName && !matchesMun) return false;
      }
      return true;
    });
  }, [sortedZones, stateFilter, searchText, municipalitiesMap]);

  const formMunicipalities = useMemo(() => {
    if (!formStateId) return municipalities;
    return municipalities.filter((m) => m.estado_id === formStateId);
  }, [municipalities, formStateId]);

  function openCreateModal() {
    setEditingZone(null);
    setFormName("");
    const firstState = states[0]?.id ?? "";
    setFormStateId(firstState);
    const firstMun = municipalities.find((m) => m.estado_id === firstState)?.id ?? "";
    setFormMunicipalityId(firstMun);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(zone: Zona) {
    setEditingZone(zone);
    setFormName(zone.nombre);
    const m = zone.municipio_id ? municipalitiesMap.get(zone.municipio_id) : null;
    const stateId = m ? m.estado_id : states[0]?.id ?? "";
    setFormStateId(stateId);
    setFormMunicipalityId(zone.municipio_id ?? "");
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSaveZone(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim()) {
      setFormError("El nombre de la zona es obligatorio.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const provider = getDataProvider();
      if (editingZone) {
        await provider.updateZona(editingZone.id, {
          nombre: formName.trim(),
          municipio_id: formMunicipalityId || null,
        });
      } else {
        await provider.createZona({
          nombre: formName.trim(),
          municipio_id: formMunicipalityId || null,
        });
      }
      await loadData();
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Error al guardar la zona.");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!zoneToDelete) return;
    setDeleting(true);
    try {
      const provider = getDataProvider();
      await provider.deleteZona(zoneToDelete.id);
      await loadData();
      setZoneToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  if (!user || loading) return <LoadingScreen label="Cargando zonas..." />;

  if (!canManage) {
    return (
      <div className="flex flex-col gap-4 p-4 text-center">
        <EmptyState
          icon={AlertTriangle}
          title="Acceso restringido"
          description="Solo dueños, administradores o supervisores pueden gestionar las zonas comerciales."
          action={
            <Button onClick={() => router.push("/clientes")}>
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
        subtitle={`${formatNumber(zones.length)} zonas registradas · Organizadas alfabéticamente`}
        action={
          <Button size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden />
            Nueva Zona
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="relative sm:col-span-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Buscar por nombre de zona o municipio..."
            className="pl-9 text-xs"
            aria-label="Buscar zonas"
          />
        </div>
        <div>
          <Select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="text-xs"
            aria-label="Filtrar por estado geográfico"
          >
            <option value="">Todos los estados</option>
            {states.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {filteredZones.length === 0 ? (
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
              <Button onClick={openCreateModal}>
                <Plus className="h-4 w-4" aria-hidden />
                Registrar primera zona
              </Button>
            ) : null
          }
        />
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredZones.map((z) => {
            const mun = z.municipio_id ? municipalitiesMap.get(z.municipio_id) : null;
            const est = mun?.estado_id ? statesMap.get(mun.estado_id) : null;
            const customerCount = customersPerZone.get(z.id) ?? 0;

            return (
              <li key={z.id}>
                <Card className="flex items-center justify-between p-3.5 sm:p-4 gap-3 hover:border-primary/40 transition-all">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary mt-0.5">
                      <MapPin className="h-5 w-5" aria-hidden />
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="truncate text-base font-bold text-foreground">
                        {z.nombre}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted mt-0.5">
                        <span>{mun ? mun.nombre : "Sin municipio"}</span>
                        <span>·</span>
                        <span className="font-medium text-subtle">{est ? est.nombre : "Sin estado"}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted mt-1.5">
                        <Users className="h-3.5 w-3.5 text-muted" aria-hidden />
                        <span>
                          {customerCount === 0
                            ? "Sin clientes asignados"
                            : `${formatNumber(customerCount)} ${customerCount === 1 ? "cliente" : "clientes"}`}
                        </span>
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
                    className="-mr-1 -mt-1 shrink-0"
                  />
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={modalOpen}
        titulo={editingZone ? "Corregir / Editar Zona" : "Nueva Zona"}
        onClose={() => !saving && setModalOpen(false)}
      >
        <form onSubmit={handleSaveZone} className="flex flex-col gap-4">
          <p className="text-xs text-muted">
            {editingZone
              ? "Corrige cualquier error ortográfico en el nombre o reasigna el municipio si fue guardada incorrectamente."
              : "Registra una nueva zona territorial para la venta en ruta."}
          </p>

          <Field label="Nombre de la zona" htmlFor="form-zona-nombre" error={formError ?? undefined}>
            <Input
              id="form-zona-nombre"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Ej: Petare Centro, La Hoyada, Sabana Grande"
              required
              autoFocus
            />
          </Field>

          <Field label="Estado geográfico" htmlFor="form-zona-estado">
            <Select
              id="form-zona-estado"
              value={formStateId}
              onChange={(e) => {
                const nextState = e.target.value;
                setFormStateId(nextState);
                const firstMun = municipalities.find((m) => m.estado_id === nextState)?.id ?? "";
                setFormMunicipalityId(firstMun);
              }}
            >
              {states.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Municipio" htmlFor="form-zona-municipio">
            <Select
              id="form-zona-municipio"
              value={formMunicipalityId}
              onChange={(e) => setFormMunicipalityId(e.target.value)}
            >
              <option value="">Selecciona un municipio...</option>
              {formMunicipalities.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </Select>
          </Field>

          <div className="flex justify-end gap-2 pt-2 border-t border-border/40">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? "Guardando..." : editingZone ? "Guardar cambios" : "Crear zona"}
            </Button>
          </div>
        </form>
      </Modal>

      {zoneToDelete ? (
        <Modal
          open={Boolean(zoneToDelete)}
          titulo="Eliminar Zona"
          onClose={() => !deleting && setZoneToDelete(null)}
        >
          <div className="flex flex-col gap-4">
            {(customersPerZone.get(zoneToDelete.id) ?? 0) > 0 ? (
              <div className="flex flex-col gap-3 rounded-2xl bg-danger-soft p-4 text-xs text-danger">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <AlertTriangle className="h-5 w-5" aria-hidden />
                  Zona en uso activo
                </div>
                <p>
                  La zona <strong>&ldquo;{zoneToDelete.nombre}&rdquo;</strong> tiene actualmente{" "}
                  <strong>{customersPerZone.get(zoneToDelete.id)} clientes</strong> asociados.
                </p>
                <p>
                  Para proteger la integridad de los datos de cobranza y ruta, reasigna primero
                  esos clientes a otra zona antes de eliminarla. Si solo deseas corregir el nombre,
                  utiliza la opción de edición.
                </p>
                <div className="flex justify-end pt-2">
                  <Button variant="secondary" onClick={() => setZoneToDelete(null)}>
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
                  >
                    Cancelar
                  </Button>
                  <Button
                    variant="danger"
                    onClick={handleConfirmDelete}
                    disabled={deleting}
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
