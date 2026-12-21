// Contactos de las puntas de cable en los bornes: un tornillo flojo se calienta y se quema.
import type { ExtremoCable } from "../../../escena/tipos";
import { CONFIG_MOTOR as K } from "./config";
import type { EstadoContacto } from "./tipos";

export type { EstadoContacto };

export function claveContacto(cableId: string, extremo: "desde" | "hasta"): string {
  return `${cableId}:${extremo}`;
}

/** Componente, borne y ajuste: si cambia cualquiera, es otro contacto (como nuevo). */
export function firmaContacto(e: ExtremoCable): string {
  return `${e.componenteId}.${e.borne}|${e.flojo ? 1 : 0}`;
}

/**
 * Modelo térmico de primer orden: la sobretemperatura tiende a P·Rth con constante τ.
 * Si se cambia el borne o el ajuste (otra firma), el contacto vuelve a estar como nuevo.
 */
export function actualizarContacto(
  previo: EstadoContacto | undefined,
  firma: string,
  corriente: number,
  flojo: boolean,
  dt: number,
): EstadoContacto {
  const base = previo && previo.firma === firma ? previo : { temperatura: 0, quemado: false, firma };
  if (base.quemado) return base;
  const r = flojo ? K.contacto.resistenciaFlojo : 0;
  const potencia = corriente * corriente * r;
  const temperatura = base.temperatura + ((potencia * K.contacto.rth - base.temperatura) * dt) / K.contacto.tau;
  return { temperatura, quemado: temperatura >= K.contacto.umbralQuemado, firma };
}

/** El contacto de esa punta está quemado (y sigue siendo la misma conexión). */
export function estaQuemado(contactos: Record<string, EstadoContacto>, cableId: string, extremo: "desde" | "hasta", e: ExtremoCable): boolean {
  const c = contactos[claveContacto(cableId, extremo)];
  return !!c && c.quemado && c.firma === firmaContacto(e);
}
