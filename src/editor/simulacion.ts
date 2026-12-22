// Bucle de simulación (RF-40 a RF-42): genérico sobre cualquier módulo.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Escena } from "../escena/tipos";
import type { Lectura, Modulo, PuntaMedicion, ResultadoBase } from "../modulos/tipos";
import { T } from "../textos";

export const DT = 0.1; // s simulados por paso
const INTERVALO_MS = 100;

function resultadoConError<RC>(estadoTiempo: number): ResultadoBase<RC> {
  return { error: T.errores.motor, tiempo: estadoTiempo, componentes: {}, cables: {} };
}

export function useSimulacion<E, RC>(
  modulo: Modulo<E, RC>,
  escena: Escena,
  opciones: { pausado: boolean; velocidad: number },
) {
  const estadoRef = useRef<E>(modulo.estadoInicial(escena));
  const escenaRef = useRef(escena);
  escenaRef.current = escena;
  const [resultado, setResultado] = useState<ResultadoBase<RC>>(() => modulo.paso(escena, estadoRef.current, 0).resultado);

  const correr = useCallback(
    (dt: number, pasos: number) => {
      let ultimo: ResultadoBase<RC> | null = null;
      try {
        for (let i = 0; i < pasos; i++) {
          const r = modulo.paso(escenaRef.current, estadoRef.current, dt);
          estadoRef.current = r.estado;
          ultimo = r.resultado;
        }
      } catch (e) {
        console.error(e);
        ultimo = resultadoConError<RC>(0);
      }
      if (ultimo) setResultado(ultimo);
    },
    [modulo],
  );

  // Cualquier cambio en la escena se refleja de inmediato, aun en pausa.
  useEffect(() => correr(0, 1), [escena, correr]);

  useEffect(() => {
    if (opciones.pausado) return;
    const t = setInterval(() => correr(DT, opciones.velocidad), INTERVALO_MS);
    return () => clearInterval(t);
  }, [opciones.pausado, opciones.velocidad, correr]);

  const accion = useCallback(
    (componenteId: string, nombre: string) => {
      estadoRef.current = modulo.accion(estadoRef.current, componenteId, nombre);
      correr(0, 1);
    },
    [modulo, correr],
  );

  /** Lectura de un instrumento sobre el estado actual. Se pide en cada dibujo: nunca queda vieja. */
  const medir = (instrumento: string, modo: string | undefined, puntas: PuntaMedicion[]): Lectura | null =>
    modulo.medir?.(escena, estadoRef.current, instrumento, modo, puntas) ?? null;

  const reiniciar = useCallback(
    (nueva: Escena) => {
      estadoRef.current = modulo.estadoInicial(nueva);
    },
    [modulo],
  );

  return { resultado, accion, medir, reiniciar };
}
