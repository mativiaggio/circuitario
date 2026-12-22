// Tablero a medida: 1 a 3 filas de riel DIN de 12 módulos. En cada fila, "f<fila>c<columna>" dice
// qué aparato empieza en esa columna; cada aparato ocupa su ancho real.
import type { Componente, ValorParametro } from "../../../escena/tipos";
import { T } from "../../../textos";
import { definicion } from "../catalogo";
import type { ModuloPuesto } from "./contenedores";
import { parametrosConPrefijo } from "./contenedores";

// En el orden en que los ofrece el menú: protecciones, mando, medición y barras.
export const APARATOS_TABLERO = [
  "termomagnetico",
  "termomagnetico1p",
  "termomagnetico4p",
  "diferencial",
  "protectorTension",
  "descargador",
  "contactor",
  "automaticoEscalera",
  "medidorRiel",
  "barraNeutro",
  "barraTierra",
] as const;
export type AparatoTablero = (typeof APARATOS_TABLERO)[number];

export const COLUMNAS_TABLERO = 12;
export const MAX_FILAS_TABLERO = 3;

/** Ancho en módulos DIN (18 mm cada uno). */
export const ANCHO_APARATO: Record<AparatoTablero, number> = {
  termomagnetico: 2,
  termomagnetico1p: 1,
  termomagnetico4p: 4,
  contactor: 2,
  automaticoEscalera: 1,
  medidorRiel: 2,
  descargador: 2,
  diferencial: 2,
  protectorTension: 2,
  barraNeutro: 2,
  barraTierra: 2,
};

/** Tipo de componente con el que se simula cada aparato. */
const tipoDe = (a: AparatoTablero): string => (a === "barraNeutro" || a === "barraTierra" ? "bornera" : a);

export function filasDe(c: Componente): number {
  const f = Math.round(Number(c.parametros.filas ?? 1));
  return Number.isFinite(f) ? Math.min(MAX_FILAS_TABLERO, Math.max(1, f)) : 1;
}

export function aparatoEn(c: Componente, fila: number, columna: number): AparatoTablero | null {
  const a = c.parametros[`f${fila}c${columna}`];
  return APARATOS_TABLERO.includes(a as AparatoTablero) ? (a as AparatoTablero) : null;
}

export function nombreAparato(a: AparatoTablero): string {
  if (a === "barraNeutro") return T.electricidad.tablero.barraNeutro;
  if (a === "barraTierra") return T.electricidad.tablero.barraTierra;
  return definicion(tipoDe(a))?.nombre ?? a;
}

export interface AparatoUbicado {
  fila: number;
  columna: number;
  aparato: AparatoTablero;
  ancho: number;
}

/** Aparatos que entran, de izquierda a derecha y de arriba abajo; los que se pisan o no entran, no. */
export function aparatosTablero(c: Componente): AparatoUbicado[] {
  const lista: AparatoUbicado[] = [];
  for (let fila = 1; fila <= filasDe(c); fila++) {
    let libreDesde = 1;
    for (let columna = 1; columna <= COLUMNAS_TABLERO; columna++) {
      const aparato = aparatoEn(c, fila, columna);
      if (!aparato) continue;
      const ancho = ANCHO_APARATO[aparato];
      if (columna < libreDesde || columna + ancho - 1 > COLUMNAS_TABLERO) continue;
      lista.push({ fila, columna, aparato, ancho });
      libreDesde = columna + ancho;
    }
  }
  return lista;
}

/** Cuántas columnas libres seguidas hay desde (fila, columna). */
export function lugarLibre(c: Componente, fila: number, columna: number): number {
  const ocupadas = new Set<number>();
  for (const a of aparatosTablero(c)) {
    if (a.fila !== fila) continue;
    for (let k = 0; k < a.ancho; k++) ocupadas.add(a.columna + k);
  }
  let n = 0;
  while (columna + n <= COLUMNAS_TABLERO && !ocupadas.has(columna + n)) n++;
  return n;
}

function bornesAparato(a: AparatoTablero): ModuloPuesto["bornes"] {
  if (a === "barraNeutro" || a === "barraTierra") {
    return ["1", "2", "3", "4"].map((id, i) => ({ id, etiqueta: id, lado: i < 2 ? "arriba" : "abajo" }));
  }
  return (definicion(tipoDe(a))?.bornes ?? []).map((b) => ({ id: b.id, etiqueta: b.etiqueta, lado: b.lado }));
}

function parametrosAparato(a: AparatoTablero): Record<string, ValorParametro> {
  return { ...(definicion(tipoDe(a))?.parametrosPorDefecto ?? {}) };
}

/**
 * Cambios para poner un aparato en un lugar (o sacarlo, con null): borra los ajustes del que
 * estaba, así el nuevo arranca con los suyos de fábrica.
 */
export function cambiosAlPoner(c: Componente, lugar: string, aparato: AparatoTablero | null): Record<string, ValorParametro> {
  const cambios: Record<string, ValorParametro> = { [lugar]: aparato ?? "" };
  for (const k of Object.keys(c.parametros)) if (k.startsWith(`${lugar}_`)) cambios[k] = "";
  return cambios;
}

export function lugarTablero(fila: number, columna: number): string {
  return `f${fila}c${columna}`;
}

export function modulosTablero(c: Componente): ModuloPuesto[] {
  return aparatosTablero(c).map((u, i) => {
    const lugar = lugarTablero(u.fila, u.columna);
    return {
      lugar,
      tipo: tipoDe(u.aparato),
      rotulo: String(i + 1),
      prefijo: `${T.electricidad.tablero.aparato} ${i + 1} · ${nombreAparato(u.aparato)}`,
      bornes: bornesAparato(u.aparato),
      parametros: parametrosConPrefijo(c, lugar, parametrosAparato(u.aparato)),
    };
  });
}
