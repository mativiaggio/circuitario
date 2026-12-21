import type { Medida, ResultadoBase } from "../../tipos";

export type CausaDisparo = "sobrecarga" | "cortocircuito" | "fugaATierra" | "prueba";

export interface EstadoProteccion {
  disparado: boolean;
  causa: CausaDisparo | null;
  /** Energía térmica acumulada (0 a 1) de un termomagnético. */
  energia: number;
}

export interface EstadoElectrico {
  tiempo: number;
  protecciones: Record<string, EstadoProteccion>;
}

/** Resultado de simulación de un componente. */
export interface ResultadoComponente {
  medidas: Medida[];
  /** Tensión entre los bornes principales, en V. */
  tension: number;
  /** Corriente que lo atraviesa, en A. */
  corriente: number;
  /** Potencia disipada (cargas), en W. */
  potencia?: number;
  /** Lámpara: brillo de 0 a 1 y si se considera encendida. */
  brillo?: number;
  encendida?: boolean;
  /** TM e ID. */
  disparado?: boolean;
  causa?: CausaDisparo | null;
  /** TM: avance hacia el disparo térmico, de 0 a 1. */
  progresoTermico?: number;
  /** ID: corriente diferencial en A. */
  corrienteDiferencial?: number;
}

export interface ResultadoCable {
  medidas: Medida[];
  activo: boolean;
  corriente: number;
  largo: number;
  resistencia: number;
}

export interface ResultadoElectrico extends ResultadoBase<ResultadoComponente> {
  componentes: Record<string, ResultadoComponente>;
  cables: Record<string, ResultadoCable>;
}
