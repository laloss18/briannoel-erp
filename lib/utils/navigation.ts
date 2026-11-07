import type { LucideIcon } from "lucide-react";
import { BarChart3, Home, Menu, Package, Users, Wallet } from "lucide-react";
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
  | "/mas"
  | "/mas/perfil"
  | "/mas/ajustes"
  | "/mas/zonas"
  | "/mas/productos"
  | "/mas/flujo-efectivo"
  | "/mas/nominas"
  | "/stock";

export interface NavItem {
  href: AppRoute;
  label: string;
  icon: LucideIcon;
  roles: readonly Role[];
}

const ALL_ROLES: readonly Role[] = ["promotor", "supervisor", "cobrador", "admin", "owner"];
const PAYMENT_ROLES: readonly Role[] = ["supervisor", "cobrador", "admin", "owner"];

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Inicio", icon: Home, roles: ALL_ROLES },
  { href: "/clientes", label: "Clientes", icon: Users, roles: ALL_ROLES },
  { href: "/pedidos", label: "Pedidos", icon: Package, roles: ALL_ROLES },
  { href: "/cobros", label: "Cobros", icon: Wallet, roles: PAYMENT_ROLES },
  { href: "/kpis", label: "KPIs", icon: BarChart3, roles: ALL_ROLES },
  { href: "/mas", label: "Más", icon: Menu, roles: ALL_ROLES },
];

export function getNavItemsForRole(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function canAccessPaymentsNav(role: Role): boolean {
  return PAYMENT_ROLES.includes(role);
}

export function canAccessKpisNav(role: Role): boolean {
  return ALL_ROLES.includes(role);
}

export const isManagementRole = isCustomerManagementRole;

/**
 * Resolves the hierarchical parent route when pressing the header back button:
 * - Edit form (`/[module]/[id]/editar`) -> Record detail (`/[module]/[id]`)
 * - Creation form (`/[module]/nuevo`) -> Module listing (`/[module]`)
 * - Record detail (`/[module]/[id]`) -> Module listing (`/[module]`)
 * - Secondary sub-routes (`/mas/*`, `/stock`) -> `/mas`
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

  if (pathname.startsWith("/mas/") || pathname === "/mas" || pathname === "/stock") {
    return "/mas";
  }

  const segments = pathname.split("/").filter(Boolean);
  if (segments.length > 1) {
    return "/" + segments.slice(0, -1).join("/");
  }

  return "/";
}

export const getNavigationItemsForRole = getNavItemsForRole;
export const computeBackRoute = resolveBackRoute;
export const navForRole = getNavItemsForRole;
export const puedeVerCobros = canAccessPaymentsNav;
export const puedeVerKpis = canAccessKpisNav;
export const esGestion = isManagementRole;
export const calcularRutaRegreso = resolveBackRoute;
