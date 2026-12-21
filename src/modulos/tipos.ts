// Contrato de módulo (ERS sección 5). El editor solo conoce esta interfaz.
import type { ComponentType } from "react";
import type { Componente, Escena, ValorParametro } from "../escena/tipos";

export interface DefinicionBorne {
  id: string;
  etiqueta: string;
  lado: "arriba" | "abajo" | "izquierda" | "derecha";
}

export type CampoParametro =
  | { id: string; etiqueta: string; tipo: "numero"; min: number; max: number; paso: number }
  | { id: string; etiqueta: string; tipo: "opciones"; opciones: { valor: ValorParametro; etiqueta: string }[] }
  | { id: string; etiqueta: string; tipo: "booleano" };

/** Una magnitud para mostrar en el panel de propiedades. */
export interface Medida {
  etiqueta: string;
  valor: string;
}

/** Lo mínimo que el editor necesita de cualquier resultado de simulación. */
export interface ResultadoBase<RC = unknown> {
  error: string | null;
  tiempo: number;
  componentes: Record<string, RC & { medidas: Medida[]; avisos?: string[] }>;
  cables: Record<string, { medidas: Medida[]; activo: boolean; avisos?: string[] }>;
}

export interface VistaProps<RC = unknown> {
  componente: Componente;
  resultado: (RC & { medidas: Medida[] }) | undefined;
  /** Cambia parámetros de la escena (pasa por deshacer/rehacer). */
  cambiarParametros(cambios: Record<string, ValorParametro>): void;
  /** Acción sobre el estado de simulación (rearmar, test). No pasa por deshacer. */
  accion(nombre: string): void;
}

/** Texto de ayuda que se muestra en la paleta y en el panel. */
export interface DescripcionComponente {
  queEs: string;
  queHace: string;
  comoSeUsa: string;
}

export interface DefinicionComponente<RC = unknown> {
  tipo: string;
  nombre: string;
  descripcion: DescripcionComponente;
  bornes: DefinicionBorne[];
  parametrosPorDefecto: Record<string, ValorParametro>;
  editorParametros: CampoParametro[];
  Vista: ComponentType<VistaProps<RC>>;
}

export interface Modulo<EstadoSim, RC> {
  id: string;
  componentes: DefinicionComponente<RC>[];
  estadoInicial(escena: Escena): EstadoSim;
  paso(escena: Escena, estado: EstadoSim, dt: number): { estado: EstadoSim; resultado: ResultadoBase<RC> };
  accion(estado: EstadoSim, componenteId: string, accion: string): EstadoSim;
}
