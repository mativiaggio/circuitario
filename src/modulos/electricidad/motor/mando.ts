// Aparatos que se accionan solos con tensión: contactor y automático de escalera.
import type { Componente, Escena } from "../../../escena/tipos";
import { CONFIG_MOTOR as K } from "./config";
import { tensionEntre, type Resuelto } from "./paso";
import type { EstadoElectrico } from "./tipos";
import { num } from "./valores";

/** Con histéresis: cierra con bastante tensión en la bobina y recién abre cuando cae mucho. */
export function bobinaAtraida(antes: boolean, tension: number): boolean {
  return Math.abs(tension) >= (antes ? K.contactor.tensionApertura : K.contactor.tensionCierre);
}

/**
 * Evalúa los contactores. Cada uno cambia una sola vez por paso (`cambiados` los recuerda): uno que
 * corta su propia bobina queda vibrando, como en la realidad, y no traba el cálculo.
 */
export function evaluarContactores(escena: Escena, estado: EstadoElectrico, r: Resuelto, cambiados: Set<string>) {
  const contactores = { ...estado.contactores };
  let cambio = false;
  for (const c of escena.componentes) {
    if (c.tipo !== "contactor" || cambiados.has(c.id)) continue;
    const antes = !!contactores[c.id];
    const ahora = bobinaAtraida(antes, tensionEntre(r, c.id, "A1", "A2"));
    if (ahora === antes) continue;
    contactores[c.id] = ahora;
    cambiados.add(c.id);
    cambio = true;
  }
  return { contactores, cambio };
}

export function duracionEscalera(c: Componente): number {
  return Math.min(10, Math.max(1, num(c, "minutos", K.automaticoEscalera.minutos))) * 60;
}

/** Mientras se pulsa, el tiempo vuelve a empezar; sin alimentación se pierde. */
export function evaluarEscaleras(escena: Escena, estado: EstadoElectrico, r: Resuelto, dt: number) {
  const temporizadores = { ...estado.temporizadores };
  let cambio = false;
  for (const c of escena.componentes) {
    if (c.tipo !== "automaticoEscalera") continue;
    const antes = temporizadores[c.id] ?? 0;
    const conTension = (borne: string) => Math.abs(tensionEntre(r, c.id, borne, "N")) >= K.tensionMinimaAparato;
    const resta = antes - dt;
    const ahora = !conTension("L") ? 0 : conTension("P") ? duracionEscalera(c) : resta > 1e-6 ? resta : 0;
    if (ahora > 0 !== antes > 0) cambio = true;
    temporizadores[c.id] = ahora;
  }
  return { temporizadores, cambio };
}
