// Instrumentos: multímetro, pinza amperimétrica y buscapolo. Miden sobre el circuito resuelto con
// el estado actual, sin modificarlo.
import type { Escena } from "../../../escena/tipos";
import { T } from "../../../textos";
import type { Instrumento, Lectura, PuntaMedicion } from "../../tipos";
import { CONFIG_MOTOR as K } from "./config";
import { prepararEscena } from "./canalizacion";
import { eficaz } from "./fasores";
import { borneExpandido } from "./contenedores";
import { fmtCorriente, fmtNumero, fmtTension, resolver, tensionNodos, type Resuelto } from "./paso";
import { resolverCircuito } from "./solver";
import type { EstadoElectrico } from "./tipos";

const M = T.electricidad.medicion;

export const INSTRUMENTOS: Instrumento[] = [
  {
    id: "multimetro",
    nombre: M.multimetro,
    ayuda: M.ayudaMultimetro,
    objetivo: "borne",
    puntas: 2,
    modos: [
      { id: "tension", nombre: M.tension },
      { id: "continuidad", nombre: M.continuidad },
    ],
  },
  { id: "pinzaAmperimetrica", nombre: M.pinzaAmperimetrica, ayuda: M.ayudaPinza, objetivo: "cable", puntas: 1 },
  { id: "buscapolo", nombre: M.buscapolo, ayuda: M.ayudaBuscapolo, objetivo: "borne", puntas: 1 },
];

const SIN_LECTURA: Lectura = { texto: M.sinLectura, valor: null, tono: "normal" };

export function medir(
  escena: Escena,
  estado: EstadoElectrico,
  instrumento: string,
  modo: string | undefined,
  puntas: PuntaMedicion[],
): Lectura {
  const expansion = prepararEscena(escena);
  let r: Resuelto;
  try {
    r = resolver(expansion.escena, estado);
    const nodos = puntas.map((p) => {
      if (!("borne" in p)) return undefined;
      const b = borneExpandido(p.componenteId, p.borne, expansion);
      return r.construido.nodoDe(b.componenteId, b.borne);
    });
    switch (instrumento) {
      case "multimetro": {
        const [a, b] = nodos;
        if (a === undefined || b === undefined) return SIN_LECTURA;
        return modo === "continuidad" ? continuidad(r, a, b) : tension(r, a, b);
      }
      case "buscapolo":
        return nodos[0] === undefined ? SIN_LECTURA : buscapolo(r, nodos[0]);
      case "pinzaAmperimetrica": {
        const p = puntas[0];
        return p && "cableId" in p ? pinza(r, p.cableId) : SIN_LECTURA;
      }
    }
  } catch {
    // Circuito sin solución: el aviso ya lo da la simulación.
  }
  return SIN_LECTURA;
}

function tension(r: Resuelto, a: number, b: number): Lectura {
  const valor = Math.abs(eficaz(tensionNodos(r, a, b)));
  return { texto: fmtTension(valor), valor, tono: "normal" };
}

function buscapolo(r: Resuelto, n: number): Lectura {
  const valor = Math.abs(eficaz(tensionNodos(r, n, r.construido.tierra)));
  return valor >= K.medicion.buscapolo
    ? { texto: M.prende, valor, detalle: M.hayFase, tono: "activo" }
    : { texto: M.apagado, valor, detalle: M.noHayFase, tono: "normal" };
}

function pinza(r: Resuelto, cableId: string): Lectura {
  const i = r.construido.etiquetas.findIndex((e) => e.tipo === "cable" && e.id === cableId);
  if (i < 0) return SIN_LECTURA;
  const valor = Math.abs(eficaz(r.corrientes[i]));
  return { texto: fmtCorriente(valor), valor, tono: "normal" };
}

/** Con las fuentes en cero, aplica 1 V entre las puntas: la corriente da la resistencia. */
function continuidad(r: Resuelto, a: number, b: number): Lectura {
  const { tierra } = r.construido;
  const hayTension = [tensionNodos(r, a, b), tensionNodos(r, a, tierra), tensionNodos(r, b, tierra)].some(
    (v) => Math.abs(eficaz(v)) > K.medicion.sinTension,
  );
  if (hayTension) return { texto: "⚠", valor: null, detalle: M.conTension, tono: "peligro" };
  let valor = 0;
  if (a !== b) {
    const { circuito } = r.construido;
    const fuentes = [...circuito.fuentes.map((f) => ({ ...f, v: 0, vi: 0 })), { a, b, v: 1 }];
    const i = resolverCircuito({ ...circuito, fuentes }).corrientesFuentes.at(-1)!;
    valor = 1 / Math.max(1e-12, Math.abs(i));
  }
  if (valor >= K.medicion.abierto) return { texto: M.abierto, valor, detalle: M.sinContinuidad, tono: "normal" };
  const texto = `${fmtNumero(valor)} Ω`;
  return valor <= K.medicion.continuidad
    ? { texto, valor, detalle: M.hayContinuidad, tono: "activo" }
    : { texto, valor, detalle: M.conResistencia, tono: "normal" };
}
