/**
 * Capa de Dominio (Reglas Puras de Negocio) — Briannoel ERP
 *
 * Centraliza los cálculos financieros, reglas de permisos (RLS-mirror),
 * analítica de cohortes (BPP / Aging / Proyecciones), geografía, stock y tasas.
 */

export * from "@/lib/bancos";
export * from "@/lib/clientes";
export * from "@/lib/cobros";
export * from "@/lib/config";
export * from "@/lib/geo";
export * from "@/lib/kpis";
export * from "@/lib/pedidos";
export * from "@/lib/permisos";
export * from "@/lib/resumen";
export * from "@/lib/score";
export * from "@/lib/stock";
export * from "@/lib/tasa";
