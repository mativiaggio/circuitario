// De la escena a la instalación: qué función cumple cada conductor, qué circuitos hay y qué alimenta
// cada uno. No depende de cómo están las llaves y las palancas.
import { BORNE_ENTRADA, type Cable, type Componente, type Escena } from "../../../../escena/tipos";
import { definicion } from "../../catalogo";
import { fasesPilar, type BorneFase } from "../acometida";
import { prepararEscena } from "../canalizacion";
import { CARGAS, esCarga } from "../cargas";
import { largoCable, type CableSimulado } from "../circuito";
import { CONFIG_MOTOR as K } from "../config";
import { esContenedor } from "../contenedores";
import { num } from "../valores";

export type Fase = BorneFase;
export type Funcion =
  | { tipo: "fase"; fase: Fase }
  /** Conductor que sale de una llave. Sin `fase`: la llave está en el neutro. */
  | { tipo: "retorno"; fase?: Fase }
  | { tipo: "neutro" | "tierra" | "ninguna" };
export type TipoCircuito = "iluminacion" | "tomas" | "especial" | "especifico";

export interface Circuito {
  numero: number;
  /** Id de su térmica en la escena expandida. */
  proteccionId: string;
  inA: number;
  tipo: TipoCircuito;
  trifasico: boolean;
  fase: Fase;
  cargas: Componente[];
  /** Cables cuya protección más cercana es la térmica del circuito. */
  cables: Cable[];
  /** Ids del plano: una caja con varias tomas es una boca. */
  bocas: string[];
}

/** Paso de un camino por un componente (protección, llave) o por un cable, de un borne a otro. */
export interface Tramo {
  cable?: Cable;
  comp?: Componente;
  de: string;
  a: string;
}

/** Cómo llega la alimentación a una carga: el camino va del pilar a la carga. */
export interface Alimentacion {
  borneFase: string;
  fase: Fase;
  camino: Tramo[];
  borneNeutro?: string;
  caminoNeutro: Tramo[];
}

export interface Corto {
  cableId?: string;
  componenteId?: string;
  entre: [string, string];
}

export interface ModeloInstalacion {
  /** Escena con cajas y tableros expandidos, sin ellos ni los caños. */
  escena: Escena;
  original: Escena;
  hayRed: boolean;
  trifasica: boolean;
  lugar(idExpandido: string): string;
  nombre(idExpandido: string): string;
  componente(id: string): Componente | undefined;
  funcion(componenteId: string, borne: string): Funcion;
  funcionCable(c: Cable): Funcion;
  alimentacion(cargaId: string): Alimentacion | undefined;
  circuitos: Circuito[];
  /** Cargas que reciben una fase. */
  cargas: Componente[];
  cargasSinTermica: Componente[];
  sinConectar: Componente[];
  proteccionesDe(componenteId: string): Componente[];
  /** Térmica más cercana aguas arriba de un cable. */
  termicaDe(c: Cable): Componente | undefined;
  cargasDe(c: Cable): Componente[];
  /** Bornes de aparatos a los que se llega solo por ese cable, sin pasar por llaves. */
  destinosDe(c: Cable): { comp: Componente; borne: string }[];
  /** Cables de tierra por los que pasa la conexión de una carga con la jabalina. */
  tierraDe(cargaId: string): Cable[];
  /** Protecciones salteadas: a su salida le llega la misma fase o el neutro por otro lado. */
  salteadas: Componente[];
  tableroPrincipal: string | null;
  lineaPrincipal: Cable[];
  /** Uniones entre fase, neutro y tierra que no deberían existir. El resto se analiza sin ellas. */
  cortos: Corto[];
}

const OTRAS_CARGAS = ["lampara", "tuboLed", "luzEmergencia", "timbre", "toma", "tomaUsb", "calefactorTrifasico"];
export const esConsumo = (c: Componente) => esCarga(c.tipo) || OTRAS_CARGAS.includes(c.tipo);
export const esTermica = (c: Componente) => c.tipo.startsWith("termomagnetico");
export const conMotor = (c: Componente) => esCarga(c.tipo) && !!CARGAS[c.tipo].arranque;
/** Corriente máxima para la que está hecha una toma. */
export const amperesToma = (c: Componente) => num(c, "maxA", 10);

