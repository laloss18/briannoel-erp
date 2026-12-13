import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Coins,
  Home,
  Landmark,
  MapPin,
  Package,
  PackageOpen,
  Settings,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { isCustomerManagementRole } from "@/lib/domain/permissions";
import type { Role } from "@/types";

export type AppRoute =
  | "/"
  | "/login"
  | "/clientes"
  | "/clientes/nuevo"
  | "/pedidos"
  | "/pedidos/nuevo"
  | "/cobros"
  | "/kpis"
  | "/stock"
  | "/perfil"
  | "/ajustes"
  | "/zonas"
  | "/productos"
  | "/usuarios"
  | "/flujo-efectivo"
  | "/nominas";

export interface NavItem {
  href: AppRoute;
  label: string;
  icon: LucideIcon;
  roles?: readonly Role[];
}

export interface NavGroup {
  title: string;
  items: readonly NavItem[];
}

const ALL_ROLES: readonly Role[] = ["promotor", "supervisor", "cobrador", "admin", "owner"];
const PAYMENT_ROLES: readonly Role[] = ["supervisor", "cobrador", "admin", "owner"];
const WAREHOUSE_ROLES: readonly Role[] = ["almacen"];

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Inicio", icon: Home, roles: ALL_ROLES },
  { href: "/stock", label: "Almacén", icon: Package, roles: WAREHOUSE_ROLES },
  { href: "/clientes", label: "Clientes", icon: Users, roles: ALL_ROLES },
  { href: "/pedidos", label: "Pedidos", icon: Package, roles: ALL_ROLES },
  { href: "/cobros", label: "Cobros", icon: Wallet, roles: PAYMENT_ROLES },
  { href: "/kpis", label: "KPIs", icon: BarChart3, roles: ALL_ROLES },
];

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    title: "Operaciones de Ruta",
    items: [
      { href: "/", label: "Inicio", icon: Home, roles: ALL_ROLES },
      { href: "/pedidos", label: "Pedidos", icon: Package, roles: ALL_ROLES },
      { href: "/clientes", label: "Clientes", icon: Users, roles: ALL_ROLES },
      { href: "/cobros", label: "Cobros y Caja", icon: Wallet, roles: PAYMENT_ROLES },
    ],
  },
  {
    title: "Tesorería & Logística",
    items: [
      { href: "/flujo-efectivo", label: "Flujo de Efectivo", icon: Landmark, roles: ["supervisor", "admin", "owner"] },
      { href: "/nominas", label: "Nóminas e Incentivos", icon: Coins, roles: ["supervisor", "admin", "owner"] },
      { href: "/stock", label: "Stock del Vehículo", icon: PackageOpen, roles: ["supervisor", "almacen", "admin", "owner"] },
    ],
  },
  {
    title: "Gestión & Catálogos",
    items: [
      { href: "/kpis", label: "Indicadores (KPIs)", icon: BarChart3, roles: ALL_ROLES },
      { href: "/productos", label: "Catálogo", icon: Package, roles: ["supervisor", "almacen", "admin", "owner"] },
      { href: "/zonas", label: "Gestión de Zonas", icon: MapPin, roles: ["supervisor", "admin", "owner"] },
      { href: "/usuarios", label: "Usuarios y accesos", icon: UserCog, roles: ["owner", "admin"] },
    ],
  },
  {
    title: "Sistema",
    items: [
      { href: "/ajustes", label: "Ajustes", icon: Settings },
    ],
  },
];

export function getNavItemsForRole(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(role));
}

export function getNavGroupsForRole(role: Role): { title: string; items: NavItem[] }[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.roles || item.roles.includes(role)),
  })).filter((group) => group.items.length > 0);
}

export function canAccessPaymentsNav(role: Role): boolean {
  return PAYMENT_ROLES.includes(role);
}

export function canAccessKpisNav(role: Role): boolean {
  return ALL_ROLES.includes(role);
}

export const isManagementRole = isCustomerManagementRole;

const ROOT_MODULES = new Set([
  "/stock",
  "/productos",
  "/zonas",
  "/usuarios",
  "/flujo-efectivo",
  "/nominas",
  "/ajustes",
  "/perfil",
]);

/**
 * Resolves the hierarchical parent route when pressing the header back button:
 * - Edit form (`/[module]/[id]/editar`) -> Record detail (`/[module]/[id]`)
 * - Creation form (`/[module]/nuevo`) -> Module listing (`/[module]`)
 * - Record detail (`/[module]/[id]`) -> Module listing (`/[module]`)
 * - Root modules & legacy `/mas/*` routes -> `/`
 * - Fallback -> Previous path segment or `/`
 */
export function resolveBackRoute(pathname: string): string {
  const editMatch = pathname.match(/^(\/(?:pedidos|clientes)\/[^/]+)\/editar\/?$/);
  if (editMatch) {
    return editMatch[1];
  }

  const createMatch = pathname.match(/^(\/(?:pedidos|clientes))\/nuevo\/?$/);
  if (createMatch) {
    return createMatch[1];
  }

  const detailMatch = pathname.match(/^(\/(?:pedidos|clientes))\/[^/]+\/?$/);
  if (detailMatch) {
    return detailMatch[1];
  }

  if (pathname.startsWith("/mas/") || pathname === "/mas" || ROOT_MODULES.has(pathname)) {
    return "/";
  }

  const segments = pathname.split("/").filter(Boolean);
  if (segments.length > 1) {
    return "/" + segments.slice(0, -1).join("/");
  }

  return "/";
}

const ROUTE_TITLES: Record<string, string> = {
  "/": "Inicio",
  "/pedidos": "Pedidos",
  "/pedidos/nuevo": "Nuevo pedido",
  "/cobros": "Cobros y Caja",
  "/clientes": "Clientes",
  "/clientes/nuevo": "Nuevo cliente",
  "/kpis": "Indicadores (KPIs)",
  "/stock": "Stock del Vehículo",
  "/flujo-efectivo": "Flujo de Efectivo",
  "/nominas": "Nóminas e Incentivos",
  "/productos": "Catálogo",
  "/zonas": "Gestión de Zonas",
  "/usuarios": "Usuarios y accesos",
  "/ajustes": "Ajustes",
  "/perfil": "Mi Perfil",
};

/**
 * Resolves a concise Spanish title for the active route to display in the top bar.
 */
export function getRouteTitle(pathname: string): string {
  const normalized = pathname !== "/" && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  if (ROUTE_TITLES[normalized]) {
    return ROUTE_TITLES[normalized];
  }
  if (/^\/pedidos\/[^/]+\/editar$/.test(normalized)) return "Editar pedido";
  if (/^\/pedidos\/[^/]+$/.test(normalized)) return "Detalle de pedido";
  if (/^\/clientes\/[^/]+\/editar$/.test(normalized)) return "Editar cliente";
  if (/^\/clientes\/[^/]+$/.test(normalized)) return "Detalle de cliente";
  return "Briannoel";
}
