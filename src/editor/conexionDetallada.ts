// Conexión detallada: los componentes con interior reciben los cables en un único borne de
// entrada y cada punta se conecta por dentro. Funciones puras sobre la escena.
import { BORNE_ENTRADA, conexionDetallada, type Escena, type ExtremoCable } from "../escena/tipos";
import { bornesDe, type DefinicionComponente, type PuntaCable } from "../modulos/tipos";
import type { Cable, Componente } from "../escena/tipos";
import { T } from "../textos";

type Extremo = "desde" | "hasta";
const EXTREMOS: Extremo[] = ["desde", "hasta"];
const otro = (x: Extremo): Extremo => (x === "desde" ? "hasta" : "desde");

export function usaInterior(def: DefinicionComponente | undefined, escena: Escena): boolean {
  return !!def?.Interior && conexionDetallada(escena);
}

/** Asa de dibujo, abajo del componente, para los cables que van a bornes de abajo. No es un borne. */
export const BORNE_ENTRADA_ABAJO = "entrada_abajo";

function bornesDibujo(def: DefinicionComponente, componente?: Componente) {
  return componente ? bornesDe(def, componente) : def.bornes;
}

/** Aparatos con bornes arriba y abajo (de riel): sus cables de abajo entran por abajo. */
export function tieneEntradaAbajo(def: DefinicionComponente | undefined, componente?: Componente): boolean {
  if (!def) return false;
  const bornes = bornesDibujo(def, componente);
  return bornes.some((b) => b.lado === "arriba") && bornes.some((b) => b.lado === "abajo");
}

/** Borne con que queda la punta al soltar un cable en un asa: la de abajo también es la entrada. */
export function borneDeConexion(asa: string): string {
  return asa === BORNE_ENTRADA_ABAJO ? BORNE_ENTRADA : asa;
}

/** Borne de React Flow donde se dibuja la punta. */
export function borneParaDibujar(
  def: DefinicionComponente | undefined,
  escena: Escena,
  borne: string,
  componente?: Componente,
): string {
  if (usaInterior(def, escena)) {
    const abajo =
      tieneEntradaAbajo(def, componente) && bornesDibujo(def!, componente).find((b) => b.id === borne)?.lado === "abajo";
    return abajo ? BORNE_ENTRADA_ABAJO : BORNE_ENTRADA;
  }
  // Un borne que ya no existe (se cambió el módulo) se dibuja en la entrada, como punta suelta.
  if (def && componente && !existeBorne(def, componente, borne)) return BORNE_ENTRADA;
  return borne;
}

function existeBorne(def: DefinicionComponente, componente: Componente, borne: string): boolean {
  return bornesDe(def, componente).some((b) => b.id === borne);
}

export function necesitaBorneEntrada(
  escena: Escena,
  componenteId: string,
  definiciones?: Record<string, DefinicionComponente>,
): boolean {
  return contarSueltas(escena, componenteId, definiciones) > 0;
}

/** Puntas sin borne: en la entrada o en un borne que el componente ya no tiene. */
export function contarSueltas(
  escena: Escena,
  componenteId: string,
  definiciones?: Record<string, DefinicionComponente>,
): number {
  const comp = escena.componentes.find((c) => c.id === componenteId);
  const def = comp && definiciones?.[comp.tipo];
  let n = 0;
  for (const c of escena.cables) {
    for (const x of EXTREMOS) {
      const e = c[x];
      if (e.componenteId !== componenteId) continue;
      if (e.borne === BORNE_ENTRADA || (def && comp && !existeBorne(def, comp, e.borne))) n++;
    }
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
    const def = comp && definiciones[comp.tipo];
    const b = def && bornesDe(def, comp).find((x) => x.id === e.borne);
    return b?.etiqueta ?? e.borne;
  };
  const propio = escena.componentes.find((c) => c.id === componenteId);
  const defPropio = propio && definiciones[propio.tipo];
  const puntas: PuntaCable[] = [];
  for (const c of escena.cables) {
    for (const x of EXTREMOS) {
      const e = c[x];
      if (e.componenteId !== componenteId) continue;
      const lejos = c[otro(x)];
      const etiqueta = etiquetaDe(lejos);
      // Un puente: las dos puntas están en este mismo componente.
      const esPuente = lejos.componenteId === componenteId;
      puntas.push({
        cableId: c.id,
        extremo: x,
        color: c.color,
        origen: esPuente
          ? etiqueta
            ? `${T.interior.puente} · ${etiqueta}`
            : T.interior.puente
          : etiqueta
            ? `${nombreDe(lejos.componenteId)} · ${etiqueta}`
            : nombreDe(lejos.componenteId),
        // Si el borne ya no existe (se cambió el módulo), la punta queda suelta para reconectarla.
        borne: defPropio && propio && e.borne !== BORNE_ENTRADA && !existeBorne(defPropio, propio, e.borne) ? BORNE_ENTRADA : e.borne,
        flojo: !!e.flojo,
        ...(esPuente ? { puente: true } : {}),
      });
    }
  }
  return puntas;
}

function cambiarExtremo(escena: Escena, cableId: string, x: Extremo, f: (e: ExtremoCable) => ExtremoCable): Escena {
  return { ...escena, cables: escena.cables.map((c) => (c.id === cableId ? { ...c, [x]: f(c[x]) } : c)) };
}

/** Lleva la punta a un borne; queda floja hasta que se ajuste. Con BORNE_ENTRADA, la suelta. */
/** Cable corto con las dos puntas sueltas en el componente: se conecta por dentro a dos bornes. */
export function agregarPuente(
  escena: Escena,
  componenteId: string,
  cable: { color: Cable["color"]; seccionMm2: Cable["seccionMm2"] },
  id: string,
): Escena {
  const punta = { componenteId, borne: BORNE_ENTRADA };
  return { ...escena, cables: [...escena.cables, { id, desde: { ...punta }, hasta: { ...punta }, ...cable }] };
}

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
