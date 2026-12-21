// Termomagnético y diferencial (ERS 6.3 y 6.4).
import type { Componente } from "../../../escena/tipos";
import { num } from "./circuito";
import { CONFIG_MOTOR as K } from "./config";
import type { EstadoProteccion } from "./tipos";

export interface CorrientesPolos {
  /** Corriente del polo de fase, de L_in a L_out. */
  L: number;
  /** Corriente del polo de neutro, de N_in a N_out. */
  N: number;
}

export function estadoProteccionInicial(): EstadoProteccion {
  return { disparado: false, causa: null, energia: 0 };
}

/** Tiempo de disparo térmico para una corriente I (aproximación didáctica). */
export function tiempoDisparoTermico(i: number, inNominal: number): number {
  const r = i / inNominal;
  if (r <= K.termomagnetico.umbralTermico) return Infinity;
  return K.termomagnetico.constanteDisparo / (r * r - 1);
}

/**
 * Evalúa un termomagnético cerrado.
 * @param dt tiempo a integrar térmicamente (0 en las re-resoluciones del mismo paso).
 */
export function evaluarTermomagnetico(
  c: Componente,
  previo: EstadoProteccion,
  corrientes: CorrientesPolos,
  dt: number,
): EstadoProteccion {
  if (previo.disparado) return previo;
  const inNominal = num(c, "in", 16);
  const curva = String(c.parametros.curva ?? "C");
  const k = K.termomagnetico.kMagnetico[curva] ?? K.termomagnetico.kMagnetico.C;
  const i = Math.abs(corrientes.L);

  if (i >= k * inNominal) return { disparado: true, causa: "cortocircuito", energia: previo.energia };

  let energia = previo.energia;
  if (i > K.termomagnetico.umbralTermico * inNominal) {
    energia += dt / tiempoDisparoTermico(i, inNominal);
  } else {
    energia = Math.max(0, energia - dt / K.termomagnetico.tiempoEnfriamiento);
  }
  if (energia >= 1) return { disparado: true, causa: "sobrecarga", energia: 1 };
  return { disparado: false, causa: null, energia };
}

/** Corriente diferencial: lo que entra por un polo y no vuelve por el otro. */
export function corrienteDiferencial(corrientes: CorrientesPolos): number {
  // Ambas medidas de "in" a "out": en uso normal son opuestas y se cancelan.
  return Math.abs(corrientes.L + corrientes.N);
}

export function evaluarDiferencial(previo: EstadoProteccion, corrientes: CorrientesPolos): EstadoProteccion {
  if (previo.disparado) return previo;
  if (corrienteDiferencial(corrientes) >= K.diferencial.sensibilidad) {
    return { disparado: true, causa: "fugaATierra", energia: 0 };
  }
  return previo;
}
