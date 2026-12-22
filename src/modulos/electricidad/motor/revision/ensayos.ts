// Ensayos: hacen funcionar una copia de la instalación con el mismo motor que la simulación. Prueban
// la fuga a tierra, el cortocircuito y la caída de tensión sin tocar la escena del usuario.
import type { Cable, Componente, Escena } from "../../../../escena/tipos";
import { T } from "../../../../textos";
import { definicion } from "../../catalogo";
import { largoCable, type CableSimulado } from "../circuito";
import { CONFIG_MOTOR as K } from "../config";
import { CERO, eficaz } from "../fasores";
import { estadoInicial, fmtNumero, resolver, tensionNodos, type Resuelto } from "../paso";
import { estadoProteccionInicial, evaluarDiferencial } from "../protecciones";
import type { EstadoElectrico } from "../tipos";
import { num } from "../valores";
import { LIMITES } from "./limites";
import { conMotor, CONTACTOS, corrienteCarga, esConsumo, esTermica, type Alimentacion, type Circuito, type ModeloInstalacion, type Tramo } from "./modelo";
import { agrupada, enComponente, nombreCircuito, type Defecto, type Regla } from "./reglas";

const D = T.electricidad.revision.detalles;
type Ajustes = Map<string, Componente["parametros"]>;

/** Cómo tienen que estar las llaves del camino para que la tensión llegue a la carga. */
function llavesCerradas(a: Alimentacion): Ajustes {
  const ajustes: Ajustes = new Map();
  for (const { comp, de, a: hasta } of [...a.camino, ...a.caminoNeutro]) {
    const k = comp && CONTACTOS[comp.tipo]?.find((x) => (x.de === de && x.a === hasta) || (x.de === hasta && x.a === de));
    if (comp && k) ajustes.set(comp.id, { ...ajustes.get(comp.id), ...k.parametros });
  }
  return ajustes;
}

const PALANCAS = { cerrado: true, cerradoL2: true, cerradoL3: true, neutroCortado: false };

/** Copia lista para ensayar: protecciones y fusibles puestos, sin fugas ni fallas cargadas. */
function preparar(m: ModeloInstalacion, prendido: boolean, ajustes: Ajustes): Escena {
  const sacados = new Set(m.cortos.map((c) => c.cableId));
  return {
    ...m.escena,
    cables: m.escena.cables.filter((c) => !sacados.has(c.id)),
    componentes: m.escena.componentes.map((c) => {
      const consumo = esConsumo(c)
        ? { fugaMa: 0, falla: false, ...(prendido ? { encendido: true } : { encendido: false, enchufado: false, celular: false }) }
        // Siempre a la tensión nominal: el resultado no depende de la que se eligió para simular.
        : { ...PALANCAS, ...(c.tipo === "pilar" || c.tipo === "red" ? { tension: K.tensionRed } : {}) };
      return { ...c, parametros: { ...c.parametros, ...consumo, ...ajustes.get(c.id) } };
    }),
  };
}

/** Contactores y temporizadores accionados, y motores ya en marcha salvo los que se indiquen. */
function estadoDeEnsayo(escena: Escena, arrancan: Set<string> = new Set()): EstadoElectrico {
  const todos = <V>(v: V) => Object.fromEntries(escena.componentes.map((c) => [c.id, v]));
  return {
    ...estadoInicial(escena),
    contactores: todos(true),
    temporizadores: todos(60),
    pulsados: Object.fromEntries(escena.componentes.filter((c) => c.tipo === "pulsador").map((c) => [c.id, true])),
    arranques: Object.fromEntries(escena.componentes.map((c) => [c.id, arrancan.has(c.id) ? 0 : 1e6])),
  };
}

const conTierra = (c: Componente) => c.tipo !== "calefactorTrifasico" && !!definicion(c.tipo)?.bornes.some((b) => b.id === "PE");

/**
 * Saca los cables que terminan en otra carga y las cargas que quedan sueltas. Por ahí no pasa la fuga
 * de prueba, y sin ellos cada ensayo resuelve un circuito mucho más chico.
 */
