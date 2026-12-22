// Artefactos con bornes L, N y PE. Los que tienen motor piden mucha más corriente al arrancar.
// Potencias y arranques típicos, aproximados; se pueden cambiar en cada artefacto.
import type { Componente } from "../../../escena/tipos";
import { bool, num } from "./valores";
import { CONFIG_MOTOR as K } from "./config";

export type TipoCarga = "bomba" | "ventilador" | "heladera" | "aire" | "termotanque" | "pava";

export interface DatosCarga {
  /** Potencia en marcha, en W. */
  potencia: number;
  maxima: number;
  /** Con motor: cuántas veces la corriente normal pide al arrancar y durante cuántos segundos. */
  arranque?: { veces: number; segundos: number };
}

export const CARGAS: Record<TipoCarga, DatosCarga> = {
  bomba: { potencia: 1500, maxima: 3000, arranque: { veces: 10, segundos: 0.5 } },
  ventilador: { potencia: 60, maxima: 300, arranque: { veces: 3, segundos: 1 } },
  heladera: { potencia: 150, maxima: 600, arranque: { veces: 8, segundos: 0.4 } },
  aire: { potencia: 1300, maxima: 3500, arranque: { veces: 5, segundos: 0.5 } },
  termotanque: { potencia: 1500, maxima: 3000 },
  pava: { potencia: 2000, maxima: 3000 },
};

export const TIPOS_CARGA = Object.keys(CARGAS) as TipoCarga[];

export function esCarga(tipo: string): tipo is TipoCarga {
  return tipo in CARGAS;
}

export function encendida(c: Componente): boolean {
  return bool(c, "encendido", true);
}

/** Si el motor todavía está arrancando, con `enMarcha` segundos desde que tiene tensión. */
export function arrancando(c: Componente, enMarcha: number | undefined): boolean {
  const a = esCarga(c.tipo) ? CARGAS[c.tipo].arranque : undefined;
  // El margen evita un paso de más por el redondeo de sumar 0,1.
  return !!a && (enMarcha ?? 0) < a.segundos - 1e-6;
}

export function resistenciaCarga(c: Componente, enMarcha: number | undefined): number {
  const datos = CARGAS[c.tipo as TipoCarga];
  const nominal = (K.tensionRed * K.tensionRed) / Math.max(1, num(c, "potencia", datos.potencia));
  if (!datos.arranque || !arrancando(c, enMarcha)) return nominal;
  return nominal / Math.max(1, num(c, "arranque", datos.arranque.veces));
}
