// Deshacer/rehacer sobre la escena (RF-07). Lógica pura + hook.
import { useCallback, useState } from "react";
import type { Escena } from "../escena/tipos";

export const MAX_HISTORIAL = 100;
const VENTANA_FUSION_MS = 1500;

export interface Historial {
  pasado: Escena[];
  presente: Escena;
  futuro: Escena[];
  /** Último cambio fusionable: cambios seguidos con la misma clave se agrupan en un paso. */
  fusion: { clave: string; t: number } | null;
}

export function historialInicial(escena: Escena): Historial {
  return { pasado: [], presente: escena, futuro: [], fusion: null };
}

export function aplicarCambio(h: Historial, escena: Escena, fusionar?: string, ahora = Date.now()): Historial {
  if (escena === h.presente) return h;
  if (fusionar && h.fusion?.clave === fusionar && ahora - h.fusion.t < VENTANA_FUSION_MS) {
    return { ...h, presente: escena, futuro: [], fusion: { clave: fusionar, t: ahora } };
  }
  const pasado = [...h.pasado, h.presente].slice(-MAX_HISTORIAL);
  return { pasado, presente: escena, futuro: [], fusion: fusionar ? { clave: fusionar, t: ahora } : null };
}

export function deshacer(h: Historial): Historial {
  if (h.pasado.length === 0) return h;
  const previo = h.pasado[h.pasado.length - 1];
  return { pasado: h.pasado.slice(0, -1), presente: previo, futuro: [h.presente, ...h.futuro], fusion: null };
}

export function rehacer(h: Historial): Historial {
  if (h.futuro.length === 0) return h;
  const [siguiente, ...resto] = h.futuro;
  return { pasado: [...h.pasado, h.presente], presente: siguiente, futuro: resto, fusion: null };
}

export function useHistorial(inicial: () => Escena) {
  const [h, setH] = useState(() => historialInicial(inicial()));
  const aplicar = useCallback(
    (cambio: (e: Escena) => Escena, fusionar?: string) => setH((prev) => aplicarCambio(prev, cambio(prev.presente), fusionar)),
    [],
  );
  return {
    escena: h.presente,
    puedeDeshacer: h.pasado.length > 0,
    puedeRehacer: h.futuro.length > 0,
    aplicar,
    deshacer: useCallback(() => setH(deshacer), []),
    rehacer: useCallback(() => setH(rehacer), []),
  };
}
