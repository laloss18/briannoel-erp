"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getDataProvider } from "@/lib/data";
import { buildAppConfig, type AppConfig } from "@/lib/domain/config";
import { summarizeCustomer } from "@/lib/domain/customers";
import {
  calculateOrderTotals,
  type Customer,
  type Municipality,
  type Order,
  type Product,
  type Profile,
  type SaleType,
  type State,
  type Zone,
} from "@/types";

export interface OrderLineDraft {
  id: string;
  productoId: string;
  cantidad: string;
  precioUnitario: string;
}

export function useNewOrder(user: Profile | null) {
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [supervisors, setSupervisors] = useState<Profile[]>([]);
  const [promoters, setPromoters] = useState<Profile[]>([]);
  const [states, setStates] = useState<State[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [creatingNewCustomer, setCreatingNewCustomer] = useState(false);

  const [saleType, setSaleType] = useState<SaleType>("credito");
  const [lines, setLines] = useState<OrderLineDraft[]>([]);
  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [vatPct, setVatPct] = useState("");
  const [supervisorId, setSupervisorId] = useState("");
  const [promoterId, setPromoterId] = useState("");
  const [creditDays, setCreditDays] = useState("15");
  const [discount, setDiscount] = useState("0");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    const provider = getDataProvider();
    Promise.all([
      provider.listClientes(),
      provider.listPedidos(),
      provider.listProfiles("supervisor"),
      provider.listProfiles("promotor"),
      provider.getConfig(),
      provider.listEstados(),
      provider.listMunicipios(),
      provider.listZonas(),
      provider.listProductos(),
    ]).then(([custs, ords, sups, proms, cfgRows, sts, muns, zns, prods]) => {
      if (!active) return;
      const appCfg = buildAppConfig(cfgRows);
      setCustomers(custs);
      setOrders(ords);
      setSupervisors(sups);
      setPromoters(proms);
      if ((user?.role === "owner" || user?.role === "admin") && proms.length > 0) {
        setPromoterId((prev) => prev || proms[0].id);
      }
      setConfig(appCfg);
      setStates(sts);
      setMunicipalities(muns);
      setZones(zns);

      const activeProducts = prods.filter((item) => item.activo);
      setProducts(activeProducts);

      const firstProduct = activeProducts[0];
      const basePrice = firstProduct
        ? saleType === "contado"
          ? firstProduct.precio_base_contado
          : firstProduct.precio_base_credito
        : appCfg.precioUnitarioCredito;

      setLines([
        {
          id: "r-1",
          productoId: firstProduct?.id ?? "",
          cantidad: "1",
          precioUnitario: String(basePrice),
        },
      ]);

      setQuantity("1");
      setUnitPrice(String(basePrice));
      setVatPct(String(appCfg.ivaPct));
      setCreditDays(String(appCfg.plazoCreditoDefault));
      setReady(true);
    }).catch((err) => {
      console.error("useNewOrder error:", err);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const blockedByInactiveCustomer = useMemo(() => {
    if (!customer || customer.activo) return false;
    return summarizeCustomer(customer.id, orders).deudaUsd <= 0;
  }, [customer, orders]);

  function addLine() {
    const nextId = `r-${Date.now()}`;
    const firstProduct = products[0];
    const basePrice = firstProduct
      ? saleType === "contado"
        ? firstProduct.precio_base_contado
        : firstProduct.precio_base_credito
      : 2.0;
    setLines((prev) => [
      ...prev,
      {
        id: nextId,
        productoId: firstProduct?.id ?? "",
        cantidad: "1",
        precioUnitario: String(basePrice),
      },
    ]);
  }

  function removeLine(id: string) {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((line) => line.id !== id));
  }

  function updateLine(id: string, patch: Partial<OrderLineDraft>) {
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== id) return line;
        const updated = { ...line, ...patch };
        if (patch.productoId && patch.productoId !== line.productoId) {
          const product = products.find((p) => p.id === patch.productoId);
          if (product) {
            updated.precioUnitario = String(
              saleType === "contado" ? product.precio_base_contado : product.precio_base_credito,
            );
          }
        }
        return updated;
      }),
    );
  }

  const totals = useMemo(() => {
    let totalQty = 0;
    let linesSubtotal = 0;

    if (lines.length > 0) {
      for (const line of lines) {
        const qty = Number(line.cantidad) || 0;
        const price = Number(line.precioUnitario) || 0;
        totalQty += qty;
        linesSubtotal += qty * price;
      }
    } else {
      totalQty = Number(quantity) || 0;
      linesSubtotal = totalQty * (Number(unitPrice) || 0);
    }

    const averageUnitPrice = totalQty > 0 ? linesSubtotal / totalQty : 0;
    const computed = calculateOrderTotals({
      unitPrice: averageUnitPrice,
      quantity: totalQty,
      discount: Number(discount) || 0,
      vatPct: Number(vatPct) || 0,
      lateFee: 0,
    });
    return {
      ...computed,
      cantidad: totalQty,
      precioUnitario: averageUnitPrice,
    };
  }, [lines, quantity, unitPrice, discount, vatPct]);

  function changeSaleType(nextSaleType: SaleType) {
    setSaleType(nextSaleType);
    setLines((prev) =>
      prev.map((line) => {
        const product = products.find((p) => p.id === line.productoId);
        if (product) {
          return {
            ...line,
            precioUnitario: String(
              nextSaleType === "contado"
                ? product.precio_base_contado
                : product.precio_base_credito,
            ),
          };
        }
        return line;
      }),
    );
    if (config) {
      setUnitPrice(
        String(
          nextSaleType === "contado"
            ? config.precioUnitarioContado
            : config.precioUnitarioCredito,
        ),
      );
    }
  }

  async function saveOrder() {
    if (!user) return;
    const validationErrors: Record<string, string> = {};
    const isManagement = user.role === "owner" || user.role === "admin";

    if (isManagement && !promoterId) {
      validationErrors.captador = "Elige quién captó el pedido.";
    }

    if (!customer) {
      validationErrors.cliente = "Selecciona o registra un cliente.";
    }

    if (blockedByInactiveCustomer) {
      validationErrors.cliente = "El cliente está inactivo y no tiene deudas pendientes.";
    }

    if (lines.length > 0) {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const qty = Number(line.cantidad);
        const price = Number(line.precioUnitario);
        if (!line.productoId) {
          validationErrors[`renglon_${i}_prod`] = "Selecciona un producto.";
        }
        if (!line.cantidad || Number.isNaN(qty) || qty <= 0 || !Number.isInteger(qty)) {
          validationErrors[`renglon_${i}_cant`] = "Cantidad entera mayor a 0.";
        }
        if (!line.precioUnitario || Number.isNaN(price) || price <= 0) {
          validationErrors[`renglon_${i}_precio`] = "Precio mayor a 0.";
        }
      }
    } else {
      const qty = Number(quantity);
      if (!quantity || Number.isNaN(qty) || qty <= 0 || !Number.isInteger(qty)) {
        validationErrors.cantidad = "Ingresa una cantidad entera mayor a 0.";
      }
      const price = Number(unitPrice);
      if (!unitPrice || Number.isNaN(price) || price <= 0) {
        validationErrors.precio = "Ingresa un precio mayor a 0.";
      }
    }

    const parsedVat = Number(vatPct);
    if (Number.isNaN(parsedVat) || parsedVat < 0) {
      validationErrors.ivaPct = "El IVA debe ser 0 o mayor.";
    }

    const parsedCreditDays = Number(creditDays);
    if (
      saleType === "credito" &&
      (Number.isNaN(parsedCreditDays) ||
        parsedCreditDays <= 0 ||
        !Number.isInteger(parsedCreditDays))
    ) {
      validationErrors.diasCredito = "Los días de crédito deben ser un entero mayor a 0.";
    }

    const parsedDiscount = Number(discount);
    if (Number.isNaN(parsedDiscount) || parsedDiscount < 0) {
      validationErrors.descuento = "El descuento no puede ser negativo.";
    }

    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    try {
      const createdOrder = await getDataProvider().createPedido({
        cliente_id: customer!.id,
        cantidad: totals.cantidad,
        tipo_venta: saleType,
        items:
          lines.length > 0
            ? lines.map((line) => ({
                producto_id: line.productoId,
                cantidad: Number(line.cantidad),
                precio_unitario_usd: Number(line.precioUnitario),
              }))
            : undefined,
        precio_unitario_usd: totals.precioUnitario,
        iva_pct: parsedVat,
        dias_credito: saleType === "credito" ? parsedCreditDays : undefined,
        supervisor_id: supervisorId || null,
        promotor_id: isManagement ? promoterId : user.id,
        descuento_usd: parsedDiscount,
      });

      router.push(`/pedidos/${createdOrder.id}`);
    } catch (err) {
      setErrors({
        general: err instanceof Error ? err.message : "Error al guardar el pedido.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const createPromoter = async (name: string): Promise<string> => {
    const provider = getDataProvider();
    const cleanName = name.trim();
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, "");
    const newProfile = await provider.createUsuario({
      nombre: cleanName,
      email: `${slug || "promotor"}-${Date.now().toString().slice(-4)}@briannoel.test`,
      telefono: "+584120000000",
      password: "password123",
      role: "promotor",
    });
    setPromoters((prev) => [...prev, newProfile]);
    setPromoterId(newProfile.id);
    return newProfile.id;
  };

  return {
    ready,
    listo: ready,
    customers,
    clientes: customers,
    orders,
    pedidos: orders,
    supervisors,
    supervisores: supervisors,
    promoters,
    promotores: promoters,
    createPromoter,
    states,
    estados: states,
    municipalities,
    municipios: municipalities,
    zones,
    zonas: zones,
    products,
    productos: products,
    lineItems: lines,
    renglones: lines,
    addLineItem: addLine,
    agregarRenglon: addLine,
    removeLineItem: removeLine,
    eliminarRenglon: removeLine,
    updateLineItem: updateLine,
    actualizarRenglon: updateLine,
    config,
    submitting,
    enviando: submitting,
    customer,
    cliente: customer,
    setCustomer,
    setCliente: setCustomer,
    creatingNewCustomer,
    creandoClienteNuevo: creatingNewCustomer,
    setCreatingNewCustomer,
    setCreandoClienteNuevo: setCreatingNewCustomer,
    saleType,
    tipoVenta: saleType,
    changeSaleType,
    cambiarTipoVenta: changeSaleType,
    quantity,
    cantidad: quantity,
    setQuantity,
    setCantidad: setQuantity,
    unitPrice,
    precio: unitPrice,
    setUnitPrice,
    setPrecio: setUnitPrice,
    vatPct,
    ivaPct: vatPct,
    setVatPct,
    setIvaPct: setVatPct,
    supervisorId,
    setSupervisorId,
    promoterId,
    captadorId: promoterId,
    setPromoterId,
    setCaptadorId: setPromoterId,
    creditDays,
    diasCredito: creditDays,
    setCreditDays,
    setDiasCredito: setCreditDays,
    discount,
    descuento: discount,
    setDiscount,
    setDescuento: setDiscount,
    errors,
    errores: errors,
    blockedByInactive: blockedByInactiveCustomer,
    bloqueadoPorInactivo: blockedByInactiveCustomer,
    totals,
    totales: totals,
    saveOrder,
    guardar: saveOrder,
  };
}

export type LineaRenglon = OrderLineDraft;
export const useNuevoPedido = useNewOrder;
