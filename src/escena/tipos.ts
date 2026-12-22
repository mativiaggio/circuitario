// Modelo de datos de la escena (ERS sección 4). Es lo único que se guarda.

export type ValorParametro = number | string | boolean;

export interface Escena {
  version: 1;
  modulo: "electricidad";
  config: {
    escalaMetrosPorPx: number;
    /** Si falta, vale true: los componentes con interior se conectan por dentro. */
    conexionDetallada?: boolean;
  };
  componentes: Componente[];
  cables: Cable[];
  /** Caños que unen componentes; los cables van por dentro. Si falta, no hay. */
  conductos?: Conducto[];
}

export interface Conducto {
  id: string;
  /** Componentes que une. */
  desde: string;
  hasta: string;
  /** `largo` en metros (0 o ausente: según el dibujo); el resto lo define el módulo. */
  parametros: Record<string, ValorParametro>;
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
  /** Borne real, o BORNE_ENTRADA si la punta llegó al componente pero no está conectada. */
  borne: string;
  /** Tornillo sin ajustar. Si falta, está firme. */
  flojo?: boolean;
}

/** Punta suelta: el cable llegó al componente pero no está conectada a ningún borne. */
export const BORNE_ENTRADA = "entrada";

export function conexionDetallada(escena: Escena): boolean {
  return escena.config.conexionDetallada ?? true;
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
  /** Conductos elegidos a mano, en orden. Vacío: por fuera. Si falta: el recorrido más corto. */
  ruta?: string[];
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
