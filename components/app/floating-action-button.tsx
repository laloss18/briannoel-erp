"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  ChevronRight,
  ClipboardCheck,
  Coins,
  DollarSign,
  FileText,
  Filter,
  Lock,
  MapPin,
  MinusCircle,
  Package,
  PackagePlus,
  Plus,
  Receipt,
  RotateCcw,
  SlidersHorizontal,
  Truck,
  UserPlus,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useSession } from "@/lib/session/session-provider";
import { cn } from "@/lib/utils/cn";
import type { Role } from "@/types";

interface ActionItem {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  href?: string;
  eventName?: string;
  eventDetail?: Record<string, unknown>;
  allowedRoles?: Role[];
}

function subscribeDialogs(callback: () => void) {
  if (typeof document === "undefined") return () => {};
  const observer = new MutationObserver(callback);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["role", "aria-modal", "style"],
  });
  return () => observer.disconnect();
}

function getDialogSnapshot(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(document.querySelector('[role="dialog"]'));
}

function getServerSnapshot(): boolean {
  return false;
}

export function FloatingActionButton() {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useSession();
  const [speedDialOpen, setSpeedDialOpen] = useState(false);
  const hasOpenDialog = useSyncExternalStore(
    subscribeDialogs,
    getDialogSnapshot,
    getServerSnapshot,
  );

  // Close speed dial on Escape key
  useEffect(() => {
    if (!speedDialOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSpeedDialOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [speedDialOpen]);

  if (!user || hasOpenDialog) return null;

  // Hide FAB on form/creation pages and login
  if (
    pathname.endsWith("/nuevo") ||
    pathname.includes("/editar") ||
    pathname === "/login"
  ) {
    return null;
  }

  // Define contextual speed dial actions per route
  let actions: ActionItem[] = [];
  let dialTitle = "Acciones rápidas";

  if (pathname === "/") {
    dialTitle = "Acciones principales";
    if (user.role === "promotor") {
      actions = [
        {
          id: "home-nuevo-pedido",
          label: "Nuevo Pedido",
          description: "Crear venta en ruta",
          icon: Plus,
          colorClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
          href: "/pedidos/nuevo",
        },
        {
          id: "home-nuevo-cliente",
          label: "Nuevo Cliente",
          description: "Registrar punto de venta",
          icon: UserPlus,
          colorClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
          href: "/clientes/nuevo",
        },
        {
          id: "home-pedidos",
          label: "Mis Pedidos",
          description: "Seguimiento de pedidos",
          icon: Package,
          colorClass: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
          href: "/pedidos",
        },
        {
          id: "home-clientes",
          label: "Mis Clientes",
          description: "Directorio de comercios",
          icon: Users,
          colorClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
          href: "/clientes",
        },
      ];
    } else if (user.role === "cobrador") {
      actions = [
        {
          id: "home-cobro",
          label: "Registrar Cobro",
          description: "Cobrar factura de cliente",
          icon: Receipt,
          colorClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
          href: "/cobros",
        },
        {
          id: "home-pedidos-cobrar",
          label: "Cartera Morosa",
          description: "Pedidos por cobrar asignados",
          icon: Package,
          colorClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
          href: "/pedidos",
        },
        {
          id: "home-clientes",
          label: "Clientes Asignados",
          description: "Directorio de contactos",
          icon: Users,
          colorClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
          href: "/clientes",
        },
        {
          id: "home-kpis",
          label: "Mis Metas / KPIs",
          description: "Índice de recaudación",
          icon: BarChart3,
          colorClass: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
          href: "/kpis",
        },
      ];
    } else if (user.role === "supervisor") {
      actions = [
        {
          id: "home-evaluar",
          label: "Evaluar Pedidos",
          description: "Aprobar o despachar pedidos",
          icon: ClipboardCheck,
          colorClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
          href: "/pedidos",
        },
        {
          id: "home-stock",
          label: "Stock de Vehículo",
          description: "Carga y descarga en ruta",
          icon: Truck,
          colorClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
          href: "/stock",
        },
        {
          id: "home-cobros",
          label: "Cobros en Ruta",
          description: "Supervisión y recaudación",
          icon: Receipt,
          colorClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
          href: "/cobros",
        },
        {
          id: "home-kpis",
          label: "KPIs y BPP",
          description: "Rendimiento y cobranza",
          icon: BarChart3,
          colorClass: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
          href: "/kpis",
        },
      ];
    } else {
      // owner and admin
      actions = [
        {
          id: "home-nuevo-pedido",
          label: "Nuevo Pedido",
          description: "Crear venta a crédito o contado",
          icon: Plus,
          colorClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
          href: "/pedidos/nuevo",
        },
        {
          id: "home-nuevo-cobro",
          label: "Registrar Cobro",
          description: "Conciliar o registrar pago",
          icon: Receipt,
          colorClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
          href: "/cobros",
        },
        {
          id: "home-flujo",
          label: "Flujo de Efectivo",
          description: "Cajas, tesorería y gastos",
          icon: Wallet,
          colorClass: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
          href: "/mas/flujo-efectivo",
        },
        {
          id: "home-stock",
          label: "Stock de Vehículos",
          description: "Inventario y transferencias",
          icon: Truck,
          colorClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
          href: "/stock",
        },
      ];
    }
  } else if (pathname === "/pedidos") {
    dialTitle = "Acciones de pedidos";
    actions = [
      {
        id: "nuevo-pedido",
        label: "Nuevo Pedido",
        description: "Crear venta a crédito o contado",
        icon: Plus,
        colorClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
        href: "/pedidos/nuevo",
      },
      {
        id: "filtros",
        label: "Filtrar Cartera",
        description: "Búsqueda avanzada por fecha o estado",
        icon: Filter,
        colorClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
        eventName: "fab-orders-action",
        eventDetail: { action: "filtros" },
      },
    ];
  } else if (pathname === "/clientes") {
    dialTitle = "Acciones de clientes";
    actions = [
      {
        id: "nuevo-cliente",
        label: "Nuevo Cliente",
        description: "Registrar punto de venta en ruta",
        icon: UserPlus,
        colorClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        href: "/clientes/nuevo",
      },
      {
        id: "zonas",
        label: "Zonas y Territorios",
        description: "Ver o gestionar zonas comerciales",
        icon: MapPin,
        colorClass: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
        href: "/mas/zonas",
      },
    ];
  } else if (pathname === "/cobros") {
    dialTitle = "Acciones de cobros";
    actions = [
      {
        id: "nuevo-cobro",
        label: "Registrar Cobro",
        description: "Abonar o liquidar deuda de cliente",
        icon: Receipt,
        colorClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        eventName: "fab-cobros-action",
        eventDetail: { action: "nuevo-cobro" },
      },
      {
        id: "hoja-ruta",
        label: "Hoja de Ruta PDF",
        description: "Imprimir o descargar cartera offline",
        icon: FileText,
        colorClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
        eventName: "fab-cobros-action",
        eventDetail: { action: "hoja-ruta" },
      },
      {
        id: "cierre-caja",
        label: "Cierre y Conciliación",
        description: "Arqueo de caja y lote de cobros",
        icon: Lock,
        colorClass: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
        eventName: "fab-cobros-action",
        eventDetail: { action: "cierre-caja" },
        allowedRoles: ["owner", "admin", "supervisor"],
      },
    ];
  } else if (pathname === "/stock") {
    dialTitle = "Acciones de stock";
    actions = [
      {
        id: "cargar-stock",
        label: "Cargar Stock",
        description: "Abastecer vehículo con galletas",
        icon: PackagePlus,
        colorClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
        eventName: "fab-stock-action",
        eventDetail: { action: "cargar" },
      },
      {
        id: "descargar-stock",
        label: "Devolución / Merma",
        description: "Descargar unidades o registrar merma",
        icon: RotateCcw,
        colorClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
        eventName: "fab-stock-action",
        eventDetail: { action: "descargar" },
      },
      {
        id: "ajuste-stock",
        label: "Ajuste Manual",
        description: "Corrección o inventario físico",
        icon: Wrench,
        colorClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
        eventName: "fab-stock-action",
        eventDetail: { action: "ajuste" },
        allowedRoles: ["owner", "admin"],
      },
    ];
  } else if (pathname === "/mas/flujo-efectivo") {
    dialTitle = "Acciones de tesorería";
    actions = [
      {
        id: "gasto",
        label: "Registrar Gasto",
        description: "Combustible, viáticos, repuestos o compras",
        icon: MinusCircle,
        colorClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
        eventName: "fab-cashflow-action",
        eventDetail: { action: "gasto" },
      },
      {
        id: "traspaso",
        label: "Nueva Transferencia",
        description: "Mover fondos entre bóveda, ruta o bancos",
        icon: ArrowLeftRight,
        colorClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
        eventName: "fab-cashflow-action",
        eventDetail: { action: "traspaso" },
        allowedRoles: ["owner", "admin"],
      },
      {
        id: "factura",
        label: "Nueva Factura",
        description: "Registrar compra a crédito o contado",
        icon: Receipt,
        colorClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
        eventName: "fab-cashflow-action",
        eventDetail: { action: "factura" },
      },
      {
        id: "reembolso",
        label: "Reembolso",
        description: "Devolución a clientes o ajustes",
        icon: RotateCcw,
        colorClass: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
        eventName: "fab-cashflow-action",
        eventDetail: { action: "reembolso" },
      },
    ];
  } else if (pathname === "/mas/nominas") {
    dialTitle = "Acciones de nómina";
    actions = [
      {
        id: "pago-nomina",
        label: "Pagar Nómina",
        description: "Abrir ciclo y liquidar comisiones",
        icon: DollarSign,
        colorClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        eventName: "fab-payroll-action",
        eventDetail: { action: "nuevo-ciclo" },
        allowedRoles: ["owner", "admin"],
      },
      {
        id: "adelanto",
        label: "Adelanto / Préstamo",
        description: "Anticipo de sueldo a empleado",
        icon: Coins,
        colorClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
        eventName: "fab-payroll-action",
        eventDetail: { action: "adelanto" },
        allowedRoles: ["owner", "admin"],
      },
      {
        id: "configuracion",
        label: "Tabuladores y Reglas",
        description: "Comisiones y bases salariales",
        icon: SlidersHorizontal,
        colorClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
        eventName: "fab-payroll-action",
        eventDetail: { action: "configuracion" },
        allowedRoles: ["owner", "admin"],
      },
    ];
  }

  // Filter actions by user role
  const filteredActions = actions.filter(
    (item) => !item.allowedRoles || item.allowedRoles.includes(user.role),
  );

  if (filteredActions.length === 0) return null;

  const handleActionClick = (item: ActionItem) => {
    setSpeedDialOpen(false);
    if (item.href) {
      router.push(item.href);
    } else if (item.eventName) {
      window.dispatchEvent(
        new CustomEvent(item.eventName, { detail: item.eventDetail || {} }),
      );
    }
  };

  return (
    <>
      {/* Fullscreen Backdrop Blur */}
      {speedDialOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-md animate-in fade-in duration-200 md:hidden"
          onClick={() => setSpeedDialOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Elevated Rial-style Action Card */}
      {speedDialOpen && (
        <div
          className="fixed bottom-23 right-5 z-50 flex flex-col w-[86vw] max-w-xs rounded-3xl bg-surface border border-border/80 shadow-2xl p-2 animate-in slide-in-from-bottom-4 zoom-in-95 duration-200 md:hidden divide-y divide-border/40"
          role="menu"
          aria-label={dialTitle}
        >
          {filteredActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleActionClick(item)}
                className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left hover:bg-surface-muted active:scale-[0.98] transition-all cursor-pointer"
              >
                <div
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl",
                    item.colorClass,
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-foreground">{item.label}</p>
                  <p className="text-xs text-muted truncate">
                    {item.description}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted/60 shrink-0" />
              </button>
            );
          })}
        </div>
      )}

      {/* Floating Action Button */}
      <button
        type="button"
        onClick={() => setSpeedDialOpen((prev) => !prev)}
        className={cn(
          "fixed bottom-6 right-5 flex h-14 w-14 items-center justify-center rounded-2xl shadow-float ring-4 ring-background/80 transition-all duration-200 active:scale-95 cursor-pointer md:hidden",
          speedDialOpen
            ? "z-50 bg-foreground text-surface rotate-45"
            : "z-40 bg-primary text-primary-foreground",
        )}
        aria-label={speedDialOpen ? "Cerrar menú rápido" : dialTitle}
      >
        <Plus className="h-6 w-6 stroke-[2.5]" aria-hidden />
      </button>
    </>
  );
}
