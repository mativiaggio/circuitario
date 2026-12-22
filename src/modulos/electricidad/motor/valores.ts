// Lectura de parámetros de un componente, con su valor por defecto.
import type { Componente } from "../../../escena/tipos";

export function num(c: Componente, nombre: string, porDefecto: number): number {
  const v = c.parametros[nombre];
  // Un valor vacío (un aparato que se sacó y se volvió a poner, un campo borrado) no es cero.
  if (v === undefined || v === "") return porDefecto;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : porDefecto;
}

export function bool(c: Componente, nombre: string, porDefecto: boolean): boolean {
  const v = c.parametros[nombre];
  return typeof v === "boolean" ? v : porDefecto;
}
