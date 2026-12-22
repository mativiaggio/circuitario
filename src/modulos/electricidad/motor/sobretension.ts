// Artefactos que se queman: por una tensión demasiado alta un rato (neutro cortado) o por un rayo.
// Los umbrales y la regla del rayo son criterios propios del simulador.
import type { Componente, Escena } from "../../../escena/tipos";
import { fasesPilar, fusibleCerrado } from "./acometida";
import { encendida, esCarga } from "./cargas";
import { CONFIG_MOTOR as K } from "./config";
import { llegaATierra, tensionEntre, type Resuelto } from "./paso";
import type { CausaQuemado, EstadoElectrico } from "./tipos";
import { bool, num } from "./valores";

const LN: [string, string][] = [["L", "N"]];
const AB: [string, string][] = [["A", "B"]];

/** Entre qué bornes está la carga de cada artefacto que se puede quemar. */
export function bornesCarga(tipo: string): [string, string][] {
  if (esCarga(tipo)) return LN;
  switch (tipo) {
    case "toma":
    case "tomaUsb":
    case "tuboLed":
    case "luzEmergencia":
      return LN;
    case "lampara":
    case "timbre":
      return AB;
    case "calefactorTrifasico":
      return [["L", "N"], ["L2", "N"], ["L3", "N"]];
  }
  return [];
}

/** Si el artefacto está conectado a su circuito (prendido o enchufado), tenga tensión o no. */
export function cargaPrendida(c: Componente): boolean {
  if (c.tipo === "toma") return bool(c, "enchufado", true) && num(c, "potencia", 0) > 0;
  if (c.tipo === "tomaUsb") return bool(c, "celular", false);
  return bornesCarga(c.tipo).length > 0 && encendida(c);
}

/** Suma el tiempo con demasiada tensión y marca los que no aguantaron más. */
export function acumularSobretension(escena: Escena, estado: EstadoElectrico, r: Resuelto, dt: number) {
  const sobretensiones: Record<string, number> = {};
  const quemados = { ...estado.quemados };
  for (const c of escena.componentes) {
    if (quemados[c.id] || !cargaPrendida(c)) continue;
    const v = Math.max(...bornesCarga(c.tipo).map(([a, b]) => Math.abs(tensionEntre(r, c.id, a, b))));
    if (v <= K.sobretension.umbral) continue;
    sobretensiones[c.id] = (estado.sobretensiones?.[c.id] ?? 0) + dt;
    if (sobretensiones[c.id] >= K.sobretension.segundos - 1e-6) quemados[c.id] = "sobretension";
  }
  return { sobretensiones, quemados };
}

/** Partes por las que sigue la fase: polos, contactos y cables; no las cargas ni la tierra. */
const CONDUCE = /^(L\d?|N|contacto\d*)$/;

function unidosA(r: Resuelto, inicio: number): Set<number> {
  const vecinos = new Map<number, number[]>();
  const unir = (a: number, b: number) => void vecinos.set(a, [...(vecinos.get(a) ?? []), b]);
  r.construido.circuito.resistencias.forEach(({ a, b }, i) => {
    const e = r.construido.etiquetas[i];
    if (e.tipo !== "cable" && !(e.tipo === "componente" && CONDUCE.test(e.parte))) return;
    unir(a, b);
    unir(b, a);
  });
  const vistos = new Set([inicio]);
  for (const n of vistos) for (const v of vecinos.get(n) ?? []) vistos.add(v);
  return vistos;
}

export function cartuchoAgotado(c: Componente, estado: EstadoElectrico): boolean {
  return (estado.descargas?.[c.id] ?? 0) >= Math.max(1, num(c, "rayos", K.rayosDescargador));
}

/**
 * Un rayo entra por todas las fases del pilar. En cada una, si hay un descargador con cartucho y
 * unido a tierra, la sobretensión se va por ahí; si no, quema lo que esté prendido en esa fase.
 */
export function caeRayo(escena: Escena, estado: EstadoElectrico, r: Resuelto, pilar: Componente) {
  const quemados: Record<string, CausaQuemado> = { ...estado.quemados };
  const actuaron = new Set<string>();
  const toca = (fase: Set<number>, id: string, borne: string) => {
    const n = r.construido.nodoDe(id, borne);
    return n !== undefined && fase.has(n);
  };
  for (const f of fasesPilar(pilar)) {
    const inicio = r.construido.nodoDe(pilar.id, f.borne);
    if (inicio === undefined || !fusibleCerrado(pilar, f, estado)) continue;
    const fase = unidosA(r, inicio);
    const descargadores = escena.componentes.filter(
      (c) =>
        c.tipo === "descargador" &&
        !cartuchoAgotado(c, estado) &&
        (toca(fase, c.id, "L") || toca(fase, c.id, "N")) &&
        llegaATierra(r, c.id, "PE"),
    );
    for (const d of descargadores) actuaron.add(d.id);
    if (descargadores.length > 0) continue;
    for (const c of escena.componentes) {
      if (quemados[c.id] || !cargaPrendida(c)) continue;
      const alcanzado = bornesCarga(c.tipo).some(
        ([a, b]) =>
          (toca(fase, c.id, a) || toca(fase, c.id, b)) && Math.abs(tensionEntre(r, c.id, a, b)) >= K.tensionMinimaAparato,
      );
      if (alcanzado) quemados[c.id] = "rayo";
    }
  }
  const descargas = { ...estado.descargas };
  for (const id of actuaron) descargas[id] = (descargas[id] ?? 0) + 1;
  return { quemados, descargas };
}