/** Corriente por fase de lo conectado, en A. Una toma sin nada enchufado no suma. */
export function corrienteCarga(c: Componente): number {
  if (c.tipo === "calefactorTrifasico") return num(c, "potencia", K.potenciaCalefactor) / 3 / K.tensionRed;
  if (c.tipo === "timbre") return K.potenciaTimbre / K.tensionRed;
  if (c.tipo === "luzEmergencia") return K.potenciaCargaEmergencia / K.tensionRed;
  if (c.tipo === "tomaUsb") return c.parametros.celular ? K.potenciaCargaCelular / K.tensionRed : 0;
  if (c.tipo === "toma" && c.parametros.enchufado === false) return 0;
  return num(c, "potencia", 0) / K.tensionRed;
}

/** Contactos de mando: de dónde a dónde unen y cómo se los deja cerrados por ese camino. */
export const CONTACTOS: Record<string, { de: string; a: string; parametros: Componente["parametros"] }[]> = {
  llave1: [{ de: "A", a: "B", parametros: { cerrada: true } }],
  llaveDoble: [
    { de: "L", a: "1", parametros: { cerrada1: true } },
    { de: "L", a: "2", parametros: { cerrada2: true } },
  ],
  llaveCombinacion: [
    { de: "C", a: "1", parametros: { posicion: 1 } },
    { de: "C", a: "2", parametros: { posicion: 2 } },
  ],
  llaveCruce: [
    { de: "A1", a: "B1", parametros: { posicion: 1 } },
    { de: "A2", a: "B2", parametros: { posicion: 1 } },
    { de: "A1", a: "B2", parametros: { posicion: 2 } },
    { de: "A2", a: "B1", parametros: { posicion: 2 } },
  ],
  pulsador: [{ de: "A", a: "B", parametros: {} }],
  dimmer: [{ de: "L", a: "S", parametros: { nivel: 100 } }],
  automaticoEscalera: [{ de: "L", a: "S", parametros: {} }],
};
/** Llaves con dos posiciones: que toquen fase y neutro no quiere decir que los unan. */
const CONMUTADAS = ["llaveCombinacion", "llaveCruce"];

const POLOS: Record<string, string[]> = {
  termomagnetico: ["L", "N"],
  termomagnetico1p: ["L"],
  termomagnetico4p: ["L", "L2", "L3", "N"],
  diferencial: ["L", "N"],
  protectorTension: ["L", "N"],
  medidorRiel: ["L", "N"],
};

/** Donde solo se juntan cables. */
const UNIONES = ["empalme", "bornera", "puntoPelado"];

type Nodo = string;
const nodo = (id: string, borne: string): Nodo => `${id}::${borne}`;

interface Arista extends Tramo {
  hacia: Nodo;
  r: number;
  mando: boolean;
}
type Grafo = Map<Nodo, Arista[]>;

function armarGrafo(escena: Escena, sin: Set<string>): Grafo {
  const g: Grafo = new Map();
  const unir = (id1: string, b1: string, id2: string, b2: string, r: number, mando: boolean, x: { cable?: Cable; comp?: Componente }) => {
    const [n1, n2] = [nodo(id1, b1), nodo(id2, b2)];
    for (const [de, hacia, bd, ba] of [[n1, n2, b1, b2], [n2, n1, b2, b1]]) {
      if (!g.has(de)) g.set(de, []);
      g.get(de)!.push({ ...x, hacia, r, mando, de: bd, a: ba });
    }
  };
  for (const c of escena.componentes) {
    const polo = (de: string, a: string) => unir(c.id, de, c.id, a, K.resistenciaPoloProteccion, false, { comp: c });
    for (const p of POLOS[c.tipo] ?? []) polo(`${p}_in`, `${p}_out`);
    if (c.tipo === "contactor") for (const k of [1, 3, 5, 7]) polo(String(k), String(k + 1));
    if (c.tipo === "bornera") for (const b of ["2", "3", "4"]) unir(c.id, "1", c.id, b, 0, false, {});
    for (const k of CONTACTOS[c.tipo] ?? []) unir(c.id, k.de, c.id, k.a, K.resistenciaLlave, true, { comp: c });
  }
  const ids = new Set(escena.componentes.map((c) => c.id));
  for (const cable of escena.cables) {
    const { desde: d, hasta: h } = cable;
    if (sin.has(cable.id) || d.borne === BORNE_ENTRADA || h.borne === BORNE_ENTRADA) continue;
    if (!ids.has(d.componenteId) || !ids.has(h.componenteId)) continue;
    const r = (K.resistividadCobre * largoCable(escena, cable as CableSimulado)) / cable.seccionMm2;
    unir(d.componenteId, d.borne, h.componenteId, h.borne, r, false, { cable });
  }
  return g;
}

