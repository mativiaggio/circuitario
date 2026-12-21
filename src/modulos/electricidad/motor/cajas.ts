// Caja de embutir con bastidor: 3 o 6 lugares con módulos a elección. Para simular, cada caja se
// expande en componentes conocidos (tecla de un punto, de combinación, toma) con id "<caja>/m<n>".
import { BORNE_ENTRADA, type Componente, type Escena, type ExtremoCable, type ValorParametro } from "../../../escena/tipos";
import { T } from "../../../textos";
import type { DefinicionBorne } from "../../tipos";
import type { ResultadoComponente, ResultadoElectrico } from "./tipos";

export type ModuloCaja = "vacio" | "punto" | "combinacion" | "toma";
export const MODULOS_CAJA: ModuloCaja[] = ["vacio", "punto", "combinacion", "toma"];

/** Por cada módulo: tipo de componente equivalente, bornes en el orden del aparato y sus parámetros. */
const MODULOS: Record<Exclude<ModuloCaja, "vacio">, {
  tipo: string;
  bornes: { id: string; etiqueta: string }[];
  parametros: Record<string, ValorParametro>;
}> = {
  punto: { tipo: "llave1", bornes: [{ id: "A", etiqueta: "A" }, { id: "B", etiqueta: "B" }], parametros: { cerrada: false } },
  combinacion: {
    tipo: "llaveCombinacion",
    bornes: [{ id: "C", etiqueta: "C" }, { id: "1", etiqueta: "1" }, { id: "2", etiqueta: "2" }],
    parametros: { posicion: 1 },
  },
  toma: {
    tipo: "toma",
    bornes: [{ id: "L", etiqueta: "L" }, { id: "PE", etiqueta: "PE" }, { id: "N", etiqueta: "N" }],
    // Una toma recién puesta no tiene nada enchufado; al enchufar, el artefacto es de 1000 W.
    parametros: { enchufado: false, potencia: 1000, fugaMa: 0 },
  },
};

export const SEPARADOR_SUB = "/";

export function lugaresDe(c: Componente): number {
  return c.parametros.tamano === "10x10" ? 6 : 3;
}

export function moduloEn(c: Componente, lugar: number): ModuloCaja {
  const m = c.parametros[`m${lugar}`];
  return MODULOS_CAJA.includes(m as ModuloCaja) ? (m as ModuloCaja) : "vacio";
}

/** Bornes de la caja según los módulos que tiene puestos: "m<n>_<borne>". */
export function bornesCaja(c: Componente): DefinicionBorne[] {
  const bornes: DefinicionBorne[] = [];
  for (let n = 1; n <= lugaresDe(c); n++) {
    const m = moduloEn(c, n);
    if (m === "vacio") continue;
    for (const b of MODULOS[m].bornes) bornes.push({ id: `m${n}_${b.id}`, etiqueta: `${n}${b.etiqueta}`, lado: "abajo" });
  }
  return bornes;
}

/** Parámetros del módulo n, tomados de los que tienen prefijo "m<n>_". */
export function parametrosModulo(c: Componente, lugar: number): Record<string, ValorParametro> {
  const m = moduloEn(c, lugar);
  if (m === "vacio") return {};
  const p: Record<string, ValorParametro> = { ...MODULOS[m].parametros };
  for (const k of Object.keys(p)) {
    const v = c.parametros[`m${lugar}_${k}`];
    if (v !== undefined) p[k] = v;
  }
  return p;
}

export interface Expansion {
  escena: Escena;
  /** Subcomponente → caja y lugar ("m1"…"m6"). */
  modulos: Map<string, { cajaId: string; lugar: string; modulo: ModuloCaja }>;
}

export function expandirCajas(escena: Escena): Expansion {
  const modulos: Expansion["modulos"] = new Map();
  const cajas = escena.componentes.filter((c) => c.tipo === "caja");
  if (cajas.length === 0) return { escena, modulos };

  const componentes = [...escena.componentes];
  const existentes = new Map<string, Set<string>>();
  for (const caja of cajas) {
    existentes.set(caja.id, new Set(bornesCaja(caja).map((b) => b.id)));
    for (let n = 1; n <= lugaresDe(caja); n++) {
      const m = moduloEn(caja, n);
      if (m === "vacio") continue;
      const id = `${caja.id}${SEPARADOR_SUB}m${n}`;
      componentes.push({ id, tipo: MODULOS[m].tipo, x: caja.x, y: caja.y, parametros: parametrosModulo(caja, n) });
      modulos.set(id, { cajaId: caja.id, lugar: `m${n}`, modulo: m });
    }
  }

  const reescribir = (e: ExtremoCable): ExtremoCable => {
    const bornes = existentes.get(e.componenteId);
    if (!bornes || e.borne === BORNE_ENTRADA) return e;
    // Un borne que ya no está (se cambió o sacó el módulo) deja la punta suelta.
    if (!bornes.has(e.borne)) return { componenteId: e.componenteId, borne: BORNE_ENTRADA };
    const [lugar, ...resto] = e.borne.split("_");
    const nuevo: ExtremoCable = { componenteId: `${e.componenteId}${SEPARADOR_SUB}${lugar}`, borne: resto.join("_") };
    if (e.flojo) nuevo.flojo = true;
    return nuevo;
  };
  const cables = escena.cables.map((c) => ({ ...c, desde: reescribir(c.desde), hasta: reescribir(c.hasta) }));
  return { escena: { ...escena, componentes, cables }, modulos };
}

/** Junta los resultados de los módulos en el de su caja y saca los subcomponentes del resultado. */
export function juntarCajas(resultado: ResultadoElectrico, expansion: Expansion): ResultadoElectrico {
  if (expansion.modulos.size === 0) return resultado;
  const componentes = { ...resultado.componentes };
  for (const [subId, { cajaId, lugar, modulo }] of expansion.modulos) {
    const sub = componentes[subId];
    delete componentes[subId];
    const caja = componentes[cajaId];
    if (!sub || !caja) continue;
    const prefijo = `${T.electricidad.lugar} ${lugar.slice(1)} · ${T.electricidad.modulosCaja[modulo]}`;
    const junta: ResultadoComponente = {
      ...caja,
      modulos: { ...caja.modulos, [lugar]: sub },
      medidas: [...caja.medidas, ...sub.medidas.map((m) => ({ ...m, etiqueta: `${prefijo}: ${m.etiqueta}` }))],
      corriente: Math.max(caja.corriente, sub.corriente),
      potencia: (caja.potencia ?? 0) + (sub.potencia ?? 0),
    };
    if (sub.avisos?.length) junta.avisos = [...(caja.avisos ?? []), ...sub.avisos.map((a) => `${prefijo}: ${a}`)];
    if (sub.bornesQuemados?.length) {
      junta.bornesQuemados = [...(caja.bornesQuemados ?? []), ...sub.bornesQuemados.map((b) => `${lugar}_${b}`)];
    }
    componentes[cajaId] = junta;
  }
  return { ...resultado, componentes };
}

/** "tocar@m3" sobre la caja → "tocar" sobre su módulo del lugar 3. */
export function accionDeModulo(componenteId: string, nombre: string): { componenteId: string; nombre: string } {
  const i = nombre.indexOf("@");
  if (i < 0) return { componenteId, nombre };
  return { componenteId: `${componenteId}${SEPARADOR_SUB}${nombre.slice(i + 1)}`, nombre: nombre.slice(0, i) };
}
