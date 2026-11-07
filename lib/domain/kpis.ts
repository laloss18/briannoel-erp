import { addDays, daysBetween, subtractDays, toDateOnly } from "@/lib/utils/date";
import {
  computeAgingBuckets,
  computePreventiveAlerts,
  computeSevenDayExpirationProjection,
} from "./kpis/aging";
import { computeCohortKpis, groupSnapshotsByPerson } from "./kpis/bpp";
import {
  buildOrderCohortSnapshot,
  indexActivePaymentsByOrder,
  isDateInRange,
  isDeliveredOrder,
  sumPaymentsUpTo,
} from "./kpis/cohort";
import {
  computeActiveWorkDays,
  computeNewAndReactivatedCustomers,
  computePromoterDefaultRates,
} from "./kpis/executive";
import type {
  AgingBucket,
  AgingSummary,
  BppConfig,
  BppDimension,
  BppMode,
  BppOrderSnapshot,
  BppOrderState,
  BppPersonMetrics,
  CohortKpiSummary,
  CustomerAcquisitionMetrics,
  ExpirationProjectionDay,
  ExpirationProjectionZone,
  PreventiveAlert,
  PromoterDefaultSummary,
  SevenDayExpirationProjection,
} from "./kpis/types";

export {
  buildOrderCohortSnapshot,
  computeActiveWorkDays,
  computeAgingBuckets,
  computeCohortKpis,
  computeNewAndReactivatedCustomers,
  computePreventiveAlerts,
  computePromoterDefaultRates,
  computeSevenDayExpirationProjection,
  groupSnapshotsByPerson,
  indexActivePaymentsByOrder,
  isDateInRange,
  isDeliveredOrder,
  sumPaymentsUpTo,
  toDateOnly,
};

export type {
  AgingBucket,
  AgingSummary,
  BppConfig,
  BppDimension,
  BppMode,
  BppOrderSnapshot,
  BppOrderState,
  BppPersonMetrics,
  CohortKpiSummary,
  CustomerAcquisitionMetrics,
  ExpirationProjectionDay,
  ExpirationProjectionZone,
  PreventiveAlert,
  PromoterDefaultSummary,
  SevenDayExpirationProjection,
};

export const computeBpp = computeCohortKpis;
export const calculateBpp = computeCohortKpis;
export const computeAging = computeAgingBuckets;
export const calculateAging = computeAgingBuckets;
export const computeActiveDays = computeActiveWorkDays;
export const getActiveDays = computeActiveWorkDays;
export const calculateNewAndReactivated = computeNewAndReactivatedCustomers;
export const calculateDefaultByPromoters = computePromoterDefaultRates;
export const calculate7DayExpirationProjection = computeSevenDayExpirationProjection;
export const calculatePreventiveAlerts = computePreventiveAlerts;
export const subtractDaysIso = subtractDays;
export const addDaysIso = addDays;
export const computePromoterDelinquency = computePromoterDefaultRates;
export const compute7DayExpirationForecast = computeSevenDayExpirationProjection;

export type BppModo = BppMode;
export type BppEstado = BppOrderState;
export type BppPedido = BppOrderSnapshot;
export type BppPersona = BppPersonMetrics;
export type BppPerson = BppPersonMetrics;
export type BppResumen = CohortKpiSummary;
export type BppSummary = CohortKpiSummary;
export type AgingResumen = AgingSummary;
export type NuevosReactivados = CustomerAcquisitionMetrics;
export type PromotorMoraResumen = PromoterDefaultSummary;
export type ProyeccionDia = ExpirationProjectionDay;
export type ProyeccionZona = ExpirationProjectionZone;
export type ProyeccionCobranza7Dias = SevenDayExpirationProjection;
export type CollectionProjection7Days = SevenDayExpirationProjection;
export type AlertaPreventiva = PreventiveAlert;

export const soloFecha = toDateOnly;
export const sumarDias = addDays;
export const restarDias = subtractDays;
export const diasEntre = daysBetween;
export const enRango = isDateInRange;
export const calcularBpp = computeCohortKpis;
export const calcularAging = computeAgingBuckets;
export const calcularNuevosReactivados = computeNewAndReactivatedCustomers;
export const diasActivos = computeActiveWorkDays;
export const calcularMoraPorPromotores = computePromoterDefaultRates;
export const calcularProyeccionVencimientos7Dias = computeSevenDayExpirationProjection;
export const calcularAlertasPreventivas = computePreventiveAlerts;
