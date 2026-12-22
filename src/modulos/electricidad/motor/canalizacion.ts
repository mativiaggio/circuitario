// Caños: largo de los cables que van por dentro y ocupación de cada caño. Los diámetros son
// aproximados y el límite de ocupación es un criterio propio, no un valor reglamentario (RNF-10).
import type { Escena } from "../../../escena/tipos";
import { largoConducto, largoRuta, rutasDeCables } from "../../../escena/rutas";
import { T } from "../../../textos";
import type { CampoParametro } from "../../tipos";
import type { CableSimulado } from "./circuito";
import { CONFIG_MOTOR as K } from "./config";
import { expandirContenedores, type Expansion } from "./contenedores";
import type { ResultadoConducto } from "./tipos";

const C = T.electricidad.cano;

/** Diámetro interior aproximado, en mm, por diámetro nominal en pulgadas. */
export const INTERIOR_CANO: Record<string, number> = { "5/8": 13, "3/4": 16, "7/8": 19, "1": 22, "1 1/4": 28 };
/** Diámetro exterior aproximado de un cable unipolar con su aislación, en mm, por sección. */
const EXTERIOR_CABLE: Record<number, number> = { 1: 2.6, 1.5: 3, 2.5: 3.6, 4: 4.2, 6: 4.8 };

export const DIAMETRO_POR_DEFECTO = "3/4";
export const CAMPOS_CANO: CampoParametro[] = [
  { id: "diametro", etiqueta: C.diametro, tipo: "opciones", opciones: Object.keys(INTERIOR_CANO).map((d) => ({ valor: d, etiqueta: `${d}"` })) },
  { id: "largo", etiqueta: C.largo, tipo: "numero", min: 0, max: 100, paso: 0.5 },
];

/** Parte de la sección interior que ocupan los cables (1 = llena). */
export function ocupacion(diametro: string, secciones: number[]): number {
  const interior = INTERIOR_CANO[diametro] ?? INTERIOR_CANO[DIAMETRO_POR_DEFECTO];
  const cables = secciones.reduce((s, x) => s + (EXTERIOR_CABLE[x] ?? 3.6) ** 2, 0);
  return cables / interior ** 2;
}

/** Escena lista para el motor: cables con el largo de su recorrido y contenedores expandidos. */
export function prepararEscena(escena: Escena): Expansion {
  const rutas = rutasDeCables(escena);
  if (rutas.size === 0) return expandirContenedores(escena);
  const cables = escena.cables.map((c): CableSimulado => {
    const ruta = rutas.get(c.id);
    return ruta ? { ...c, largoM: largoRuta(escena, ruta) } : c;
  });
  return expandirContenedores({ ...escena, cables });
}

const porcentaje = (x: number) => Math.round(x * 100);

export function resultadoConductos(escena: Escena): Record<string, ResultadoConducto> {
  const secciones = new Map<string, number[]>();
  const rutas = rutasDeCables(escena);
  for (const cable of escena.cables) {
    for (const id of rutas.get(cable.id) ?? []) secciones.set(id, [...(secciones.get(id) ?? []), cable.seccionMm2]);
  }
  const salida: Record<string, ResultadoConducto> = {};
  for (const c of escena.conductos ?? []) {
    const lleva = secciones.get(c.id) ?? [];
    const diametro = String(c.parametros.diametro ?? DIAMETRO_POR_DEFECTO);
    const llenado = ocupacion(diametro, lleva);
    const largo = `${largoConducto(escena, c).toFixed(1).replace(".", ",")} m`;
    salida[c.id] = {
      cantidad: lleva.length,
      ocupacion: llenado,
      rotulo: `${diametro}" · ${largo}`,
      medidas: [
        { etiqueta: C.cables, valor: String(lleva.length) },
        { etiqueta: C.ocupacion, valor: `${porcentaje(llenado)} %` },
        { etiqueta: C.maximo, valor: C.hasta(porcentaje(K.ocupacionMaximaCano)) },
        { etiqueta: T.electricidad.medidas.largo, valor: largo },
      ],
      ...(llenado > K.ocupacionMaximaCano ? { avisos: [C.lleno] } : {}),
    };
  }
  return salida;
}
