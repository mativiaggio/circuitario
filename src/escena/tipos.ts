// Modelo de datos de la escena (ERS sección 4). Es lo único que se guarda.

export type ValorParametro = number | string | boolean;

export interface Escena {
  version: 1;
  modulo: "electricidad";
  config: { escalaMetrosPorPx: number };
  componentes: Componente[];
  cables: Cable[];
}

export interface Componente {
  id: string;
  tipo: string;
  x: number;
  y: number;
  parametros: Record<string, ValorParametro>;
}

export interface ExtremoCable {
  componenteId: string;
  borne: string;
}

export const COLORES_CABLE = ["marron", "rojo", "negro", "celeste", "verdeAmarillo"] as const;
export type ColorCable = (typeof COLORES_CABLE)[number];

export const SECCIONES_CABLE = [1, 1.5, 2.5, 4, 6] as const;
export type SeccionCable = (typeof SECCIONES_CABLE)[number];

export interface Cable {
  id: string;
  desde: ExtremoCable;
  hasta: ExtremoCable;
  color: ColorCable;
  seccionMm2: SeccionCable;
}

export const ESCALA_POR_DEFECTO = 0.02;

export function crearEscenaVacia(): Escena {
  return {
    version: 1,
    modulo: "electricidad",
    config: { escalaMetrosPorPx: ESCALA_POR_DEFECTO },
    componentes: [],
    cables: [],
  };
}

let contador = 0;
export function nuevoId(prefijo: string): string {
  contador += 1;
  return `${prefijo}-${Date.now().toString(36)}-${contador.toString(36)}`;
}