interface Alcance {
  distancia: Map<Nodo, number>;
  previo: Map<Nodo, { nodo: Nodo; arista: Arista }>;
}

/** Camino de menor resistencia desde los orígenes. Sin `frontera` no pasa por las llaves; con ella, salvo donde dé true. */
function recorrer(g: Grafo, origenes: Nodo[], frontera?: (n: Nodo, a: Arista) => boolean): Alcance {
  const distancia = new Map<Nodo, number>(origenes.map((o) => [o, 0]));
  const previo: Alcance["previo"] = new Map();
  const pendientes = new Set(origenes);
  while (pendientes.size > 0) {
    let actual: Nodo | null = null;
    for (const p of pendientes) if (actual === null || distancia.get(p)! < distancia.get(actual)!) actual = p;
    pendientes.delete(actual!);
    for (const arista of g.get(actual!) ?? []) {
      if (arista.mando && (!frontera || frontera(arista.hacia, arista))) continue;
      // Una llave de combinación no une sus dos vías entre sí: se entra por una punta y se sale por la otra.
      const antes = previo.get(actual!)?.arista;
      if (arista.mando && antes?.mando && antes.comp === arista.comp) continue;
      // El escalón mínimo evita ciclos con uniones de resistencia cero; la llave pesa más: se prefiere no pasarla.
      const d = distancia.get(actual!)! + arista.r + 1e-9 + (arista.mando ? 1e6 : 0);
      if (d >= (distancia.get(arista.hacia) ?? Infinity)) continue;
      distancia.set(arista.hacia, d);
      previo.set(arista.hacia, { nodo: actual!, arista });
      pendientes.add(arista.hacia);
    }
  }
  return { distancia, previo };
}

function caminoHasta(al: Alcance, destino: Nodo): Tramo[] {
  const lista: Tramo[] = [];
  for (let p = al.previo.get(destino); p; p = al.previo.get(p.nodo)) {
    const { cable, comp, de, a } = p.arista;
    if (cable || comp) lista.push({ cable, comp, de, a });
  }
  return lista.reverse();
}

type Origen = Fase | "N" | "PE";
const FASES: Fase[] = ["L", "L2", "L3"];

function origenes(escena: Escena): Map<Origen, Nodo[]> {
  const o = new Map<Origen, Nodo[]>();
  const sumar = (k: Origen, n: Nodo) => o.set(k, [...(o.get(k) ?? []), n]);
  for (const c of escena.componentes) {
    if (c.tipo === "pilar") for (const f of fasesPilar(c)) sumar(f.borne, nodo(c.id, f.borne));
    if (c.tipo === "red") {
      sumar("L", nodo(c.id, "L"));
      sumar("PE", nodo(c.id, "PE"));
    }
    if (c.tipo === "pilar" || c.tipo === "red") sumar("N", nodo(c.id, "N"));
    if (c.tipo === "jabalina") sumar("PE", nodo(c.id, "PE"));
  }
  return o;
}

