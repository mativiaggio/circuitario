// Conexión detallada: los componentes con interior reciben los cables en un único borne de
// entrada y cada punta se conecta por dentro. Funciones puras sobre la escena.
import { BORNE_ENTRADA, conexionDetallada, type Escena, type ExtremoCable } from "../escena/tipos";
import type { DefinicionComponente, PuntaCable } from "../modulos/tipos";

type Extremo = "desde" | "hasta";
const EXTREMOS: Extremo[] = ["desde", "hasta"];
const otro = (x: Extremo): Extremo => (x === "desde" ? "hasta" : "desde");

export function usaInterior(def: DefinicionComponente | undefined, escena: Escena): boolean {
  return !!def?.Interior && conexionDetallada(escena);
}

/** Borne de React Flow donde se dibuja la punta. */
export function borneParaDibujar(def: DefinicionComponente | undefined, escena: Escena, borne: string): string {
  return usaInterior(def, escena) ? BORNE_ENTRADA : borne;
}

export function necesitaBorneEntrada(escena: Escena, componenteId: string): boolean {
  return contarSueltas(escena, componenteId) > 0;
}

export function contarSueltas(escena: Escena, componenteId: string): number {
  let n = 0;
  for (const c of escena.cables) {
    for (const x of EXTREMOS) if (c[x].componenteId === componenteId && c[x].borne === BORNE_ENTRADA) n++;
  }
  return n;
}

export function puntasDe(escena: Escena, componenteId: string, definiciones: Record<string, DefinicionComponente>): PuntaCable[] {
  const nombreDe = (id: string) => {
    const comp = escena.componentes.find((c) => c.id === id);
    return comp ? (definiciones[comp.tipo]?.nombre ?? comp.tipo) : id;
  };
  const etiquetaDe = (e: ExtremoCable) => {
    if (e.borne === BORNE_ENTRADA) return null;
    const comp = escena.componentes.find((c) => c.id === e.componenteId);
    const b = comp && definiciones[comp.tipo]?.bornes.find((x) => x.id === e.borne);
    return b?.etiqueta ?? e.borne;
  };
  const puntas: PuntaCable[] = [];
  for (const c of escena.cables) {
    for (const x of EXTREMOS) {
      const e = c[x];
      if (e.componenteId !== componenteId) continue;
      const lejos = c[otro(x)];
      const etiqueta = etiquetaDe(lejos);
      puntas.push({
        cableId: c.id,
        extremo: x,
        color: c.color,
        origen: etiqueta ? `${nombreDe(lejos.componenteId)} · ${etiqueta}` : nombreDe(lejos.componenteId),
        borne: e.borne,
        flojo: !!e.flojo,
      });
    }
  }
  return puntas;
}

function cambiarExtremo(escena: Escena, cableId: string, x: Extremo, f: (e: ExtremoCable) => ExtremoCable): Escena {
  return { ...escena, cables: escena.cables.map((c) => (c.id === cableId ? { ...c, [x]: f(c[x]) } : c)) };
}

/** Lleva la punta a un borne; queda floja hasta que se ajuste. Con BORNE_ENTRADA, la suelta. */
export function conectarPunta(escena: Escena, cableId: string, x: Extremo, borne: string): Escena {
  return cambiarExtremo(escena, cableId, x, (e) =>
    borne === BORNE_ENTRADA ? { componenteId: e.componenteId, borne } : { componenteId: e.componenteId, borne, flojo: true },
  );
}

export function ajustarPunta(escena: Escena, cableId: string, x: Extremo, flojo: boolean): Escena {
  return cambiarExtremo(escena, cableId, x, (e) =>
    flojo ? { ...e, flojo: true } : { componenteId: e.componenteId, borne: e.borne },
  );
}
