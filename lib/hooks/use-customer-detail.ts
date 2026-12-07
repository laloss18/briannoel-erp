"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getDataProvider } from "@/lib/data";
import { calculateCreditScore } from "@/lib/domain/credit-score";
import { getCustomerZone, summarizeCustomer } from "@/lib/domain/customers";
import { formatZonePath } from "@/lib/domain/geo";
import { canViewAmounts, canViewCustomer } from "@/lib/domain/permissions";
import type {
  Customer,
  Municipality,
  Order,
  Payment,
  Profile,
  State,
  Zone,
} from "@/types";

export function useCustomerDetail(id: string, user: Profile | null) {
  const [customer, setCustomer] = useState<Customer | null | undefined>(undefined);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [states, setStates] = useState<State[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const reload = useCallback(() => {
    const provider = getDataProvider();
    return Promise.all([
      provider.getCliente(id),
      provider.listPedidos(),
      provider.listCobros(),
      provider.listZonas(),
      provider.listEstados(),
      provider.listMunicipios(),
      provider.listProfiles(),
    ]).then(([cust, ordList, payList, znList, stList, munList, profList]) => {
      setCustomer(cust);
      setOrders(ordList);
      setPayments(payList);
      setZones(znList);
      setStates(stList);
      setMunicipalities(munList);
      setProfiles(profList);
    });
  }, [id]);

  useEffect(() => {
    reload();
  }, [reload]);

  const customerOrders = useMemo(
    () =>
      orders
        .filter((o) => o.cliente_id === id && o.deleted_at === null)
        .sort((a, b) => (a.fecha_pedido < b.fecha_pedido ? 1 : -1)),
    [orders, id],
  );

  const customerPayments = useMemo(
    () =>
      payments
        .filter((p) => p.cliente_id === id && p.deleted_at === null)
        .sort((a, b) => (a.fecha_cobro < b.fecha_cobro ? 1 : -1)),
    [payments, id],
  );

  const zone = useMemo(
    () => (customer ? getCustomerZone(customer, zones) : null),
    [customer, zones],
  );
  const fullZonePath = useMemo(
    () => (zone ? formatZonePath(zone, municipalities, states) : ""),
    [zone, municipalities, states],
  );

  const summary = useMemo(
    () => (customer ? summarizeCustomer(id, orders) : null),
    [customer, id, orders],
  );
  const creditScore = useMemo(
    () => (customer ? calculateCreditScore(id, customerOrders) : 0),
    [customer, id, customerOrders],
  );

  const showAmounts = user ? canViewAmounts(user.role) : false;
  const accessAllowed = Boolean(user && customer && canViewCustomer(user.role, user.id, customer));
  const eligibleCollectors = useMemo(
    () => profiles.filter((p) => p.role === "cobrador" || p.role === "supervisor"),
    [profiles],
  );

  async function deleteCustomer(onSuccess: () => void) {
    if (!customer) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await getDataProvider().deleteCliente(customer.id);
      onSuccess();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "No se pudo eliminar el cliente.");
    } finally {
      setDeleting(false);
    }
  }

  return {
    customer,
    cliente: customer,
    customerOrders,
    pedidosCliente: customerOrders,
    customerPayments,
    cobrosCliente: customerPayments,
    zone,
    zona: zone,
    fullZonePath,
    fullLocationPath: fullZonePath,
    rutaCompleta: fullZonePath,
    summary,
    resumen: summary,
    creditScore,
    score: creditScore,
    showAmounts,
    verMontos: showAmounts,
    eligibleCollectors,
    accessAllowed,
    accesoPermitido: accessAllowed,
    deleting,
    eliminando: deleting,
    deleteError,
    errorEliminar: deleteError,
    setDeleteError,
    setErrorEliminar: setDeleteError,
    reload,
    cargar: reload,
    deleteCustomer,
    eliminarCliente: deleteCustomer,
  };
}

export const useClienteDetalle = useCustomerDetail;