function soloLoQueLleva(escena: Escena, cargaId: string): Escena {
  const otras = new Set(escena.componentes.filter((c) => c.id !== cargaId && esConsumo(c)).map((c) => c.id));
  const enBorne = new Map<string, Set<Cable>>();
  const clave = (e: Cable["desde"]) => `${e.componenteId}|${e.borne}`;
  const puntas = escena.cables.flatMap((c) => [c.desde, c.hasta].map((e) => ({ c, e, k: clave(e) })));
  for (const { c, k } of puntas) enBorne.set(k, (enBorne.get(k) ?? new Set()).add(c));
  // Cada cable que se saca puede dejar en punta muerta al anterior: se sigue desde ahí.
  const sacados = new Set<Cable>();
  const pendientes = puntas.map(({ e }) => e);
  for (let e = pendientes.pop(); e; e = pendientes.pop()) {
    const cables = enBorne.get(clave(e))!;
    if (!otras.has(e.componenteId) || cables.size !== 1) continue;
    const [c] = cables;
    sacados.add(c);
    for (const x of [c.desde, c.hasta]) {
      enBorne.get(clave(x))!.delete(c);
      pendientes.push(x);
    }
  }
  const cables = escena.cables.filter((c) => !sacados.has(c));
  const conCable = new Set(cables.flatMap((c) => [c.desde.componenteId, c.hasta.componenteId]));
  return { ...escena, cables, componentes: escena.componentes.filter((c) => !otras.has(c.id) || conCable.has(c.id)) };
}

function saltaDiferencial(m: ModeloInstalacion, carga: Componente): boolean {
  const ajustes = llavesCerradas(m.alimentacion(carga.id)!);
  // Enchufado pero sin consumo: por el circuito solo pasa la fuga de prueba.
  ajustes.set(carga.id, { fugaMa: LIMITES.fugaEnsayoMa, enchufado: true, ...(carga.tipo === "toma" ? { potencia: 0 } : {}) });
  const escena = soloLoQueLleva(preparar(m, false, ajustes), carga.id);
  const r = resolver(escena, estadoDeEnsayo(escena));
  return m.proteccionesDe(carga.id).some((p) =>
    p.tipo === "diferencial"
    && evaluarDiferencial(estadoProteccionInicial(), { L: r.porParte.get(`${p.id}:L`) ?? CERO, N: r.porParte.get(`${p.id}:N`) ?? CERO }).disparado);
}

/** Resistencia de los cables hasta la carga, ida y vuelta: para elegir el punto más desfavorable. */
function lejania(m: ModeloInstalacion, id: string): number {
  const a = m.alimentacion(id)!;
  return [...a.camino, ...a.caminoNeutro].reduce(
    (s, { cable }) => s + (cable ? largoCable(m.escena, cable as CableSimulado) / cable.seccionMm2 : 0), 0);
}

const conNeutro = (m: ModeloInstalacion, c: Componente) => !!m.alimentacion(c.id)!.borneNeutro;
export const sinNeutro = (m: ModeloInstalacion) => m.cargas.filter((c) => !conNeutro(m, c));

type Punta = { componenteId: string; borne: string };

/** Une fase y neutro en un punto y mira si la térmica corta al instante. Devuelve null si corta. */
function cortoEn(m: ModeloInstalacion, a: Alimentacion, termica: Componente, desde: Punta, hasta: Punta) {
  const lista = preparar(m, false, llavesCerradas(a));
  const escena: Escena = { ...lista, cables: [...lista.cables, { id: "ensayo-corto", desde, hasta, color: "marron", seccionMm2: 6 }] };
  const r = resolver(escena, estadoDeEnsayo(escena));
  const corriente = Math.max(...["L", "L2", "L3", "N"].map((p) => Math.abs(eficaz(r.porParte.get(`${termica.id}:${p}`) ?? CERO))));
  const curva = String(termica.parametros.curva ?? "C");
  const necesaria = (K.termomagnetico.kMagnetico[curva] ?? K.termomagnetico.kMagnetico.C) * num(termica, "in", 16);
  return corriente >= necesaria ? null : { corriente: String(Math.round(corriente)), necesaria: String(necesaria) };
}