/** Saca de a uno los cables que unen conductores de distinta función, hasta que no queden. */
function buscarCortos(escena: Escena, inicio: Map<Origen, Nodo[]>, cargas: Componente[]) {
  const sin = new Set<string>();
  const cortos: Corto[] = [];
  const analizar = (extra?: string) => {
    const g = armarGrafo(escena, extra ? new Set([...sin, extra]) : sin);
    const planos = new Map([...inicio].map(([o, ns]) => [o, recorrer(g, ns)]));
    const cruces = (): [Origen, Origen, Nodo][] => {
      const lista: [Origen, Origen, Nodo][] = [];
      const claves = [...inicio.keys()];
      claves.forEach((a, i) => {
        for (const b of claves.slice(i + 1)) {
          const n = inicio.get(b)!.find((x) => planos.get(a)!.distancia.has(x));
          if (n) lista.push([a, b, n]);
        }
      });
      return lista;
    };
    return { g, planos, cruces: cruces() };
  };
  let actual = analizar();
  // Cada vuelta saca un cable: con más de unos pocos errores así, lo que sigue no cambia el diagnóstico.
  for (let i = 0; i < 8 && actual.cruces.length > 0; i++) {
    const [a, b, destino] = actual.cruces[0];
    const cables = caminoHasta(actual.planos.get(a)!, destino).flatMap((t) => (t.cable ? [t.cable] : []));
    let mejor: { id: string; puntos: number; an: ReturnType<typeof analizar> } | null = null;
    cables.forEach((c, k) => {
      const an = analizar(c.id);
      const alcanza = (o: Origen, x: Componente) => (definicion(x.tipo)?.bornes ?? []).some((q) => an.planos.get(o)?.distancia.has(nodo(x.id, q.id)));
      const bien = cargas.filter((x) => alcanza(a, x) && alcanza(b, x)).length;
      // Primero, que se resuelva sin dejar a nadie sin alimentación; a igualdad, lo más lejos del pilar.
      const puntos = (an.cruces.length < actual.cruces.length ? 1e6 : 0) + bien * 1e3 + Math.min(k, cables.length - 1 - k);
      if (!mejor || puntos > mejor.puntos) mejor = { id: c.id, puntos, an };
    });
    if (!mejor) break;
    const elegido = mejor as { id: string; an: ReturnType<typeof analizar> };
    sin.add(elegido.id);
    cortos.push({ cableId: elegido.id, entre: [a, b] });
    actual = elegido.an;
  }
  return { ...actual, cortos };
}

/** Lo que cuenta como iluminación: el ventilador de techo va con las luces. */
const LUCES = ["lampara", "tuboLed", "luzEmergencia", "ventilador"];

function tipoCircuito(cargas: Componente[]): TipoCircuito {
  const grande = (c: Componente) => (c.tipo === "toma" ? amperesToma(c) : corrienteCarga(c)) > 10;
  if (cargas.some(grande)) return "especial";
  if (cargas.some((c) => c.tipo === "calefactorTrifasico")) return "especifico";
  // Con luces pueden ir tomas y artefactos fijos de hasta 10 A, y el circuito sigue siendo de iluminación.
  if (cargas.some((c) => LUCES.includes(c.tipo))) return "iluminacion";
  if (cargas.some((c) => c.tipo === "toma")) return "tomas";
  return cargas.some((c) => esCarga(c.tipo)) ? "especifico" : "iluminacion";
}

