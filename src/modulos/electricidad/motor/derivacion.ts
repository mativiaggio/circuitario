// Caja de paso o de derivación: cada conexión une los cables que llegan a ella, con un empalme
// (un solo punto) o con una bornera de cuatro bornes. Sin conexiones es una caja de paso.
import type { Componente } from "../../../escena/tipos";
import { T } from "../../../textos";
import type { ModuloPuesto } from "./contenedores";
import { num } from "./valores";

export const MAX_CONEXIONES = 5;

export function conexionesDe(c: Componente): number {
  return Math.min(MAX_CONEXIONES, Math.max(0, Math.round(num(c, "conexiones", 3))));
}

export function conBorneras(c: Componente): boolean {
  return c.parametros.union === "bornera";
}

export function modulosDerivacion(c: Componente): ModuloPuesto[] {
  const bornera = conBorneras(c);
  return Array.from({ length: conexionesDe(c) }, (_, i) => ({
    lugar: `c${i + 1}`,
    tipo: bornera ? "bornera" : "empalme",
    rotulo: String(i + 1),
    prefijo: T.electricidad.derivacion.conexion(i + 1),
    bornes: bornera
      ? ["a", "b", "c", "d"].map((etiqueta, k) => ({ id: String(k + 1), etiqueta }))
      : [{ id: "1", etiqueta: "" }],
    parametros: {},
  }));
}
