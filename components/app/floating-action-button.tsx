"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  ArrowUpDown,
  BarChart3,
  ChevronRight,
  ClipboardCheck,
  Coins,
  DollarSign,
  FileText,
  MapPin,
  Package,
  PackagePlus,
  Plus,
  Receipt,
  RotateCcw,
  SlidersHorizontal,
  Tag,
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
          colorClass: "bg-primary-soft text-primary",
          href: "/pedidos/nuevo",
        },
        {
          id: "home-nuevo-cliente",
          label: "Nuevo Cliente",
          description: "Registrar punto de venta",
          icon: UserPlus,
          colorClass: "bg-success-soft text-success",
          href: "/clientes/nuevo",
        },
        {
          id: "home-pedidos",
          label: "Mis Pedidos",
          description: "Seguimiento de pedidos",
          icon: Package,
          colorClass: "bg-primary-soft text-primary",
          href: "/pedidos",
        },
        {
          id: "home-clientes",
          label: "Mis Clientes",
          description: "Directorio de comercios",
          icon: Users,
          colorClass: "bg-warning-soft text-warning",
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
          colorClass: "bg-success-soft text-success",
          href: "/cobros",
        },
        {
          id: "home-pedidos-cobrar",
          label: "Cartera Morosa",
          description: "Pedidos por cobrar asignados",
          icon: Package,
          colorClass: "bg-primary-soft text-primary",
          href: "/pedidos",
        },
        {
          id: "home-clientes",
          label: "Clientes Asignados",
          description: "Directorio de contactos",
          icon: Users,
          colorClass: "bg-warning-soft text-warning",
          href: "/clientes",
        },
        {
          id: "home-kpis",
          label: "Mis Metas / KPIs",
          description: "Índice de recaudación",
          icon: BarChart3,
          colorClass: "bg-info-soft text-info",
          href: "/kpis",
        },
      ];
    } else if (user.role === "supervisor") {
      actions = [
        {
          id: "home-nuevo-cliente",
          label: "Nuevo Cliente",
          description: "Registrar punto de venta",
          icon: UserPlus,
          colorClass: "bg-success-soft text-success",
          href: "/clientes/nuevo",
        },
        {
          id: "home-nuevo-pedido",
          label: "Nuevo Pedido",
          description: "Crear venta en ruta",
          icon: Plus,
          colorClass: "bg-primary-soft text-primary",
          href: "/pedidos/nuevo",
        },
        {
          id: "home-evaluar",
          label: "Evaluar Pedidos",
          description: "Aprobar o despachar pedidos",
          icon: ClipboardCheck,
          colorClass: "bg-primary-soft text-primary",
          href: "/pedidos",
        },
        {
          id: "home-stock",
          label: "Stock de Vehículo",
          description: "Carga y descarga en ruta",
          icon: Truck,
          colorClass: "bg-warning-soft text-warning",
          href: "/stock",
        },
        {
          id: "home-cobros",
          label: "Cobros en Ruta",
          description: "Supervisión y recaudación",
          icon: Receipt,
          colorClass: "bg-success-soft text-success",
          href: "/cobros",
        },
        {
          id: "home-kpis",
          label: "KPIs y BPP",
          description: "Rendimiento y cobranza",
          icon: BarChart3,
          colorClass: "bg-info-soft text-info",
          href: "/kpis",
        },
      ];
    } else if (user.role === "almacen") {
      actions = [
        {
          id: "home-almacen-stock",
          label: "Arqueo y Stock",
          description: "Cotejar vehículos y premios",
          icon: Truck,
          colorClass: "bg-primary-soft text-primary",
          href: "/stock",
        },
        {
          id: "home-almacen-premios",
          label: "Catálogo de Premios",
          description: "Gestionar catálogo de premios",
          icon: Package,
          colorClass: "bg-warning-soft text-warning",
          href: "/productos?tab=premios",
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
          colorClass: "bg-primary-soft text-primary",
          href: "/pedidos/nuevo",
        },
        {
          id: "home-nuevo-cobro",
          label: "Registrar Cobro",
          description: "Conciliar o registrar pago",
          icon: Receipt,
          colorClass: "bg-success-soft text-success",
          href: "/cobros",
        },
        {
          id: "home-flujo",
          label: "Flujo de Efectivo",
          description: "Cajas, tesorería y gastos",
          icon: Wallet,
          colorClass: "bg-info-soft text-info",
          href: "/flujo-efectivo",
        },
        {
          id: "home-stock",
          label: "Stock de Vehículos",
          description: "Inventario y transferencias",
          icon: Truck,
          colorClass: "bg-warning-soft text-warning",
          href: "/stock",
        },
      ];
    }
  } else if (pathname === "/pedidos") {
    dialTitle = "Nuevo Pedido";
    actions = [
      {
        id: "nuevo-pedido",
        label: "Nuevo Pedido",
        description: "Crear venta a crédito o contado",
        icon: Plus,
        colorClass: "bg-primary-soft text-primary",
        href: "/pedidos/nuevo",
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
        colorClass: "bg-success-soft text-success",
        href: "/clientes/nuevo",
      },
      {
        id: "traspasar-cartera",
        label: "Traspasar Cartera",
        description: "Reasignar clientes a otro supervisor",
        icon: ArrowLeftRight,
        colorClass: "bg-info-soft text-info",
        eventName: "fab-clientes-action",
        eventDetail: { action: "traspasar-cartera" },
        allowedRoles: ["owner", "admin"],
      },
      {
        id: "zonas",
        label: "Zonas y Territorios",
        description: "Ver o gestionar zonas comerciales",
        icon: MapPin,
        colorClass: "bg-primary-soft text-primary",
        href: "/zonas",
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
        colorClass: "bg-success-soft text-success",
        eventName: "fab-cobros-action",
        eventDetail: { action: "nuevo-cobro" },
      },
      {
        id: "hoja-ruta",
        label: "Hoja de Ruta PDF",
        description: "Imprimir o descargar cartera offline",
        icon: FileText,
        colorClass: "bg-primary-soft text-primary",
        eventName: "fab-cobros-action",
        eventDetail: { action: "hoja-ruta" },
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
        colorClass: "bg-primary-soft text-primary",
        eventName: "fab-stock-action",
        eventDetail: { action: "cargar" },
      },
      {
        id: "descargar-stock",
        label: "Devolución / Merma",
        description: "Descargar unidades o registrar merma",
        icon: RotateCcw,
        colorClass: "bg-warning-soft text-warning",
        eventName: "fab-stock-action",
        eventDetail: { action: "descargar" },
      },
      {
        id: "ajuste-stock",
        label: "Ajuste Manual",
        description: "Corrección o inventario físico",
        icon: Wrench,
        colorClass: "bg-danger-soft text-danger",
        eventName: "fab-stock-action",
        eventDetail: { action: "ajuste" },
        allowedRoles: ["owner", "admin"],
      },
    ];
  } else if (pathname === "/flujo-efectivo") {
    dialTitle = "Acciones de tesorería";
    actions = [
      {
        id: "gasto",
        label: "Registrar Movimiento",
        description: "Egresos operativos, ingresos o reembolsos",
        icon: ArrowUpDown,
        colorClass: "bg-primary-soft text-primary",
        eventName: "fab-cashflow-action",
        eventDetail: { action: "gasto" },
      },
      {
        id: "categorias",
        label: "Categorías",
        description: "Gestionar categorías de egreso e ingreso",
        icon: Tag,
        colorClass: "bg-info-soft text-info",
        eventName: "fab-cashflow-action",
        eventDetail: { action: "categorias" },
        allowedRoles: ["owner", "admin"],
      },
      {
        id: "traspaso",
        label: "Nueva Transferencia",
        description: "Mover fondos entre bóveda, ruta o bancos",
        icon: ArrowLeftRight,
        colorClass: "bg-primary-soft text-primary",
        eventName: "fab-cashflow-action",
        eventDetail: { action: "traspaso" },
        allowedRoles: ["owner", "admin"],
      },
    ];
  } else if (pathname === "/zonas") {
    dialTitle = "Acciones de zonas";
    actions = [
      {
        id: "nueva-zona",
        label: "Nueva Zona",
        description: "Crear zona de entrega o cobro",
        icon: MapPin,
        colorClass: "bg-primary-soft text-primary",
        eventName: "fab-zonas-action",
        eventDetail: { action: "nueva-zona" },
        allowedRoles: ["owner", "admin"],
      },
    ];
  } else if (pathname === "/nominas") {
    dialTitle = "Acciones de nómina";
    actions = [
      {
        id: "pago-nomina",
        label: "Nuevo Pago",
        description: "Crear ciclo de nómina del equipo",
        icon: DollarSign,
        colorClass: "bg-success-soft text-success",
        eventName: "fab-payroll-action",
        eventDetail: { action: "nuevo-ciclo" },
        allowedRoles: ["owner", "admin"],
      },
      {
        id: "adelanto",
        label: "Nuevo Anticipo",
        description: "Solicitar o registrar adelanto de sueldo",
        icon: Coins,
        colorClass: "bg-warning-soft text-warning",
        eventName: "fab-payroll-action",
        eventDetail: { action: "adelanto" },
        allowedRoles: ["owner", "admin", "supervisor", "promotor", "cobrador"],
      },
      {
        id: "configuracion",
        label: "Configurar Sueldos",
        description: "Bases salariales y comisiones",
        icon: SlidersHorizontal,
        colorClass: "bg-primary-soft text-primary",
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
          className="fixed inset-0 z-40 bg-foreground/45 backdrop-blur-md animate-in fade-in duration-200 lg:hidden"
          onClick={() => setSpeedDialOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Elevated Rial-style Action Card */}
      {speedDialOpen && (
        <div
          className="fixed bottom-24 right-5 z-50 flex flex-col w-[86vw] max-w-xs rounded-3xl bg-surface border border-border shadow-float p-2 origin-bottom-right animate-in slide-in-from-bottom-4 zoom-in-95 duration-150 ease-out lg:hidden divide-y divide-border/40"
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
                className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl p-2.5 text-left hover:bg-surface-muted active:scale-[0.98] transition-all cursor-pointer"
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
        onClick={() => {
          if (filteredActions.length === 1 && filteredActions[0].href) {
            handleActionClick(filteredActions[0]);
          } else {
            setSpeedDialOpen((prev) => !prev);
          }
        }}
        className={cn(
          "fixed bottom-6 right-5 flex h-14 w-14 items-center justify-center rounded-2xl shadow-float ring-4 ring-background/80 transition-all duration-200 active:scale-95 cursor-pointer lg:hidden",
          speedDialOpen
            ? "z-50 bg-foreground text-surface"
            : "z-40 bg-primary text-primary-foreground",
        )}
        aria-label={speedDialOpen ? "Cerrar menú rápido" : dialTitle}
      >
        <Plus
          className={cn(
            "h-6 w-6 stroke-[2.5] transition-transform duration-200",
            speedDialOpen && "rotate-45",
          )}
          aria-hidden
        />
      </button>
    </>
  );
}