function ensayarCircuito(m: ModeloInstalacion, circuito: Circuito): Defecto[] {
  const candidatas = circuito.cargas.filter((c) => conNeutro(m, c)).map((c) => ({ c, r: lejania(m, c.id) }));
  if (candidatas.length === 0) return [];
  const { id } = candidatas.reduce((x, y) => (y.r > x.r ? y : x)).c;
  const a = m.alimentacion(id)!;
  const x = cortoEn(m, a, m.componente(circuito.proteccionId)!, { componenteId: id, borne: a.borneFase }, { componenteId: id, borne: a.borneNeutro! });
  return x ? [{ detalle: D.corto(nombreCircuito(circuito), m.nombre(id), x.corriente, x.necesaria), lugares: enComponente(m, id) }] : [];
}

/** Lo mismo con cada tramo entre dos térmicas, probado a la entrada de la segunda. */
function ensayarSeccionales(m: ModeloInstalacion): Defecto[] {
  const tramos = new Map<string, { a: Alimentacion; arriba: Componente; abajo: Tramo; neutro: Tramo }>();
  for (const c of m.cargas) {
    const a = m.alimentacion(c.id)!;
    const termicas = a.camino.filter((t) => t.comp && esTermica(t.comp));
    termicas.slice(1).forEach((abajo, i) => {
      const neutro = a.caminoNeutro.find((t) => t.comp?.id === abajo.comp!.id);
      const arriba = termicas[i].comp!;
      if (neutro) tramos.set(`${arriba.id}>${abajo.comp!.id}`, { a, arriba, abajo, neutro });
    });
  }
  return [...tramos.values()].flatMap(({ a, arriba, abajo, neutro }) => {
    const id = abajo.comp!.id;
    const x = cortoEn(m, a, arriba, { componenteId: id, borne: abajo.de }, { componenteId: id, borne: neutro.de });
    return x ? [{ detalle: D.corto(m.nombre(arriba.id), m.nombre(id), x.corriente, x.necesaria), lugares: enComponente(m, id) }] : [];
  });
}

/** Tensión entre la fase y el neutro de una carga, medida en dos pares de bornes: general y carga. */
function caida(m: ModeloInstalacion, r: Resuelto, carga: Componente): number | null {
  const a = m.alimentacion(carga.id)!;
  const esGeneral = (t: Tramo) => !!t.comp && esTermica(t.comp);
  const fase = a.camino.find(esGeneral);
  if (!fase?.comp || !a.borneNeutro) return null;
  const neutro = a.caminoNeutro.find((t) => t.comp?.id === fase.comp!.id);
  const pilar = m.escena.componentes.find((c) => c.tipo === "pilar" || c.tipo === "red")!;
  const { nodoDe } = r.construido;
  const entre = (id1: string, b1: string, id2: string, b2: string) => {
    const [n1, n2] = [nodoDe(id1, b1), nodoDe(id2, b2)];
    return n1 === undefined || n2 === undefined ? null : Math.abs(eficaz(tensionNodos(r, n1, n2)));
  };
  // Con una general que no corta el neutro, el neutro se mide en el pilar.
  const antes = neutro ? entre(fase.comp.id, fase.a, fase.comp.id, neutro.a) : entre(fase.comp.id, fase.a, pilar.id, "N");
  const despues = entre(carga.id, a.borneFase, carga.id, a.borneNeutro);
  return antes === null || despues === null ? null : (antes - despues) / K.tensionRed;
}

/**
 * Las tomas se calculan con la demanda del circuito, no con lo que hay enchufado: lo que falta para
 * llegar a ella se pone en la toma más lejana.
 */
