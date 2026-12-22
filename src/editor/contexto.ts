import type { CableNuevo } from "./Paleta";
import type { Reparto } from "./carriles";
import { createContext, useContext } from "react";
import type { Cable, Componente, Conducto, Escena, ValorParametro } from "../escena/tipos";
import type { DefinicionComponente, DefinicionConducto, Instrumento, MarcaPunta, PuntaMedicion, ResultadoBase } from "../modulos/tipos";
import type { Edge, Node } from "@xyflow/react";

export type NodoRF = Node<{ componente: Componente }, "componente">;
/** Recorrido por conductos: los componentes por los que pasa y, por tramo, cuánto se corre del eje. */
export interface RutaDibujo {
  paradas: string[];
  corrimientos: number[];
}
export type CableRF = Edge<{ cable: Cable; reparto?: Reparto; ruta?: RutaDibujo }, "cable">;
export type ConductoRF = Edge<{ conducto: Conducto; ancho: number }, "conducto">;
export type ArcoRF = CableRF | ConductoRF;

/** Asa invisible en el centro del componente, donde llegan los conductos. No es un borne. */
export const ASA_CONDUCTO = "conducto";

/** Lo que se tiene en la mano: cambia lo que hacen los clics en el área de trabajo. */
export type Herramienta =
  | { tipo: "pinza" }
  | { tipo: "conducto"; desde?: string }
  | { tipo: "instrumento"; instrumento: Instrumento; modo?: string; puntas: PuntaMedicion[] };

export interface ContextoEditor {
  escena: Escena;
  definiciones: Record<string, DefinicionComponente>;
  resultado: ResultadoBase;
  mostrarCorriente: boolean;
  cambiarParametros(componenteId: string, cambios: Record<string, ValorParametro>, campo?: string): void;
  accion(componenteId: string, nombre: string): void;
  abrirInterior(componenteId: string): void;
  conectarPunta(cableId: string, extremo: "desde" | "hasta", borne: string): void;
  ajustarPunta(cableId: string, extremo: "desde" | "hasta", flojo: boolean): void;
  /** Cable corto con las dos puntas sueltas dentro del componente. */
  agregarPuente(componenteId: string): void;
  /** Borra un cable (por ejemplo un puente, desde el interior). */
  borrarCable(cableId: string): void;
  /** Color y sección con que se tienden los cables nuevos y los puentes. */
  cableNuevo: CableNuevo;
  cambiarCableNuevo(c: CableNuevo): void;
  instrumentos: Instrumento[];
  conducto?: DefinicionConducto;
  herramienta: Herramienta | null;
  /** Toma una herramienta (o la suelta, con null). */
  tomar(h: Herramienta | null): void;
  /** Apoya la próxima punta del instrumento que se tiene en la mano. */
  apoyarPunta(p: PuntaMedicion): void;
  marcaBorne(componenteId: string, borne: string): MarcaPunta | null;
}

export const Contexto = createContext<ContextoEditor | null>(null);

export function useEditor(): ContextoEditor {
  const c = useContext(Contexto);
  if (!c) throw new Error("Falta el proveedor del editor");
  return c;
}

export const COLOR_CABLE_HEX: Record<string, string> = {
  marron: "#7c4a1e",
  rojo: "#dc2626",
  negro: "#111827",
  celeste: "#38bdf8",
  verdeAmarillo: "#16a34a",
};

export const GROSOR_CABLE: Record<number, number> = { 1: 2, 1.5: 2.5, 2.5: 3, 4: 3.75, 6: 4.5 };
