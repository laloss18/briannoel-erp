import type {
  Cliente,
  Cobro,
  Configuracion,
  Devolucion,
  Estado,
  EstadoPedido,
  KpiDiario,
  Municipio,
  Nomina,
  Pedido,
  PedidoHistorial,
  Profile,
  Recompensa,
  Role,
  StockVehiculo,
  TasaCambio,
  TipoVenta,
  VisitaProgramada,
  Zona,
} from "@/types";
import { PRODUCTO, calcularTotalesPedido, redondear2 } from "@/types";

function iso(daysAgo: number, hour = 10, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function plusDays(dateIso: string, days: number): string {
  const d = new Date(dateIso);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

// Generador determinista LCG para no tener variaciones entre builds
function createRng(seed = 42) {
  let s = seed;
  return function () {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export const profiles: Profile[] = [
  { id: "00000000-0000-4000-8000-0000000000f1", role: "owner", name: "María Pérez", phone: "+584121112233", email: "maria.perez@briannoel.com", created_at: iso(200), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000f2", role: "admin", name: "Carlos Rodríguez", phone: "+584143334455", email: "carlos.rodriguez@briannoel.com", created_at: iso(200), updated_at: iso(20) },
  // Supervisores (4)
  { id: "00000000-0000-4000-8000-0000000000f3", role: "supervisor", name: "José García", phone: "+584245556677", email: "jose.garcia@briannoel.com", created_at: iso(200), updated_at: iso(5) },
  { id: "00000000-0000-4000-8000-0000000000f8", role: "supervisor", name: "Rafael Mendoza", phone: "+584126665544", email: "rafael.mendoza@briannoel.com", created_at: iso(200), updated_at: iso(6) },
  { id: "00000000-0000-4000-8000-0000000000s3", role: "supervisor", name: "Eduardo Blanco", phone: "+584147778811", email: "eduardo.blanco@briannoel.com", created_at: iso(200), updated_at: iso(5) },
  { id: "00000000-0000-4000-8000-0000000000s4", role: "supervisor", name: "Fernando Ruiz", phone: "+584248889922", email: "fernando.ruiz@briannoel.com", created_at: iso(200), updated_at: iso(5) },
  // Cobradores (6)
  { id: "00000000-0000-4000-8000-0000000000f4", role: "cobrador", name: "Luis Hernández", phone: "+584157778899", email: "luis.hernandez@briannoel.com", created_at: iso(200), updated_at: iso(3) },
  { id: "00000000-0000-4000-8000-0000000000f6", role: "cobrador", name: "Pedro Ramírez", phone: "+584148880022", email: "pedro.ramirez@briannoel.com", created_at: iso(200), updated_at: iso(2) },
  { id: "00000000-0000-4000-8000-0000000000c3", role: "cobrador", name: "Andrés Silva", phone: "+584163334411", email: "andres.silva@briannoel.com", created_at: iso(200), updated_at: iso(3) },
  { id: "00000000-0000-4000-8000-0000000000c4", role: "cobrador", name: "Héctor Morales", phone: "+584124445522", email: "hector.morales@briannoel.com", created_at: iso(200), updated_at: iso(3) },
  { id: "00000000-0000-4000-8000-0000000000c5", role: "cobrador", name: "Martín Castro", phone: "+584245556633", email: "martin.castro@briannoel.com", created_at: iso(200), updated_at: iso(3) },
  { id: "00000000-0000-4000-8000-0000000000c6", role: "cobrador", name: "Oscar Romero", phone: "+584146667744", email: "oscar.romero@briannoel.com", created_at: iso(200), updated_at: iso(3) },
  // Promotores (15)
  { id: "00000000-0000-4000-8000-0000000000f5", role: "promotor", name: "Ana López", phone: "+584169990011", email: "ana.lopez@briannoel.com", created_at: iso(200), updated_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000f7", role: "promotor", name: "Gabriela Díaz", phone: "+584127770033", email: "gabriela.diaz@briannoel.com", created_at: iso(200), updated_at: iso(4) },
  { id: "00000000-0000-4000-8000-0000000000p3", role: "promotor", name: "Carmen Vargas", phone: "+584141110055", email: "carmen.vargas@briannoel.com", created_at: iso(200), updated_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000p4", role: "promotor", name: "Daniela Rivas", phone: "+584122220066", email: "daniela.rivas@briannoel.com", created_at: iso(200), updated_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000p5", role: "promotor", name: "Elena Navarro", phone: "+584163330077", email: "elena.navarro@briannoel.com", created_at: iso(200), updated_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000p6", role: "promotor", name: "Fabiola Ortiz", phone: "+584244440088", email: "fabiola.ortiz@briannoel.com", created_at: iso(200), updated_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000p7", role: "promotor", name: "Gloria Medina", phone: "+584145550099", email: "gloria.medina@briannoel.com", created_at: iso(200), updated_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000p8", role: "promotor", name: "Isabel Torres", phone: "+584126660100", email: "isabel.torres@briannoel.com", created_at: iso(200), updated_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000p9", role: "promotor", name: "Julia Paredes", phone: "+584167770111", email: "julia.paredes@briannoel.com", created_at: iso(200), updated_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000pa", role: "promotor", name: "Karla Sucre", phone: "+584248880122", email: "karla.sucre@briannoel.com", created_at: iso(200), updated_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000pb", role: "promotor", name: "Lorena Flores", phone: "+584149990133", email: "lorena.flores@briannoel.com", created_at: iso(200), updated_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000pc", role: "promotor", name: "Manuel Soto", phone: "+584120000144", email: "manuel.soto@briannoel.com", created_at: iso(200), updated_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000pd", role: "promotor", name: "Néstor Gil", phone: "+584161110155", email: "nestor.gil@briannoel.com", created_at: iso(200), updated_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000pe", role: "promotor", name: "Patricia Lara", phone: "+584242220166", email: "patricia.lara@briannoel.com", created_at: iso(200), updated_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000pf", role: "promotor", name: "Ricardo Marcano", phone: "+584143330177", email: "ricardo.marcano@briannoel.com", created_at: iso(200), updated_at: iso(1) },
];

const OWNER = profiles[0].id;
const ADMIN = profiles[1].id;
const SUPERVISOR1 = profiles[2].id;
const SUPERVISOR2 = profiles[3].id;
const SUPERVISOR3 = profiles[4].id;
const SUPERVISOR4 = profiles[5].id;
const COBRADOR1 = profiles[6].id;
const COBRADOR2 = profiles[7].id;
const COBRADOR3 = profiles[8].id;
const COBRADOR4 = profiles[9].id;
const COBRADOR5 = profiles[10].id;
const COBRADOR6 = profiles[11].id;
const PROMOTOR1 = profiles[12].id;
const PROMOTOR2 = profiles[13].id;

export const estados: Estado[] = [
  { id: "00000000-0000-4000-8000-0000000000e1", nombre: "Carabobo", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000e2", nombre: "Aragua", created_at: iso(250), updated_at: iso(250) },
];

export const municipios: Municipio[] = [
  // Carabobo
  { id: "00000000-0000-4000-8000-0000000000m1", estado_id: estados[0].id, nombre: "Valencia", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000m2", estado_id: estados[0].id, nombre: "Naguanagua", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000m3", estado_id: estados[0].id, nombre: "San Diego", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000m6", estado_id: estados[0].id, nombre: "Bejuma", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000m7", estado_id: estados[0].id, nombre: "Carlos Arvelo (Güigüe)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000m8", estado_id: estados[0].id, nombre: "Diego Ibarra (Mariara)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000m9", estado_id: estados[0].id, nombre: "Guacara", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000ma1", estado_id: estados[0].id, nombre: "Juan José Mora (Morón)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000ma2", estado_id: estados[0].id, nombre: "Libertador (Tocuyito)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000ma3", estado_id: estados[0].id, nombre: "Los Guayos", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000ma4", estado_id: estados[0].id, nombre: "Miranda", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000ma5", estado_id: estados[0].id, nombre: "Montalbán", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000ma6", estado_id: estados[0].id, nombre: "Puerto Cabello", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000ma7", estado_id: estados[0].id, nombre: "San Joaquín", created_at: iso(250), updated_at: iso(250) },
  // Aragua
  { id: "00000000-0000-4000-8000-0000000000m4", estado_id: estados[1].id, nombre: "Girardot (Maracay)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000m5", estado_id: estados[1].id, nombre: "Santiago Mariño (Turmero)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000ma8", estado_id: estados[1].id, nombre: "Bolívar (San Mateo)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000ma9", estado_id: estados[1].id, nombre: "Camatagua", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mb1", estado_id: estados[1].id, nombre: "Francisco Linares Alcántara (Santa Rita)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mb2", estado_id: estados[1].id, nombre: "José Ángel Lamas (Santa Cruz)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mb3", estado_id: estados[1].id, nombre: "José Félix Ribas (La Victoria)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mb4", estado_id: estados[1].id, nombre: "José Rafael Revenga (El Consejo)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mb5", estado_id: estados[1].id, nombre: "Libertador (Palo Negro)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mb6", estado_id: estados[1].id, nombre: "Mario Briceño Iragorry (El Limón)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mb7", estado_id: estados[1].id, nombre: "Ocumare de la Costa de Oro", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mb8", estado_id: estados[1].id, nombre: "San Casimiro", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mb9", estado_id: estados[1].id, nombre: "San Sebastián", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mc1", estado_id: estados[1].id, nombre: "Santos Michelena (Las Tejerías)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mc2", estado_id: estados[1].id, nombre: "Sucre (Cagua)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mc3", estado_id: estados[1].id, nombre: "Tovar (Colonia Tovar)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mc4", estado_id: estados[1].id, nombre: "Urdaneta (Barbacoas)", created_at: iso(250), updated_at: iso(250) },
  { id: "00000000-0000-4000-8000-0000000000mc5", estado_id: estados[1].id, nombre: "Zamora (Villa de Cura)", created_at: iso(250), updated_at: iso(250) },
];

// 44 Zonas: 22 Carabobo + 22 Aragua (>20 por cada estado geográfico)
export const zonas: Zona[] = [
  // Carabobo (22 zonas)
  { id: "00000000-0000-4000-8000-0000000000z1", municipio_id: "00000000-0000-4000-8000-0000000000m1", nombre: "Valencia Centro", descripcion: "Casco central y comercial de Valencia", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z3", municipio_id: "00000000-0000-4000-8000-0000000000m2", nombre: "Naguanagua", descripcion: "Zona comercial de Naguanagua", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z4", municipio_id: "00000000-0000-4000-8000-0000000000m1", nombre: "Valencia Norte", descripcion: "Sector Los Nísperos y Cuatro Avenidas", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z5", municipio_id: "00000000-0000-4000-8000-0000000000m1", nombre: "Prebo", descripcion: "Urbanización Prebo I y II", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z6", municipio_id: "00000000-0000-4000-8000-0000000000m1", nombre: "El Viñedo", descripcion: "Corredor comercial El Viñedo", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z7", municipio_id: "00000000-0000-4000-8000-0000000000m1", nombre: "San Blas", descripcion: "Casco histórico y bodegas de San Blas", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z8", municipio_id: "00000000-0000-4000-8000-0000000000m1", nombre: "Los Sauces", descripcion: "Av. Bolívar Norte y alrededores", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z9", municipio_id: "00000000-0000-4000-8000-0000000000m1", nombre: "La Candelaria", descripcion: "Sector sur comercial La Candelaria", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z10", municipio_id: "00000000-0000-4000-8000-0000000000m1", nombre: "La Isabelica", descripcion: "Urbanización La Isabelica", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z11", municipio_id: "00000000-0000-4000-8000-0000000000m2", nombre: "Naguanagua Centro", descripcion: "Plaza Bolívar y casco de Naguanagua", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z12", municipio_id: "00000000-0000-4000-8000-0000000000m2", nombre: "La Granja", descripcion: "Sector comercial La Granja", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z13", municipio_id: "00000000-0000-4000-8000-0000000000m2", nombre: "Tazajal", descripcion: "Zona residencial y comercio local Tazajal", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z14", municipio_id: "00000000-0000-4000-8000-0000000000m2", nombre: "Bárbula", descripcion: "Alrededores del Hospital y Ciudad Universitaria", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z15", municipio_id: "00000000-0000-4000-8000-0000000000m3", nombre: "San Diego Pueblo", descripcion: "Casco tradicional de San Diego", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z16", municipio_id: "00000000-0000-4000-8000-0000000000m3", nombre: "El Remanso", descripcion: "Urbanizaciones centrales de San Diego", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z17", municipio_id: "00000000-0000-4000-8000-0000000000m3", nombre: "Valle Verde", descripcion: "Av. Don Julio Centeno y adyacencias", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z18", municipio_id: "00000000-0000-4000-8000-0000000000m9", nombre: "Guacara Centro", descripcion: "Plaza y centro de Guacara", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z19", municipio_id: "00000000-0000-4000-8000-0000000000m9", nombre: "Ciudad Alianza", descripcion: "Gran urbanización Ciudad Alianza", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z20", municipio_id: "00000000-0000-4000-8000-0000000000ma3", nombre: "Los Guayos", descripcion: "Casco central y Paraparal", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z21", municipio_id: "00000000-0000-4000-8000-0000000000ma6", nombre: "Puerto Cabello Centro", descripcion: "Zona colonial y puerto comercial", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z22", municipio_id: "00000000-0000-4000-8000-0000000000ma6", nombre: "Cumboto Norte", descripcion: "Urbanización y comercio costero", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z23", municipio_id: "00000000-0000-4000-8000-0000000000ma2", nombre: "Tocuyito Centro", descripcion: "Municipio Libertador casco central", created_at: iso(240), updated_at: iso(10) },

  // Aragua (22 zonas)
  { id: "00000000-0000-4000-8000-0000000000z2", municipio_id: "00000000-0000-4000-8000-0000000000m4", nombre: "Maracay Centro", descripcion: "Zona central y Av. Bolívar de Maracay", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z24", municipio_id: "00000000-0000-4000-8000-0000000000m4", nombre: "Las Delicias", descripcion: "Av. Las Delicias norte", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z25", municipio_id: "00000000-0000-4000-8000-0000000000m4", nombre: "La Soledad", descripcion: "Sector residencial y bodegones", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z26", municipio_id: "00000000-0000-4000-8000-0000000000m4", nombre: "Calicanto", descripcion: "Sector comercial Calicanto", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z27", municipio_id: "00000000-0000-4000-8000-0000000000m4", nombre: "San Jacinto", descripcion: "Urbanización y feria San Jacinto", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z28", municipio_id: "00000000-0000-4000-8000-0000000000m4", nombre: "Caña de Azúcar", descripcion: "Sector popular Caña de Azúcar", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z29", municipio_id: "00000000-0000-4000-8000-0000000000m4", nombre: "Piñonal", descripcion: "Sector este Piñonal", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z30", municipio_id: "00000000-0000-4000-8000-0000000000m4", nombre: "Santa Rosa", descripcion: "Zona comercial Santa Rosa", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z31", municipio_id: "00000000-0000-4000-8000-0000000000m4", nombre: "San Agustín", descripcion: "Comercio popular San Agustín", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z32", municipio_id: "00000000-0000-4000-8000-0000000000m5", nombre: "Turmero Centro", descripcion: "Casco central de Turmero", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z33", municipio_id: "00000000-0000-4000-8000-0000000000ma8", nombre: "San Mateo", descripcion: "Municipio Bolívar casco central", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z34", municipio_id: "00000000-0000-4000-8000-0000000000mc2", nombre: "Cagua Centro", descripcion: "Casco comercial de Cagua", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z35", municipio_id: "00000000-0000-4000-8000-0000000000mc2", nombre: "Corinsa", descripcion: "Urbanización Corinsa y alrededores", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z36", municipio_id: "00000000-0000-4000-8000-0000000000mb3", nombre: "La Victoria Centro", descripcion: "Casco colonial y centro de La Victoria", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z37", municipio_id: "00000000-0000-4000-8000-0000000000mb3", nombre: "Las Mercedes", descripcion: "Sector Las Mercedes La Victoria", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z38", municipio_id: "00000000-0000-4000-8000-0000000000mb4", nombre: "El Consejo", descripcion: "Sector El Consejo Revenga", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z39", municipio_id: "00000000-0000-4000-8000-0000000000mb5", nombre: "Palo Negro Centro", descripcion: "Plaza Bolívar Palo Negro", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z40", municipio_id: "00000000-0000-4000-8000-0000000000mb1", nombre: "Santa Rita", descripcion: "Comercio de Santa Rita Linares Alcántara", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z41", municipio_id: "00000000-0000-4000-8000-0000000000mb2", nombre: "Santa Cruz", descripcion: "Municipio José Ángel Lamas", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z42", municipio_id: "00000000-0000-4000-8000-0000000000mb6", nombre: "El Limón", descripcion: "Av. Caracas y casco de El Limón", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z43", municipio_id: "00000000-0000-4000-8000-0000000000m4", nombre: "La Coromoto", descripcion: "Urbanización La Coromoto Maracay", created_at: iso(240), updated_at: iso(10) },
  { id: "00000000-0000-4000-8000-0000000000z44", municipio_id: "00000000-0000-4000-8000-0000000000mb8", nombre: "San Casimiro", descripcion: "Casco central San Casimiro sur de Aragua", created_at: iso(240), updated_at: iso(10) },
];

// Nombres y clientes realistas distribuidos en las 44 zonas
const NOMBRES_CLIENTES = [
  "Doña Carmen — Almacén La Esquina",
  "Mercadito El Primo",
  "Refresquería La Bendición",
  "Bodega Doña Iris",
  "Abastos La Económica",
  "Panadería El Trigal",
  "Frutería Don José",
  "Inversiones El Valle C.A.",
  "Comercial Los Andes",
  "Superabasto La Estrella",
  "Minimarket San Judas",
  "Bodegón Central",
  "Abasto La Milagrosa",
  "Panadería Flor de Valencia",
  "Víveres Santa Bárbara",
  "Bodega El Campesino",
  "Minimarket El Buen Gusto",
  "Supermercado San Diego",
  "Inversiones Hermanos Silva",
  "Bodega La Fe",
  "Comercializadora Guacara Express",
  "Abastos Prebo Norte",
  "Bodegón El Viñedo",
  "Minimarket La Candelaria",
  "Bodega Doña Elena",
  "Panadería Dulce Amanecer",
  "Víveres Los Sauces",
  "Inversiones Aragua 2020",
  "Bodega La Popular",
  "Abasto San Juan",
  "Minimarket La Victoria",
  "Bodegón Cagua Plaza",
  "Víveres Las Delicias",
  "Panadería Colonial",
  "Bodega El Samán",
  "Superabasto Corinsa",
  "Inversiones Turmero",
  "Bodegón San Jacinto",
  "Minimarket El Limón",
  "Abastos Santa Rita",
  "Bodega La Esperanza",
  "Panadería San José",
  "Víveres Palo Negro",
  "Comercial San Mateo",
  "Bodega Don Pedro",
  "Superabasto El Roble",
  "Minimarket Tocuyito",
  "Bodegón Puerto Cabello",
  "Víveres Cumboto",
  "Panadería Los Guayos",
  "Bodega Ciudad Alianza",
  "Abasto Tazajal",
  "Minimarket La Granja",
  "Bodegón Bárbula",
  "Víveres San Blas",
  "Panadería El Viñedo",
  "Bodega La Isabelica Sur",
  "Inversiones Morón",
  "Superabasto Yagua",
  "Bodega Calicanto",
  "Minimarket La Soledad",
  "Víveres Caña de Azúcar",
  "Panadería Piñonal",
  "Bodega Santa Rosa",
  "Abasto San Agustín",
  "Bodegón Las Mercedes",
  "Víveres El Consejo",
  "Comercial Santa Cruz Express",
];

export const clientes: Cliente[] = NOMBRES_CLIENTES.map((nombre, i) => {
  const zona = zonas[i % zonas.length];
  const esCarabobo = i % 2 === 0;
  const promotor = esCarabobo ? PROMOTOR1 : PROMOTOR2;
  const cedulaNum = String(10000000 + i * 135791).slice(0, 8);
  const idOriginal = i < 7 ? `00000000-0000-4000-8000-0000000000c${i + 1}` : `00000000-0000-4000-8000-00000000c${String(i + 1).padStart(3, "0")}`;

  return {
    id: idOriginal,
    user_id: promotor,
    nombre,
    telefono: `+58412${String(2000000 + i * 3719).slice(0, 7)}`,
    cedula_tipo: i % 12 === 0 ? "J" : i % 7 === 0 ? "E" : "V",
    cedula_numero: cedulaNum,
    direccion: `Calle Principal, local ${i + 10}, ${zona.nombre}`,
    latitud: 10.2 + (i % 20) * 0.015,
    longitud: -67.6 + (i % 20) * 0.015,
    ubicacion_fuente: i % 5 === 0 ? "manual" : "gps",
    zona_id: zona.id,
    limite_credito: 40 + (i % 6) * 15,
    score_crediticio: 50 + (i % 5) * 10,
    consentimiento: true,
    activo: i !== 5, // 1 inactivo para test
    foto_fachada: `clientes/c${i + 1}/fachada.jpg`,
    foto_cliente: null,
    foto_identidad: null,
    version: 1,
    deleted_at: null,
    created_at: iso(185),
    updated_at: iso(10),
  };
});

// SIMULACIÓN DE 180 DÍAS DE OPERACIONES DETERMINISTA
// ~130 días laborables de ruta (lunes a viernes)
// ~30 cajas/día en promedio (~150 cajas/semana)
// 10 a 18 cajas/día por promotor (Ana López y Gabriela Díaz)
export const pedidos: Pedido[] = [];
export const cobros: Cobro[] = [];
export const pedidos_historial: PedidoHistorial[] = [];

const rng = createRng(1024);

let pedCounter = 1;
let recCounter = 1;

for (let diasAtras = 180; diasAtras >= 0; diasAtras--) {
  const dObj = new Date();
  dObj.setDate(dObj.getDate() - diasAtras);
  const diaSemana = dObj.getDay();

  // Operamos de lunes a viernes (1 a 5)
  if (diaSemana === 0 || diaSemana === 6) continue;

  const fechaPedidoIso = iso(diasAtras, 9, 30);
  const fechaEntregaIso = iso(diasAtras, 14, 0);

  // Catálogo completo de 15 promotores con sus 4 supervisores y 6 cobradores asignados
  const todosPromotores = profiles.filter((p) => p.role === "promotor");
  const todosSupervisores = [SUPERVISOR1, SUPERVISOR2, SUPERVISOR3, SUPERVISOR4];
  const todosCobradores = [COBRADOR1, COBRADOR2, COBRADOR3, COBRADOR4, COBRADOR5, COBRADOR6];

  // En cada jornada operan 2 promotores en ruta para mantener el promedio de 30 cajas/día (~150/semana), rotando entre los 15
  const promIdx1 = (diasAtras * 2) % todosPromotores.length;
  const promIdx2 = (diasAtras * 2 + 1) % todosPromotores.length;

  const promotores = [
    {
      id: todosPromotores[promIdx1].id,
      supervisor: todosSupervisores[promIdx1 % todosSupervisores.length],
      cobrador: todosCobradores[promIdx1 % todosCobradores.length],
      offsetClientes: promIdx1,
    },
    {
      id: todosPromotores[promIdx2].id,
      supervisor: todosSupervisores[promIdx2 % todosSupervisores.length],
      cobrador: todosCobradores[promIdx2 % todosCobradores.length],
      offsetClientes: promIdx2,
    },
  ];

  for (const prom of promotores) {
    // Generar entre 11 y 18 cajas para este promotor hoy
    // Distribuidas en 3 a 5 pedidos de 2 a 5 cajas
    const numPedidosHoy = 3 + Math.floor(rng() * 3); // 3 a 5 pedidos

    for (let pIdx = 0; pIdx < numPedidosHoy; pIdx++) {
      const cantidad = 2 + Math.floor(rng() * 4); // 2 a 5 cajas

      const pedId = `00000000-0000-4000-8000-0000000p${String(pedCounter++).padStart(5, "0")}`;
      const clientIndex = (diasAtras * 3 + pIdx * 7 + prom.offsetClientes) % clientes.length;
      const cliente = clientes[clientIndex];

      const esContado = rng() < 0.4;
      const tipoVenta: TipoVenta = esContado ? "contado" : "credito";
      const precioUnitario = esContado ? 1.75 : 2.0;
      const diasCredito = esContado ? 3 : 15;
      const fechaVencimiento = plusDays(fechaEntregaIso, diasCredito);

      let estado: EstadoPedido = "entregado";
      let recargoMoraUsd = 0;
      let montoPagadoUsd = 0;
      let deudaEstado: "pendiente" | "pagando" | "vencido" | "pagado" = "pagado";

      // Lógica según antigüedad del pedido
      const diasDesdeEntrega = diasAtras;

      if (diasAtras === 0) {
        // Pedidos de hoy: algunos captados o evaluados
        if (pIdx === 0) estado = "captado";
        else if (pIdx === 1) estado = "evaluado";
        else estado = "entregado";
      } else if (diasDesdeEntrega > 35) {
        // Pedidos viejos: 96% pagado total, 2% mora vieja, 2% devuelto
        const r = rng();
        if (r < 0.96) {
          estado = "pagado_total";
          deudaEstado = "pagado";
        } else if (r < 0.98) {
          // Moroso antiguo con recargo de mora
          estado = "pagado_parcial";
          deudaEstado = "vencido";
          recargoMoraUsd = redondear2(cantidad * precioUnitario * 0.16);
        } else {
          estado = "devuelto";
          deudaEstado = "pagado";
        }
      } else if (diasDesdeEntrega >= 16 && diasDesdeEntrega <= 35) {
        // Ventana de vencimiento y mora (15 a 35 días)
        const r = rng();
        if (r < 0.70) {
          estado = "pagado_total";
          deudaEstado = "pagado";
        } else if (r < 0.88) {
          // Vencido o pagando
          estado = "pagado_parcial";
          deudaEstado = "vencido";
          if (diasDesdeEntrega >= 21) {
            recargoMoraUsd = redondear2(cantidad * precioUnitario * 0.16);
          }
        } else {
          estado = "entregado";
          deudaEstado = "vencido";
          if (diasDesdeEntrega >= 21) {
            recargoMoraUsd = redondear2(cantidad * precioUnitario * 0.16);
          }
        }
      } else {
        // Pedidos recientes (1 a 15 días)
        const r = rng();
        if (r < 0.40) {
          estado = "pagado_total";
          deudaEstado = "pagado";
        } else if (r < 0.70) {
          estado = "pagado_parcial";
          deudaEstado = "pagando";
        } else {
          estado = "entregado";
          deudaEstado = "pendiente";
        }
      }

      const { subtotal, iva, total } = calcularTotalesPedido({
        precioUnitario,
        cantidad,
        descuento: 0,
        ivaPct: 16,
        recargoMora: recargoMoraUsd,
      });

      // Determinar monto pagado y generar cobros
      if (estado === "pagado_total") {
        montoPagadoUsd = total;
      } else if (estado === "pagado_parcial") {
        montoPagadoUsd = redondear2(total * (0.3 + rng() * 0.4));
      } else {
        montoPagadoUsd = 0;
      }

      // Si hay monto pagado y el pedido está entregado/pagado, registrar Cobro con numero_recibo
      if (montoPagadoUsd > 0 && estado !== "captado" && estado !== "evaluado" && estado !== "devuelto") {
        const metodoRandom = rng();
        let metodo: Cobro["metodo_pago"] = "efectivo_usd";
        let monedaCobro: Cobro["moneda"] = "USD";
        let montoCobro = montoPagadoUsd;
        const tasaAplicada = 42.5;

        if (metodoRandom < 0.42) {
          metodo = "efectivo_usd";
          monedaCobro = "USD";
          montoCobro = montoPagadoUsd;
        } else if (metodoRandom < 0.75) {
          metodo = "pago_movil";
          monedaCobro = "VES";
          montoCobro = redondear2(montoPagadoUsd * tasaAplicada);
        } else if (metodoRandom < 0.90) {
          metodo = "transferencia";
          monedaCobro = "VES";
          montoCobro = redondear2(montoPagadoUsd * tasaAplicada);
        } else if (metodoRandom < 0.95) {
          metodo = "efectivo_bs";
          monedaCobro = "VES";
          montoCobro = redondear2(montoPagadoUsd * tasaAplicada);
        } else {
          metodo = "zelle";
          monedaCobro = "USD";
          montoCobro = montoPagadoUsd;
        }

        const cobroId = `00000000-0000-4000-8000-000000cob${String(recCounter).padStart(5, "0")}`;
        const numeroRecibo = `REC-${String(recCounter++).padStart(5, "0")}`;
        const fechaCobroIso = iso(Math.max(0, diasAtras - Math.floor(rng() * 4)), 15, 0);
        const estaVerificado = diasAtras > 2 || rng() > 0.3;

        cobros.push({
          id: cobroId,
          pedido_id: pedId,
          cliente_id: cliente.id,
          registrado_por: prom.cobrador,
          supervisor_id: prom.supervisor,
          cobrador_id: prom.cobrador,
          monto: montoCobro,
          moneda: monedaCobro,
          tasa_aplicada: tasaAplicada,
          monto_usd: montoPagadoUsd,
          metodo_pago: metodo,
          numero_recibo: numeroRecibo,
          numero_transaccion: metodo === "pago_movil" || metodo === "transferencia" ? `REF-${900000 + recCounter}` : null,
          banco_emisor: metodo === "pago_movil" || metodo === "transferencia" ? (rng() > 0.5 ? "Banesco" : "Banco de Venezuela") : null,
          fecha_cobro: fechaCobroIso,
          verificado: estaVerificado,
          verificado_por: estaVerificado ? ADMIN : null,
          verificado_at: estaVerificado ? fechaCobroIso : null,
          editado_por: null,
          editado_en: null,
          deleted_at: null,
          created_at: fechaCobroIso,
          updated_at: fechaCobroIso,
        });
      }

      pedidos.push({
        id: pedId,
        cliente_id: cliente.id,
        producto: PRODUCTO,
        cantidad,
        tipo_venta: tipoVenta,
        precio_unitario_usd: precioUnitario,
        subtotal_usd: subtotal,
        descuento_usd: 0,
        iva_pct: 16,
        iva_usd: iva,
        recargo_mora_usd: recargoMoraUsd,
        monto_total_usd: total,
        estado,
        motivo_rechazo: null,
        supervisor_id: prom.supervisor,
        promotor_id: prom.id,
        cobrador_asignado_id: prom.cobrador,
        tasa_bcv: 42.5,
        monto_pagado_usd: montoPagadoUsd,
        deuda_estado: deudaEstado,
        dias_credito: diasCredito,
        fecha_vencimiento: fechaVencimiento,
        fecha_pedido: fechaPedidoIso,
        fecha_entrega: estado !== "captado" && estado !== "evaluado" ? fechaEntregaIso : null,
        version: 1,
        deleted_at: null,
        created_at: fechaPedidoIso,
        updated_at: fechaPedidoIso,
      });

      pedidos_historial.push({
        id: `00000000-0000-4000-8000-00000000h${String(pedCounter).padStart(5, "0")}`,
        pedido_id: pedId,
        estado_anterior: null,
        estado_nuevo: estado,
        motivo: "Creación y sincronización de ruta",
        cambiado_por: prom.id,
        created_at: fechaPedidoIso,
      });
    }
  }
}

export const visitas_programadas: VisitaProgramada[] = [
  {
    id: "00000000-0000-4000-8000-0000000000v1",
    pedido_id: pedidos[0]?.id ?? null,
    cliente_id: clientes[0].id,
    fecha_programada: iso(0).slice(0, 10),
    incluye_cobro: true,
    incluye_cambio: false,
    incluye_devolucion: false,
    estado: "completada",
    pluscode: "87G8V9X7+9X",
    notas: "Cobro matutino de contado",
    version: 2,
    deleted_at: null,
    created_at: iso(1),
    updated_at: iso(0),
  },
  {
    id: "00000000-0000-4000-8000-0000000000v2",
    pedido_id: pedidos[1]?.id ?? null,
    cliente_id: clientes[1].id,
    fecha_programada: iso(0).slice(0, 10),
    incluye_cobro: true,
    incluye_cambio: false,
    incluye_devolucion: false,
    estado: "programada",
    pluscode: "87G8R6F5+4R",
    notas: "Visita de cobranza asignada",
    version: 1,
    deleted_at: null,
    created_at: iso(0),
    updated_at: iso(0),
  },
];

export const devoluciones: Devolucion[] = [
  {
    id: "00000000-0000-4000-8000-0000000000d1",
    pedido_id: pedidos[2]?.id ?? "00000000-0000-4000-8000-0000000p00001",
    cliente_id: clientes[2].id,
    registrado_por: SUPERVISOR1,
    cantidad: 1,
    motivo: "dano",
    ajusta_stock: true,
    ajusta_deuda: true,
    monto_ajuste_usd: 2,
    fecha: iso(20),
    version: 1,
    deleted_at: null,
    created_at: iso(20),
    updated_at: iso(20),
  },
];

export const stock_vehiculo: StockVehiculo[] = [
  {
    id: "00000000-0000-4000-8000-0000000000s1",
    supervisor_id: SUPERVISOR1,
    producto: PRODUCTO,
    tipo_movimiento: "carga",
    cantidad: 150,
    pedido_id: null,
    notas: "Carga de inicio de semana ruta Valencia",
    version: 1,
    deleted_at: null,
    created_at: iso(4),
    updated_at: iso(4),
  },
  {
    id: "00000000-0000-4000-8000-0000000000s2",
    supervisor_id: SUPERVISOR2,
    producto: PRODUCTO,
    tipo_movimiento: "carga",
    cantidad: 150,
    pedido_id: null,
    notas: "Carga de inicio de semana ruta Aragua",
    version: 1,
    deleted_at: null,
    created_at: iso(4),
    updated_at: iso(4),
  },
];

export const tasas_cambio: TasaCambio[] = [
  { id: "00000000-0000-4000-8000-0000000000t1", fecha: iso(0).slice(0, 10), moneda_origen: "USD", moneda_destino: "VES", tasa: 42.5, fuente: "BCV", created_at: iso(0) },
  { id: "00000000-0000-4000-8000-0000000000t2", fecha: iso(1).slice(0, 10), moneda_origen: "USD", moneda_destino: "VES", tasa: 42.0, fuente: "BCV", created_at: iso(1) },
  { id: "00000000-0000-4000-8000-0000000000t3", fecha: iso(3).slice(0, 10), moneda_origen: "USD", moneda_destino: "VES", tasa: 41.5, fuente: "BCV", created_at: iso(3) },
];

export const configuracion: Configuracion[] = [
  { id: "00000000-0000-4000-8000-0000000000g1", clave: "precio_unitario_credito", valor: 2.0, descripcion: "Precio unitario (USD) de Galletas Trigo de Oro 90g a crédito", updated_by: OWNER, created_at: iso(200), updated_at: iso(15) },
  { id: "00000000-0000-4000-8000-0000000000g4", clave: "precio_unitario_contado", valor: 1.75, descripcion: "Precio unitario (USD) a contado", updated_by: OWNER, created_at: iso(200), updated_at: iso(15) },
  { id: "00000000-0000-4000-8000-0000000000g5", clave: "iva_pct", valor: 16, descripcion: "IVA (%) aplicado al pedido", updated_by: OWNER, created_at: iso(200), updated_at: iso(30) },
  { id: "00000000-0000-4000-8000-0000000000g6", clave: "recargo_mora_pct", valor: 16, descripcion: "Recargo único por mora (%) sobre el total de la factura sin recargo", updated_by: OWNER, created_at: iso(200), updated_at: iso(30) },
  { id: "00000000-0000-4000-8000-0000000000g7", clave: "ventana_contado_dias", valor: 3, descripcion: "Días para pagar un pedido de contado antes de convertirse a crédito", updated_by: OWNER, created_at: iso(200), updated_at: iso(30) },
  { id: "00000000-0000-4000-8000-0000000000g8", clave: "dias_mora", valor: 15, descripcion: "Días vencidos antes de aplicar el recargo único por mora", updated_by: OWNER, created_at: iso(200), updated_at: iso(30) },
  { id: "00000000-0000-4000-8000-0000000000g9", clave: "limite_credito_unidades", valor: 40, descripcion: "Unidades base para el límite de crédito inicial del cliente", updated_by: OWNER, created_at: iso(200), updated_at: iso(30) },
  { id: "00000000-0000-4000-8000-0000000000g2", clave: "descuento_usd_pct", valor: 10, descripcion: "Descuento % sugerido al pagar en USD efectivo", updated_by: OWNER, created_at: iso(200), updated_at: iso(30) },
  { id: "00000000-0000-4000-8000-0000000000g3", clave: "plazo_credito_default", valor: 15, descripcion: "Plazo de crédito por defecto en días", updated_by: OWNER, created_at: iso(200), updated_at: iso(60) },
];

export const recompensas: Recompensa[] = [
  { id: "00000000-0000-4000-8000-0000000000r1", tipo: "volumen_cobrado", beneficiario_id: COBRADOR1, valor_puntos: 120, condicion: { monto_objetivo: 5000, moneda: "VES" }, origen: { periodo: iso(10).slice(0, 7) }, fecha_otorgada: iso(5), created_at: iso(5), updated_at: iso(5) },
  { id: "00000000-0000-4000-8000-0000000000r2", tipo: "unidades_vendidas", beneficiario_id: SUPERVISOR1, valor_puntos: 200, condicion: { unidades: 150 }, origen: { pedido_id: pedidos[0]?.id ?? "" }, fecha_otorgada: iso(11), created_at: iso(11), updated_at: iso(11) },
];

export const kpis_diarios: KpiDiario[] = [
  { id: "00000000-0000-4000-8000-0000000000k1", fecha: iso(0).slice(0, 10), user_id: null, tipo_kpi: "ventas", valor: 30, rol_origen: "owner", detalle: { moneda: "USD" }, created_at: iso(0), updated_at: iso(0) },
  { id: "00000000-0000-4000-8000-0000000000k2", fecha: iso(0).slice(0, 10), user_id: null, tipo_kpi: "cobranza", valor: 55, rol_origen: "owner", detalle: { moneda: "USD" }, created_at: iso(0), updated_at: iso(0) },
  { id: "00000000-0000-4000-8000-0000000000k3", fecha: iso(0).slice(0, 10), user_id: null, tipo_kpi: "cartera_vencida", valor: 25, rol_origen: "owner", detalle: { moneda: "USD" }, created_at: iso(0), updated_at: iso(0) },
  { id: "00000000-0000-4000-8000-0000000000k4", fecha: iso(0).slice(0, 10), user_id: SUPERVISOR1, tipo_kpi: "cobranza", valor: 90, rol_origen: "supervisor", detalle: { cumplimiento_pct: 90 }, created_at: iso(0), updated_at: iso(0) },
  { id: "00000000-0000-4000-8000-0000000000k5", fecha: iso(0).slice(0, 10), user_id: PROMOTOR1, tipo_kpi: "clientes_nuevos", valor: 1, rol_origen: "promotor", detalle: null, created_at: iso(0), updated_at: iso(0) },
  { id: "00000000-0000-4000-8000-0000000000k6", fecha: iso(0).slice(0, 10), user_id: PROMOTOR1, tipo_kpi: "asistencia", valor: 100, rol_origen: "promotor", detalle: { asistencia_pct: 100 }, created_at: iso(0), updated_at: iso(0) },
  { id: "00000000-0000-4000-8000-0000000000k7", fecha: iso(0).slice(0, 10), user_id: COBRADOR1, tipo_kpi: "eficiencia_ruta", valor: 80, rol_origen: "cobrador", detalle: { visitas: 5, completadas: 4 }, created_at: iso(0), updated_at: iso(0) },
];

const EQUIPO_KPI: { id: string; rol: Role }[] = [
  { id: SUPERVISOR1, rol: "supervisor" },
  { id: SUPERVISOR2, rol: "supervisor" },
  { id: PROMOTOR1, rol: "promotor" },
  { id: PROMOTOR2, rol: "promotor" },
  { id: COBRADOR1, rol: "cobrador" },
  { id: COBRADOR2, rol: "cobrador" },
];

const kpiEquipoHistorico: KpiDiario[] = [];
EQUIPO_KPI.forEach((u, ui) => {
  for (let d = 0; d < 30; d++) {
    const asistencia = Math.min(100, 78 + ((ui * 7 + d * 3) % 20));
    const eficiencia = Math.min(100, 62 + ((ui * 5 + d * 4) % 34));
    kpiEquipoHistorico.push(
      {
        id: `00000000-0000-4000-8000-00000001a${ui}${String(d).padStart(2, "0")}1`,
        fecha: iso(d).slice(0, 10),
        user_id: u.id,
        tipo_kpi: "asistencia",
        valor: asistencia,
        rol_origen: u.rol,
        detalle: { asistencia_pct: asistencia },
        created_at: iso(d),
        updated_at: iso(d),
      },
      {
        id: `00000000-0000-4000-8000-00000001a${ui}${String(d).padStart(2, "0")}2`,
        fecha: iso(d).slice(0, 10),
        user_id: u.id,
        tipo_kpi: "eficiencia_ruta",
        valor: eficiencia,
        rol_origen: u.rol,
        detalle: { visitas: 10, completadas: Math.round((10 * eficiencia) / 100) },
        created_at: iso(d),
        updated_at: iso(d),
      },
    );
  }
});

kpis_diarios.push(...kpiEquipoHistorico);

export const nominas: Nomina[] = [
  { id: "00000000-0000-4000-8000-0000000000n1", usuario_id: COBRADOR1, periodo: iso(15).slice(0, 10), monto: 300, moneda: "USD", estado: "pendiente", pagado_por: null, fecha_pago: null, created_at: iso(15), updated_at: iso(15) },
  { id: "00000000-0000-4000-8000-0000000000n2", usuario_id: SUPERVISOR1, periodo: iso(45).slice(0, 10), monto: 400, moneda: "USD", estado: "pagada", pagado_por: OWNER, fecha_pago: iso(40), created_at: iso(45), updated_at: iso(40) },
];
