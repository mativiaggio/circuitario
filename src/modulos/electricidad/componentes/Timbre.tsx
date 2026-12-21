// Timbre (chicharra): campana con ondas mientras le llega tensión. Con "sonido" activado, zumba de
// verdad con un oscilador del navegador (sin archivos ni conexiones externas).
import { useEffect } from "react";
import { T } from "../../../textos";
import type { VistaProps } from "../../tipos";
import type { ResultadoComponente } from "../motor/tipos";

type Props = VistaProps<ResultadoComponente>;
const TB = T.electricidad.timbre;

/** Un solo contexto de audio para todos los timbres; el navegador lo habilita tras un clic del usuario. */
let audio: AudioContext | null = null;

function useZumbido(activo: boolean) {
  useEffect(() => {
    if (!activo || typeof AudioContext === "undefined") return;
    audio ??= new AudioContext();
    const ctx = audio;
    // Creado fuera de un clic, el navegador lo deja suspendido: se reanuda cada vez que suena.
    if (ctx.state === "suspended") void ctx.resume();
    const oscilador = ctx.createOscillator();
    const volumen = ctx.createGain();
    // Una chicharra: onda cuadrada grave (dos veces la frecuencia de la red), a bajo volumen.
    oscilador.type = "square";
    oscilador.frequency.value = 100;
    volumen.gain.value = 0.04;
    oscilador.connect(volumen).connect(ctx.destination);
    oscilador.start();
    return () => {
      oscilador.stop();
      oscilador.disconnect();
      volumen.disconnect();
    };
  }, [activo]);
}

export function Timbre(p: Props) {
  const sonando = !!p.resultado?.sonando;
  useZumbido(sonando && p.componente.parametros.sonido === true);
  return (
    <div className={`v-timbre ${sonando ? "sonando" : ""}`} role="img" aria-label={sonando ? TB.sonando : TB.callado}>
      <svg viewBox="0 0 64 44" aria-hidden>
        <g className="v-timbre-ondas">
          <path d="M12 12c-4 4-4 12 0 16" />
          <path d="M6 7c-7 7-7 19 0 26" />
          <path d="M52 12c4 4 4 12 0 16" />
          <path d="M58 7c7 7 7 19 0 26" />
        </g>
        <g className="v-timbre-campana">
          <path d="M32 5a2 2 0 0 1 2 2v1.2a10 10 0 0 1 8 9.8V25l3 4H19l3-4v-7a10 10 0 0 1 8-9.8V7a2 2 0 0 1 2-2Z" />
          <path d="M28.5 32a3.5 3.5 0 0 0 7 0" />
        </g>
      </svg>
      <div className="v-sub">{sonando ? TB.sonando : TB.callado}</div>
    </div>
  );
}

/** Módulos que solo viven dentro de una caja: si aparecen sueltos (escena vieja o importada), un rótulo. */
export function ModuloSuelto(p: Props) {
  return <div className="v-sub">{p.resultado?.medidas[0]?.valor ?? ""}</div>;
}