function demandaDeTomas(m: ModeloInstalacion): Ajustes {
  const ajustes: Ajustes = new Map();
  for (const circuito of m.circuitos) {
    const tomas = circuito.cargas.filter((c) => c.tipo === "toma");
    if (tomas.length === 0) continue;
    const lejana = tomas.map((c) => ({ c, r: lejania(m, c.id) })).reduce((x, y) => (y.r > x.r ? y : x)).c;
    const total = Math.min(LIMITES.demanda[circuito.tipo === "especial" ? "especial" : "tomas"], circuito.inA * K.tensionRed);
    const usada = circuito.cargas.reduce((s, c) => s + corrienteCarga(c) * K.tensionRed, 0);
    const propia = corrienteCarga(lejana) * K.tensionRed;
    ajustes.set(lejana.id, { enchufado: true, potencia: propia + Math.max(0, total - usada) });
  }
  return ajustes;
}

/** Caída de cada carga con todo prendido. Las luces de combinación se miden con sus llaves en posición. */
function caidas(m: ModeloInstalacion, cargas: Componente[], arrancan?: Set<string>): Map<string, number> {
  const comunes = demandaDeTomas(m);
  for (const c of m.cargas) for (const [id, p] of llavesCerradas(m.alimentacion(c.id)!)) comunes.set(id, { ...comunes.get(id), ...p });
  const medir = (ajustes: Ajustes) => {
    const escena = preparar(m, true, ajustes);
    return resolver(escena, estadoDeEnsayo(escena, arrancan));
  };
  const comun = medir(comunes);
  const salida = new Map<string, number>();
  for (const c of cargas) {
    const propias = llavesCerradas(m.alimentacion(c.id)!);
    const sirve = [...propias].every(([id, p]) => Object.entries(p).every(([k, v]) => comunes.get(id)?.[k] === v));
    const x = caida(m, sirve ? comun : medir(new Map([...comunes, ...propias])), c);
    if (x !== null) salida.set(c.id, x);
  }
  return salida;
}

const soloMotores = (c: Circuito) => c.cargas.every(conMotor);

function pasadas(m: ModeloInstalacion, circuitos: Circuito[], valores: Map<string, number>, maximo: (c: Circuito) => number): Defecto[] {
  return circuitos.flatMap((circuito) => circuito.cargas.flatMap((c) => {
    const x = valores.get(c.id) ?? 0;
    const max = maximo(circuito);
    return x > max + 1e-9 ? [{ detalle: D.caida(m.nombre(c.id), fmtNumero(x * 100), fmtNumero(max * 100)), lugares: enComponente(m, c.id) }] : [];
  }));
}

export const ENSAYOS: Regla[] = ([
  {
    id: "ensayo-fuga",
    nivel: "grave",
    clausula: "770.19.3.1",
    aplica: (m) => m.cargas.some(conTierra),
    revisar: (m) => m.cargas.filter((c) => conTierra(c) && !saltaDiferencial(m, c))
      .map((c) => ({ detalle: D.fuga(m.nombre(c.id)), lugares: enComponente(m, c.id) })),
  },
  {
    id: "ensayo-corto",
    nivel: "grave",
    clausula: "770.15.2.2.4",
    aplica: (m) => m.circuitos.some((c) => c.cargas.some((x) => conNeutro(m, x))),
    revisar: (m) => [...m.circuitos.flatMap((c) => ensayarCircuito(m, c)), ...ensayarSeccionales(m)],
  },
  {
    id: "caida-tension",
    nivel: "corregir",
    clausula: "770.15.6",
    aplica: (m) => m.circuitos.some((c) => c.cargas.some((x) => conNeutro(m, x))),
    revisar: (m) => pasadas(m, m.circuitos, caidas(m, m.cargas), (c) => (soloMotores(c) ? LIMITES.caida.motores : LIMITES.caida.general)),
  },
  {
    id: "caida-arranque",
    nivel: "corregir",
    clausula: "770.15.6",
    aplica: (m) => m.circuitos.some(soloMotores),
    revisar: (m) => m.circuitos.filter(soloMotores).flatMap((c) =>
      pasadas(m, [c], caidas(m, c.cargas, new Set(c.cargas.map((x) => x.id))), () => LIMITES.caida.arranque)),
  },
] satisfies Regla[]).map(agrupada);
