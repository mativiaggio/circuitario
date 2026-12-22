// Contenedores: componentes que llevan módulos adentro (caja con bastidor, tablero). Para simular,
// cada módulo se expande en un componente conocido con id "<contenedor>/<lugar>" y después los
// resultados se juntan en el del contenedor. Los bornes del contenedor son "<lugar>_<borne>".
import { BORNE_ENTRADA, type Componente, type Escena, type ExtremoCable, type ValorParametro } from "../../../escena/tipos";
import type { DefinicionBorne } from "../../tipos";
import { modulosCaja } from "./cajas";
import { modulosDerivacion } from "./derivacion";
import { modulosTablero } from "./tablero";
import type { ResultadoComponente, ResultadoElectrico } from "./tipos";

export { modulosTablero };

export interface ModuloPuesto {
  /** Identificador del lugar, sin "_": "m2" en la caja, "f1c3" en el tablero. */
  lugar: string;
  /** Tipo del componente equivalente que se simula. */
  tipo: string;
  /** Rótulo corto para los bornes ("2" → "2L"). */
  rotulo: string;
  /** Para medidas y avisos: "Lugar 2 · Toma". */
  prefijo: string;
  bornes: { id: string; etiqueta: string; lado?: DefinicionBorne["lado"] }[];
  parametros: Record<string, ValorParametro>;
}

const MODULOS_DE: Record<string, (c: Componente) => ModuloPuesto[]> = {
  caja: modulosCaja,
  tablero: modulosTablero,
  cajaDerivacion: modulosDerivacion,
};

export const SEPARADOR_SUB = "/";

export function esContenedor(c: Componente): boolean {
  return c.tipo in MODULOS_DE;
}

export function modulosDe(c: Componente): ModuloPuesto[] {
  return MODULOS_DE[c.tipo]?.(c) ?? [];
}

/** Bornes del contenedor según los módulos que tiene puestos. */
export function bornesContenedor(c: Componente): DefinicionBorne[] {
  return modulosDe(c).flatMap((m) =>
    m.bornes.map((b) => ({ id: `${m.lugar}_${b.id}`, etiqueta: `${m.rotulo}${b.etiqueta}`, lado: b.lado ?? "abajo" })),
  );
}

/** Parámetros del módulo: los suyos por defecto, pisados por los "<lugar>_<parámetro>" del contenedor. */
export function parametrosConPrefijo(
  c: Componente,
  lugar: string,
  porDefecto: Record<string, ValorParametro>,
): Record<string, ValorParametro> {
  const p: Record<string, ValorParametro> = { ...porDefecto };
  for (const k of Object.keys(p)) {
    const v = c.parametros[`${lugar}_${k}`];
    // Solo los valores del tipo que espera el aparato: "" (ajuste borrado) o uno de otro aparato no.
    if (v !== undefined && v !== "" && typeof v === typeof p[k]) p[k] = v;
  }
  return p;
}

export interface Expansion {
  escena: Escena;
  /** Subcomponente → contenedor y lugar. */
  modulos: Map<string, { contenedorId: string; lugar: string; prefijo: string }>;
}

export function expandirContenedores(escena: Escena): Expansion {
  const modulos: Expansion["modulos"] = new Map();
  const contenedores = escena.componentes.filter(esContenedor);
  if (contenedores.length === 0) return { escena, modulos };

  const componentes = [...escena.componentes];
  const existentes = new Map<string, Set<string>>();
  for (const cont of contenedores) {
    existentes.set(cont.id, new Set(bornesContenedor(cont).map((b) => b.id)));
    for (const m of modulosDe(cont)) {
      const id = `${cont.id}${SEPARADOR_SUB}${m.lugar}`;
      componentes.push({ id, tipo: m.tipo, x: cont.x, y: cont.y, parametros: m.parametros });
      modulos.set(id, { contenedorId: cont.id, lugar: m.lugar, prefijo: m.prefijo });
    }
  }

  const reescribir = (e: ExtremoCable): ExtremoCable => {
    const bornes = existentes.get(e.componenteId);
    if (!bornes || e.borne === BORNE_ENTRADA) return e;
    // Un borne que ya no está (se cambió o sacó el módulo) deja la punta suelta.
    if (!bornes.has(e.borne)) return { componenteId: e.componenteId, borne: BORNE_ENTRADA };
    const i = e.borne.indexOf("_");
    const nuevo: ExtremoCable = {
      componenteId: `${e.componenteId}${SEPARADOR_SUB}${e.borne.slice(0, i)}`,
      borne: e.borne.slice(i + 1),
    };
    if (e.flojo) nuevo.flojo = true;
    return nuevo;
  };
  const cables = escena.cables.map((c) => ({ ...c, desde: reescribir(c.desde), hasta: reescribir(c.hasta) }));
  return { escena: { ...escena, componentes, cables }, modulos };
}

/** Borne como lo ve el motor: el de un contenedor pasa al de su módulo. */
export function borneExpandido(componenteId: string, borne: string, expansion: Expansion): { componenteId: string; borne: string } {
  const i = borne.indexOf("_");
  const sub = `${componenteId}${SEPARADOR_SUB}${borne.slice(0, i)}`;
  return i > 0 && expansion.modulos.has(sub) ? { componenteId: sub, borne: borne.slice(i + 1) } : { componenteId, borne };
}

/** Junta los resultados de los módulos en el de su contenedor y saca los subcomponentes. */
export function juntarContenedores(resultado: ResultadoElectrico, expansion: Expansion): ResultadoElectrico {
  if (expansion.modulos.size === 0) return resultado;
  const componentes = { ...resultado.componentes };
  for (const [subId, { contenedorId, lugar, prefijo }] of expansion.modulos) {
    const sub = componentes[subId];
    delete componentes[subId];
    const cont = componentes[contenedorId];
    if (!sub || !cont) continue;
    const junta: ResultadoComponente = {
      ...cont,
      modulos: { ...cont.modulos, [lugar]: sub },
      medidas: [...cont.medidas, ...sub.medidas.map((m) => ({ ...m, etiqueta: `${prefijo}: ${m.etiqueta}` }))],
      corriente: Math.max(cont.corriente, sub.corriente),
      potencia: (cont.potencia ?? 0) + (sub.potencia ?? 0),
    };
    if (sub.avisos?.length) junta.avisos = [...(cont.avisos ?? []), ...sub.avisos.map((a) => `${prefijo}: ${a}`)];
    if (sub.bornesQuemados?.length) {
      junta.bornesQuemados = [...(cont.bornesQuemados ?? []), ...sub.bornesQuemados.map((b) => `${lugar}_${b}`)];
    }
    componentes[contenedorId] = junta;
  }
  return { ...resultado, componentes };
}

/** "tocar@m3" sobre la caja → "tocar" sobre su módulo del lugar m3. */
export function accionDeModulo(componenteId: string, nombre: string): { componenteId: string; nombre: string } {
  const i = nombre.indexOf("@");
  if (i < 0) return { componenteId, nombre };
  return { componenteId: `${componenteId}${SEPARADOR_SUB}${nombre.slice(i + 1)}`, nombre: nombre.slice(0, i) };
}