export function modeloInstalacion(original: Escena): ModeloInstalacion {
  const expansion = prepararEscena(original);
  const escena: Escena = {
    ...expansion.escena,
    componentes: expansion.escena.componentes.filter((c) => definicion(c.tipo) && !esContenedor(c)),
    conductos: undefined,
  };
  const porId = new Map(escena.componentes.map((c) => [c.id, c]));
  const consumos = escena.componentes.filter(esConsumo);
  const inicio = origenes(escena);
  const { g, planos, cortos } = buscarCortos(escena, inicio, consumos);

  // Con las llaves: no se entra a un conductor que ya tiene función propia.
  const alcances = new Map<Origen, Alcance>();
  for (const o of [...FASES, "N"] as Origen[]) {
    if (!inicio.has(o)) continue;
    alcances.set(o, recorrer(g, inicio.get(o)!, (n, arista) => {
      const otro = [...planos].find(([k, p]) => k !== o && p.distancia.has(n))?.[0];
      if (!otro) return false;
      const comp = arista.comp!;
      const repetido = cortos.some((c) => c.componenteId === comp.id);
      if (!CONMUTADAS.includes(comp.tipo) && !repetido && o !== "N") {
        cortos.push({ componenteId: comp.id, entre: [o, otro] });
      }
      return true;
    }));
  }
  if (inicio.has("PE")) alcances.set("PE", planos.get("PE")!);

  const funcionNodo = (n: Nodo): Funcion => {
    for (const f of FASES) if (planos.get(f)?.distancia.has(n)) return { tipo: "fase", fase: f };
    if (planos.get("N")?.distancia.has(n)) return { tipo: "neutro" };
    if (planos.get("PE")?.distancia.has(n)) return { tipo: "tierra" };
    for (const f of FASES) if (alcances.get(f)?.distancia.has(n)) return { tipo: "retorno", fase: f };
    if (alcances.get("N")?.distancia.has(n)) return { tipo: "retorno" };
    return { tipo: "ninguna" };
  };
  const funcion = (id: string, borne: string) => funcionNodo(nodo(id, borne));
  const sacados = new Set(cortos.flatMap((c) => (c.cableId ? [c.cableId] : [])));
  const puntaDe = (c: Cable) => (c.desde.borne === BORNE_ENTRADA ? c.hasta : c.desde);
  const funcionCable = (c: Cable): Funcion => (sacados.has(c.id) ? { tipo: "ninguna" } : funcion(puntaDe(c).componenteId, puntaDe(c).borne));

  /** Camino desde el pilar hasta un borne, por la fase o por el neutro que le llega. */
  const caminoA = (id: string, borne: string): Tramo[] => {
    const f = funcion(id, borne);
    const o: Origen | null = f.tipo === "fase" ? f.fase : f.tipo === "neutro" ? "N" : f.tipo === "retorno" ? (f.fase ?? "N") : null;
    return o ? caminoHasta(alcances.get(o)!, nodo(id, borne)) : [];
  };

  const alimentaciones = new Map<string, Alimentacion>();
  for (const c of consumos) {
    const bornes = (definicion(c.tipo)?.bornes ?? []).map((b) => b.id).filter((b) => b !== "PE");
    const conFase = bornes.map((b) => ({ b, f: funcion(c.id, b) })).find(({ f }) => (f.tipo === "fase" || f.tipo === "retorno") && f.fase);
    if (!conFase) continue;
    const neutro = bornes.find((b) => {
      const f = funcion(c.id, b);
      return f.tipo === "neutro" || (f.tipo === "retorno" && !f.fase);
    });
    alimentaciones.set(c.id, {
      borneFase: conFase.b,
      fase: (conFase.f as { fase: Fase }).fase,
      camino: caminoA(c.id, conFase.b),
      borneNeutro: neutro,
      caminoNeutro: neutro ? caminoA(c.id, neutro) : [],
    });
  }

  const esProteccion = (c: Componente) => esTermica(c) || c.tipo === "diferencial";
  const protecciones = new Map([...alimentaciones].map(([id, a]) =>
    [id, a.camino.flatMap((t) => (t.comp && esProteccion(t.comp) ? [t.comp] : [])).reverse()]));
  const proteccionesDe = (id: string) => protecciones.get(id) ?? [];
  const buscarTermica = (c: Cable): Componente | undefined => {
    if (sacados.has(c.id)) return undefined;
    const p = puntaDe(c);
    return p.borne === BORNE_ENTRADA ? undefined : caminoA(p.componenteId, p.borne).filter((t) => t.comp && esTermica(t.comp)).at(-1)?.comp;
  };

  const termicas = new Map(escena.cables.map((c) => [c.id, buscarTermica(c)]));
  const termicaDe = (c: Cable) => termicas.get(c.id);

  const lugar = (id: string) => expansion.modulos.get(id)?.contenedorId ?? id;
  const cargas = consumos.filter((c) => alimentaciones.has(c.id));
  const cargasPorCable = new Map<string, Set<Componente>>();
  for (const x of cargas) {
    const a = alimentaciones.get(x.id)!;
    for (const { cable } of [...a.camino, ...a.caminoNeutro]) {
      if (cable) cargasPorCable.set(cable.id, (cargasPorCable.get(cable.id) ?? new Set()).add(x));
    }
  }

  const ramas = new Map<Alcance, Map<Nodo, Nodo[]>>();
  const destinosDe = (c: Cable) => {
    const f = funcionCable(c);
    const al = f.tipo === "fase" ? planos.get(f.fase) : f.tipo === "neutro" ? planos.get("N") : undefined;
    if (!al) return [];
    if (!ramas.has(al)) {
      const hijos = new Map<Nodo, Nodo[]>();
      for (const [n, p] of al.previo) hijos.set(p.nodo, [...(hijos.get(p.nodo) ?? []), n]);
      ramas.set(al, hijos);
    }
    const lista: { comp: Componente; borne: string }[] = [];
    const pendientes = [...al.previo].filter(([, p]) => p.arista.cable?.id === c.id).map(([n]) => n);
    for (let n = pendientes.pop(); n; n = pendientes.pop()) {
      const [id, borne] = n.split("::");
      const comp = porId.get(id);
      if (comp && !UNIONES.includes(comp.tipo)) lista.push({ comp, borne });
      pendientes.push(...(ramas.get(al)!.get(n) ?? []));
    }
    return lista;
  };

  const activos = [...inicio].flatMap(([o, ns]) => (o === "PE" ? [] : ns));
  const salteadas = escena.componentes.filter((c) => {
    if (!esProteccion(c)) return false;
    const vistos = new Set(activos);
    const pendientes = [...activos];
    for (let n = pendientes.pop(); n; n = pendientes.pop()) {
      for (const a of g.get(n) ?? []) {
        if (a.mando || a.comp === c || vistos.has(a.hacia)) continue;
        vistos.add(a.hacia);
        pendientes.push(a.hacia);
      }
    }
    return POLOS[c.tipo].some((p) => vistos.has(nodo(c.id, `${p}_in`)) && vistos.has(nodo(c.id, `${p}_out`)));
  });

  const cablesPorTermica = new Map<string, Cable[]>();
  for (const c of escena.cables) {
    const t = termicaDe(c);
    if (t) cablesPorTermica.set(t.id, [...(cablesPorTermica.get(t.id) ?? []), c]);
  }
  const circuitos: Circuito[] = [];
  for (const t of escena.componentes.filter(esTermica)) {
    const suyas = cargas.filter((c) => proteccionesDe(c.id).find(esTermica)?.id === t.id);
    if (suyas.length === 0) continue;
    circuitos.push({
      numero: circuitos.length + 1,
      proteccionId: t.id,
      inA: num(t, "in", 16),
      tipo: tipoCircuito(suyas),
      trifasico: suyas.some((c) => c.tipo === "calefactorTrifasico"),
      fase: alimentaciones.get(suyas[0].id)!.fase,
      cargas: suyas,
      cables: cablesPorTermica.get(t.id) ?? [],
      bocas: [...new Set(suyas.map((c) => lugar(c.id)))],
    });
  }

  const enPilar = (c: Cable) => [c.desde, c.hasta].some((x) => ["pilar", "red"].includes(porId.get(x.componenteId)?.tipo ?? ""));
  const lineaPrincipal = escena.cables.filter((c) => {
    const f = funcionCable(c);
    if (f.tipo !== "fase" && !(f.tipo === "neutro" && enPilar(c))) return false;
    const p = puntaDe(c);
    return !caminoA(p.componenteId, p.borne).some((t) => t.comp);
  });

  const enTablero = (t: Tramo) => t.comp && porOriginal.get(lugar(t.comp.id))?.tipo === "tablero";
  const porOriginal = new Map(original.componentes.map((c) => [c.id, c]));
  const primero = [...alimentaciones.values()].flatMap((a) => a.camino.find(enTablero) ?? [])[0];

  return {
    escena,
    original,
    hayRed: inicio.has("L"),
    trifasica: inicio.has("L2"),
    lugar,
    nombre: (id) => {
      const m = expansion.modulos.get(id);
      const propio = definicion(porOriginal.get(m?.contenedorId ?? id)?.tipo ?? "")?.nombre ?? id;
      return m ? `${propio}, ${m.prefijo}` : propio;
    },
    componente: (id) => porId.get(id),
    funcion,
    funcionCable,
    alimentacion: (id) => alimentaciones.get(id),
    circuitos,
    cargas,
    cargasSinTermica: cargas.filter((c) => !proteccionesDe(c.id).some(esTermica)),
    sinConectar: consumos.filter((c) => !alimentaciones.has(c.id)),
    proteccionesDe,
    termicaDe,
    cargasDe: (c) => [...(cargasPorCable.get(c.id) ?? [])],
    destinosDe,
    tierraDe: (id) => {
      const al = alcances.get("PE");
      return al ? caminoHasta(al, nodo(id, "PE")).flatMap((t) => (t.cable ? [t.cable] : [])) : [];
    },
    salteadas,
    tableroPrincipal: primero?.comp ? lugar(primero.comp.id) : null,
    lineaPrincipal,
    cortos,
  };
}
