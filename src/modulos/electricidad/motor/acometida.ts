// Fases que entrega el pilar y el fusible de cada una. La primera conserva el borne "L" (y el estado
// con el id del pilar), así pasar de monofásico a trifásico no cambia lo ya conectado.
import type { Componente } from "../../../escena/tipos";
import type { DefinicionBorne } from "../../tipos";
import type { EstadoElectrico } from "./tipos";
import { bool } from "./valores";

export type BorneFase = "L" | "L2" | "L3";

export interface FasePilar {
  borne: BorneFase;
  etiqueta: string;
  angulo: number;
  /** Parámetro que dice si el fusible está puesto. */
  parametro: string;
}

const FASES: FasePilar[] = [
  { borne: "L", etiqueta: "L1", angulo: 0, parametro: "cerrado" },
  { borne: "L2", etiqueta: "L2", angulo: -120, parametro: "cerradoL2" },
  { borne: "L3", etiqueta: "L3", angulo: 120, parametro: "cerradoL3" },
];

export function esTrifasico(c: Componente): boolean {
  return c.tipo === "pilar" && c.parametros.suministro === "tri";
}

export function fasesPilar(c: Componente): FasePilar[] {
  return esTrifasico(c) ? FASES : [{ ...FASES[0], etiqueta: "L" }];
}

/** Id con que se guarda el estado del fusible de una fase ("pilar", "pilar/L2", "pilar/L3"). */
export function idFusible(pilarId: string, borne: BorneFase): string {
  return borne === "L" ? pilarId : `${pilarId}/${borne}`;
}

export function fusibleCerrado(c: Componente, fase: FasePilar, estado: EstadoElectrico): boolean {
  return bool(c, fase.parametro, true) && !estado.protecciones[idFusible(c.id, fase.borne)]?.disparado;
}

export function neutroCortado(c: Componente): boolean {
  return esTrifasico(c) && bool(c, "neutroCortado", false);
}

export function bornesPilar(c: Componente): DefinicionBorne[] {
  return [...fasesPilar(c).map((f) => ({ id: f.borne, etiqueta: f.etiqueta })), { id: "N", etiqueta: "N" }, { id: "PE", etiqueta: "PE" }].map(
    (b) => ({ ...b, lado: "abajo" as const }),
  );
}
