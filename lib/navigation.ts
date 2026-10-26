import type { LucideIcon } from "lucide-react";
import { BarChart3, Home, Menu, Package, Users, Wallet } from "lucide-react";
import { esGestionClientes } from "@/lib/permisos";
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
  | "/stock";

export interface NavItem {
  href: AppRoute;
  label: string;
  icon: LucideIcon;
  roles: readonly Role[];
}

const TODOS: readonly Role[] = ["promotor", "supervisor", "cobrador", "admin", "owner"];
const CON_COBROS: readonly Role[] = ["supervisor", "cobrador", "admin", "owner"];

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Inicio", icon: Home, roles: TODOS },
  { href: "/clientes", label: "Clientes", icon: Users, roles: TODOS },
  { href: "/pedidos", label: "Pedidos", icon: Package, roles: TODOS },
  { href: "/cobros", label: "Cobros", icon: Wallet, roles: CON_COBROS },
  { href: "/kpis", label: "KPIs", icon: BarChart3, roles: TODOS },
  { href: "/mas", label: "Más", icon: Menu, roles: TODOS },
];

export function navForRole(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function puedeVerCobros(role: Role): boolean {
  return CON_COBROS.includes(role);
}

export function puedeVerKpis(role: Role): boolean {
  return TODOS.includes(role);
}

export const esGestion = esGestionClientes;
