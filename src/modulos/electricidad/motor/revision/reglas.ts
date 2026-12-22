// Controles por inspección: miran cómo está armada la instalación, sin hacerla funcionar. Cada regla
// cita la cláusula de la AEA 90364-7-770 (2017) y se explica con palabras propias (RNF-10).
import { BORNE_ENTRADA, type Cable, type Componente } from "../../../../escena/tipos";
import { rutasDeCables } from "../../../../escena/rutas";
import { T } from "../../../../textos";
import type { LugarRevision, NivelHallazgo } from "../../../tipos";
import { INTERIOR_CANO, resultadoConductos } from "../canalizacion";
import { CONFIG_MOTOR as K } from "../config";
import { definicion } from "../../catalogo";
import { fmtNumero } from "../paso";
import { num } from "../valores";
import { LIMITES } from "./limites";
import { CONTACTOS, corrienteCarga, esTermica, type Circuito, type Fase, type Funcion, type ModeloInstalacion } from "./modelo";

const R = T.electricidad.revision;
const D = R.detalles;

export interface Defecto {
  detalle: string;
  lugares: LugarRevision[];
}

export interface Regla {
  id: string;
  nivel: NivelHallazgo;
  clausula?: string;
  /** Si hay algo que controlar: lo que no aplica no se cuenta como correcto. */
  aplica(m: ModeloInstalacion): boolean;
  revisar(m: ModeloInstalacion): Defecto[];
}

const MARGEN = 1e-6;
const siempre = () => true;
const enCable = (...cables: Cable[]): LugarRevision[] => cables.map((c) => ({ cableId: c.id }));
export const enComponente = (m: ModeloInstalacion, ...ids: string[]): LugarRevision[] => ids.map((id) => ({ componenteId: m.lugar(id) }));

export const nombreCircuito = (c: Circuito) => R.circuito(c.numero, R.tipos[c.tipo]);
const esMonopolar = (c: Componente | undefined) => c?.tipo === "termomagnetico1p";
const tieneTierra = (c: Componente) => !!definicion(c.tipo)?.bornes.some((b) => b.id === "PE");

/** Térmica que cuida un cable. El neutro de un monopolar no pasa por ella, pero lleva la misma corriente. */
function termicaDelCable(m: ModeloInstalacion, c: Cable): Componente | undefined {
  if (m.funcionCable(c).tipo === "neutro") {
    const suyas = new Set(m.cargasDe(c).map((x) => m.proteccionesDe(x.id).find(esTermica)));
    const [unica] = suyas;
    if (suyas.size === 1 && esMonopolar(unica)) return unica;
  }
  return m.termicaDe(c);
}

const circuitoDe = (m: ModeloInstalacion, c: Cable) => {
  const t = termicaDelCable(m, c);
  return t && m.circuitos.find((x) => x.proteccionId === t.id);
};
const esPrincipal = (m: ModeloInstalacion, c: Cable) => m.lineaPrincipal.some((x) => x.id === c.id);
const donde = (m: ModeloInstalacion, c: Cable) => {
  if (esPrincipal(m, c)) return R.lineaPrincipal;
  const circuito = circuitoDe(m, c);
  return circuito ? nombreCircuito(circuito) : R.seccional;
};

const activo = (m: ModeloInstalacion, c: Cable) => !["tierra", "ninguna"].includes(m.funcionCable(c).tipo);

/** Bobina, entrada de pulsadores o llave: por ahí solo pasa la corriente de mando. */
const esMando = ({ comp, borne }: { comp: Componente; borne: string }) =>
  comp.tipo === "contactor" ? borne.startsWith("A") : comp.tipo === "automaticoEscalera" ? borne === "P" || borne === "N" : comp.tipo in CONTACTOS;

/** Cable que termina en descargadores: no lleva corriente de uso y su protección no está en el plano. */
const esDeDescargador = (m: ModeloInstalacion, c: Cable) => {
  const destinos = m.destinosDe(c);
  return destinos.length > 0 && destinos.every((d) => d.comp.tipo === "descargador");
};

/** Cable que solo lleva corriente a una llave o que vuelve de ella: su mínimo es otro (770.11). */
function esDeLlave(m: ModeloInstalacion, c: Cable): boolean {
  const f = m.funcionCable(c).tipo;
  const cargas = m.cargasDe(c);
  // A una toma se le puede enchufar cualquier cosa: su cable no se achica por pasar por una llave.
  if (cargas.some((x) => x.tipo === "toma")) return false;
  if (f === "retorno") return true;
  if (esPrincipal(m, c)) return false;
  if (cargas.length === 0) {
    const destinos = m.destinosDe(c);
    return destinos.length > 0 && destinos.every(esMando);
  }
  return f === "fase" && cargas.every((x) => {
    const { camino } = m.alimentacion(x.id)!;
    const i = camino.findIndex((t) => t.cable?.id === c.id);
    const resto = camino.slice(i + 1);
    // Lo que alimenta a otra protección no es el cable de una llave.
    return i >= 0 && resto.some((t) => t.comp && t.comp.tipo in CONTACTOS) && !resto.some((t) => t.comp && !(t.comp.tipo in CONTACTOS));
  });
}

/** Corriente de la fase más cargada, con todo lo enchufado andando. */
function consumo(m: ModeloInstalacion, cargas: Componente[]): number {
  const porFase = new Map<Fase, number>();
  for (const c of cargas) {
    const fases: Fase[] = c.tipo === "calefactorTrifasico" ? ["L", "L2", "L3"] : [m.alimentacion(c.id)!.fase];
    for (const f of fases) porFase.set(f, (porFase.get(f) ?? 0) + corrienteCarga(c));
  }
  return Math.max(0, ...porFase.values());
}

function fusible(m: ModeloInstalacion): number {
  const pilares = m.escena.componentes.filter((c) => c.tipo === "pilar");
  return pilares.length > 0 ? Math.max(...pilares.map((c) => num(c, "fusible", K.fusiblePilar))) : Infinity;
}

/** Corriente que deja pasar lo que protege a un cable. Antes de la primera térmica, vale la que sigue. */
function amperesProteccion(m: ModeloInstalacion, c: Cable): number {
  const termica = termicaDelCable(m, c);
  if (termica) return num(termica, "in", 16);
  const siguientes = new Set(m.cargasDe(c).map((x) => m.proteccionesDe(x.id).filter(esTermica).at(-1)));
  const [unica] = siguientes;
  return Math.min(fusible(m), siguientes.size === 1 && unica ? num(unica, "in", 16) : Infinity);
}

/** Por cada cable de tierra, la mayor sección de fase que llega a los aparatos que protege. */
function faseQueAcompana(m: ModeloInstalacion): Map<string, number> {
  const lista = new Map<string, number>();
  for (const x of m.cargas) {
    const fase = m.alimentacion(x.id)!.camino.filter((t) => t.cable).at(-1)?.cable?.seccionMm2 ?? 0;
    for (const c of m.tierraDe(x.id)) lista.set(c.id, Math.max(lista.get(c.id) ?? 0, fase));
  }
  return lista;
}

/** Tableros que no son el principal, con la primera protección que encuentra cada carga al entrar. */
function seccionales(m: ModeloInstalacion): { id: string; primeras: Set<string | undefined> }[] {
  return m.original.componentes.filter((c) => c.tipo === "tablero" && c.id !== m.tableroPrincipal).flatMap(({ id }) => {
    const pasan = m.cargas.map((x) => m.alimentacion(x.id)!.camino.flatMap((t) => (t.comp && m.lugar(t.comp.id) === id ? [t.comp] : []))).filter((l) => l.length > 0);
    const primeras = new Set(pasan.map((l) => l.find((c) => esTermica(c) || c.tipo === "diferencial")?.id));
    return pasan.length > 0 ? [{ id, primeras }] : [];
  });
}

/** Por cada caño, qué circuitos lleva: el id de su térmica o "principal". */
function circuitosPorCano(m: ModeloInstalacion): Map<string, Set<string>> {
  const lista = new Map<string, Set<string>>();
  const rutas = rutasDeCables(m.original);
  for (const c of m.escena.cables) {
    if (!activo(m, c)) continue;
    const clave = esPrincipal(m, c) ? "principal" : termicaDelCable(m, c)?.id;
    if (!clave) continue;
    for (const id of rutas.get(c.id) ?? []) lista.set(id, (lista.get(id) ?? new Set()).add(clave));
  }
  return lista;
}

function admisible(m: ModeloInstalacion, c: Cable, canos: Map<string, Set<string>>): { amperes: number; agrupados: number } {
  const trifasico = m.trifasica && (esPrincipal(m, c) || termicaDelCable(m, c)?.tipo === "termomagnetico4p");
  const agrupados = Math.max(1, ...(rutasDeCables(m.original).get(c.id) ?? []).map((id) => canos.get(id)?.size ?? 1));
  const base = LIMITES.admisible[trifasico ? "trifasica" : "monofasica"][c.seccionMm2];
  return { amperes: base * LIMITES.reduccion(agrupados), agrupados };
}

/** Un renglón por texto distinto, con todos sus lugares. */
function agrupar(defectos: Defecto[]): Defecto[] {
  const porTexto = new Map<string, Defecto>();
  for (const d of defectos) {
    const previo = porTexto.get(d.detalle);
    if (previo) previo.lugares.push(...d.lugares);
    else porTexto.set(d.detalle, { ...d, lugares: [...d.lugares] });
  }
  return [...porTexto.values()];
}

const aTierraPrincipal = (m: ModeloInstalacion, c: Cable) =>
  [c.desde, c.hasta].some((e) => {
    const tipo = m.componente(e.componenteId)?.tipo;
    return tipo === "jabalina" || (e.borne === "PE" && (tipo === "pilar" || tipo === "red"));
  });

const jabalinas = (m: ModeloInstalacion) => m.escena.componentes.filter((c) => c.tipo === "jabalina" || c.tipo === "red");
const conectada = (m: ModeloInstalacion, c: Componente) =>
  m.escena.cables.some((x) => [x.desde, x.hasta].some((e) => e.componenteId === c.id && e.borne === "PE"));

const CONTROLES: Regla[] = [
  {
    id: "cortocircuito",
    nivel: "grave",
    clausula: "770.19.3.1",
    aplica: siempre,
    revisar: (m) => m.cortos.map(({ cableId, componenteId, entre: [a, b] }) => ({
      detalle: cableId ? D.cortoCable(R.origenes[a], R.origenes[b]) : D.cortoLlave(m.nombre(componenteId!), R.origenes[a], R.origenes[b]),
      lugares: cableId ? [{ cableId }] : enComponente(m, componenteId!),
    })),
  },
  {
    id: "proteccion-circuito",
    nivel: "grave",
    clausula: "770.16.5.3",
    aplica: siempre,
    revisar: (m) => m.cargasSinTermica.map((c) => ({ detalle: D.sinTermica(m.nombre(c.id)), lugares: enComponente(m, c.id) })),
  },
  {
    id: "cable-termica",
    nivel: "grave",
    clausula: "770.15.2.1",
    aplica: siempre,
    revisar: (m) => {
      const canos = circuitosPorCano(m);
      return m.escena.cables.flatMap((c) => {
        if (!activo(m, c) || esDeDescargador(m, c)) return [];
        const { amperes, agrupados } = admisible(m, c, canos);
        const deLlave = esDeLlave(m, c);
        const pasa = deLlave ? consumo(m, m.cargasDe(c)) : amperesProteccion(m, c);
        if (!Number.isFinite(pasa) || pasa <= amperes + MARGEN) return [];
        const texto = (deLlave ? D.cableConsumo : D.cableTermica)(donde(m, c), fmtNumero(c.seccionMm2), fmtNumero(amperes), fmtNumero(pasa));
        return [{ detalle: texto + (agrupados > 1 ? D.porAgrupados(agrupados) : ""), lugares: enCable(c) }];
      });
    },
  },
  {
    id: "consumo-termica",
    nivel: "corregir",
    clausula: "770.15.2.1",
    aplica: (m) => m.circuitos.length > 0,
    revisar: (m) => m.circuitos.flatMap((c) => {
      const i = consumo(m, c.cargas);
      return i > c.inA + MARGEN
        ? [{ detalle: D.consumo(nombreCircuito(c), fmtNumero(i), fmtNumero(c.inA)), lugares: enComponente(m, ...c.cargas.map((x) => x.id)) }]
        : [];
    }),
  },
  {
    id: "seccion-minima",
    nivel: "corregir",
    clausula: "770.11",
    aplica: siempre,
    revisar: (m) => {
      const deFase = faseQueAcompana(m);
      return m.escena.cables.flatMap((c) => {
        const f = m.funcionCable(c).tipo;
        if (f === "ninguna" || (f === "tierra" && aTierraPrincipal(m, c))) return [];
        const S = LIMITES.seccion;
        const circuito = circuitoDe(m, c);
        const minimo = f === "tierra" ? Math.max(S.proteccion, deFase.get(c.id) ?? 0)
          : esPrincipal(m, c) ? S.principal
          : esDeLlave(m, c) ? S.llaves
          : !circuito ? S.seccional
          : circuito.tipo === "iluminacion" && !circuito.cargas.some((x) => x.tipo === "toma") ? S.iluminacion
          : S.otros;
        if (c.seccionMm2 >= minimo) return [];
        return [{ detalle: D.seccion(f === "tierra" ? D.conductorTierra : donde(m, c), fmtNumero(c.seccionMm2), fmtNumero(minimo)), lugares: enCable(c) }];
      });
    },
  },
  {
    id: "calibre-circuito",
    nivel: "corregir",
    clausula: "770.6.6",
    aplica: (m) => m.circuitos.some((c) => !c.trifasico && c.tipo !== "especifico"),
    revisar: (m) => m.circuitos.flatMap((c) => {
      if (c.trifasico || c.tipo === "especifico") return [];
      const maximo = LIMITES.calibre[c.tipo];
      return c.inA > maximo ? [{ detalle: D.calibre(nombreCircuito(c), fmtNumero(c.inA), fmtNumero(maximo)), lugares: enComponente(m, c.proteccionId) }] : [];
    }),
  },
  {
    id: "bocas",
    nivel: "corregir",
    clausula: "770.6.6",
    aplica: (m) => m.circuitos.length > 0,
    revisar: (m) => m.circuitos.flatMap((c) =>
      c.bocas.length > LIMITES.bocas
        ? [{ detalle: D.bocas(nombreCircuito(c), c.bocas.length), lugares: c.bocas.map((componenteId) => ({ componenteId })) }]
        : []),
  },
  {
    id: "diferencial",
    nivel: "grave",
    clausula: "770.14.2.3",
    aplica: (m) => m.cargas.some((c) => c.tipo !== "calefactorTrifasico"),
    revisar: (m) => m.cargas.flatMap((c) => {
      // La app no tiene diferencial tetrapolar: las trifásicas se informan como no revisadas.
      if (c.tipo === "calefactorTrifasico") return [];
      const a = m.alimentacion(c.id)!;
      const id = m.proteccionesDe(c.id).find((p) => p.tipo === "diferencial");
      const lugares = enComponente(m, c.id);
      if (!id) return [{ detalle: D.sinDiferencial(m.nombre(c.id)), lugares }];
      if (a.borneNeutro && !a.caminoNeutro.some((t) => t.comp?.id === id.id)) return [{ detalle: D.neutroPorAfuera(m.nombre(c.id), D.diferencial), lugares }];
      return [];
    }),
  },
  {
    id: "corte-bipolar",
    nivel: "grave",
    clausula: "770.16.5.1",
    aplica: (m) => m.circuitos.length > 0,
    revisar: (m) => {
      const monopolares = new Set(m.cargas.flatMap((c) => m.proteccionesDe(c.id).filter(esMonopolar).map((p) => p.id)));
      const porAfuera = m.cargas.flatMap((c) => {
        const a = m.alimentacion(c.id)!;
        const t = m.proteccionesDe(c.id).find(esTermica);
        if (!t || esMonopolar(t) || !a.borneNeutro || a.caminoNeutro.some((x) => x.comp?.id === t.id)) return [];
        return [{ detalle: D.neutroPorAfuera(m.nombre(c.id), D.termomagnetico), lugares: enComponente(m, c.id) }];
      });
      return [...[...monopolares].map((id) => ({ detalle: D.monopolar(m.nombre(id)), lugares: enComponente(m, id) })), ...porAfuera];
    },
  },
  {
    id: "cabecera",
    nivel: "corregir",
    clausula: "770.16.5.3",
    aplica: (m) => m.circuitos.length > 0,
    revisar: (m) => {
      const primeras = new Map(m.cargas.flatMap((c) => m.proteccionesDe(c.id).slice(-1)).map((p) => [p.id, p]));
      const lista = [...primeras.values()];
      const lugares = enComponente(m, ...primeras.keys());
      if (lista.some((p) => !esTermica(p))) return [{ detalle: D.generalDespues, lugares }];
      if (lista.length !== 1) return lista.length > 1 ? [{ detalle: D.sinGeneral, lugares }] : [];
      const [general] = lista;
      const salteado = m.cargas.some((c) => {
        const a = m.alimentacion(c.id)!;
        return !!a.borneNeutro && !a.caminoNeutro.some((t) => t.comp?.id === general.id);
      });
      const polos = m.trifasica ? ["termomagnetico4p"] : ["termomagnetico", "termomagnetico4p"];
      if (!polos.includes(general.tipo)) return [{ detalle: D.generalPolos(m.nombre(general.id)), lugares }];
      if (salteado) return [{ detalle: D.generalNeutro(m.nombre(general.id)), lugares }];
      const amperes = num(general, "in", 16);
      return amperes > LIMITES.general ? [{ detalle: D.generalGrande(m.nombre(general.id), fmtNumero(amperes)), lugares }] : [];
    },
  },
  {
    id: "cabecera-seccional",
    nivel: "corregir",
    clausula: "770.16.5.4",
    aplica: (m) => seccionales(m).length > 0,
    revisar: (m) => seccionales(m).filter(({ primeras }) => primeras.size !== 1 || primeras.has(undefined))
      .map(({ id }) => ({ detalle: D.seccionalSinCabecera(m.nombre(id)), lugares: enComponente(m, id) })),
  },
  {
    id: "paralelo",
    nivel: "grave",
    clausula: "770.16.5.1",
    aplica: (m) => m.circuitos.length > 0,
    revisar: (m) => m.salteadas.map((c) => ({ detalle: D.salteada(m.nombre(c.id)), lugares: enComponente(m, c.id) })),
  },
  {
    id: "jabalina",
    nivel: "grave",
    clausula: "770.14.4.1",
    aplica: siempre,
    revisar: (m) => {
      const todas = jabalinas(m);
      if (todas.length === 0) return [{ detalle: D.sinJabalina, lugares: [] }];
      const unidas = todas.filter((c) => conectada(m, c));
      if (unidas.length === 0) return [{ detalle: D.jabalinaSuelta, lugares: enComponente(m, ...todas.map((c) => c.id)) }];
      const ohm = 1 / unidas.reduce((s, c) => s + 1 / (c.tipo === "red" ? K.resistenciaPuestaATierra : num(c, "resistencia", K.resistenciaJabalina)), 0);
      return ohm > LIMITES.tierra + MARGEN ? [{ detalle: D.jabalinaAlta(fmtNumero(ohm)), lugares: enComponente(m, ...unidas.map((c) => c.id)) }] : [];
    },
  },
  {
    id: "cable-tierra",
    nivel: "corregir",
    clausula: "770.14.4.4",
    aplica: (m) => m.escena.cables.some((c) => m.funcionCable(c).tipo === "tierra" && aTierraPrincipal(m, c)),
    revisar: (m) => {
      const minimo = Math.max(LIMITES.seccion.jabalina, ...m.lineaPrincipal.filter((c) => !esDeDescargador(m, c)).map((c) => c.seccionMm2));
      return m.escena.cables
        .filter((c) => m.funcionCable(c).tipo === "tierra" && aTierraPrincipal(m, c) && c.seccionMm2 < minimo)
        .map((c) => ({ detalle: D.seccion(D.conductorTierra, fmtNumero(c.seccionMm2), fmtNumero(minimo)), lugares: enCable(c) }));
    },
  },
  {
    id: "masas",
    nivel: "grave",
    clausula: "770.14.4.6",
    aplica: (m) => m.cargas.some(tieneTierra),
    revisar: (m) => m.cargas
      .filter((c) => tieneTierra(c) && m.funcion(c.id, "PE").tipo !== "tierra")
      .map((c) => ({ detalle: D.sinTierra(m.nombre(c.id)), lugares: enComponente(m, c.id) })),
  },
  {
    id: "colores",
    nivel: "corregir",
    clausula: "770.10.3.8.5",
    aplica: siempre,
    revisar: (m) => {
      const DE_FASE = { L: "marron", L2: "negro", L3: "rojo" };
      const grupos = new Map<string, { funcion: string; color: string; cables: Cable[] }>();
      for (const c of m.escena.cables) {
        const f = m.funcionCable(c);
        const reservado = c.color === "celeste" || c.color === "verdeAmarillo";
        const mal = f.tipo === "neutro" ? c.color !== "celeste"
          : f.tipo === "tierra" ? c.color !== "verdeAmarillo"
          : f.tipo === "retorno" ? reservado
          : f.tipo === "fase" && (reservado || (m.trifasica && c.color !== DE_FASE[f.fase]));
        if (!mal) continue;
        const funcion = f.tipo === "retorno" ? D.retorno : f.tipo === "neutro" ? R.origenes.N : f.tipo === "tierra" ? R.origenes.PE
          : m.trifasica && f.tipo === "fase" && f.fase === "L" ? "fase L1" : R.origenes[f.tipo === "fase" ? f.fase : "L"];
        const clave = `${funcion}|${c.color}`;
        if (!grupos.has(clave)) grupos.set(clave, { funcion, color: T.colores[c.color].toLowerCase(), cables: [] });
        grupos.get(clave)!.cables.push(c);
      }
      return [...grupos.values()].map((g) => ({ detalle: D.color(g.funcion, g.color, g.cables.length), lugares: enCable(...g.cables) }));
    },
  },
  {
    id: "polaridad",
    nivel: "grave",
    clausula: "770.19.3.1",
    aplica: (m) => m.cargas.length > 0,
    revisar: (m) => m.cargas.flatMap((c) => {
      const bornes = (definicion(c.tipo)?.bornes ?? []).map((b) => ({ id: b.id, f: m.funcion(c.id, b.id) })).filter((b) => b.f.tipo !== "ninguna");
      const faseDe = (f: Funcion) => (f.tipo === "fase" || f.tipo === "retorno" ? f.fase : undefined);
      const activos = bornes.filter((b) => b.id !== "PE");
      const fases = activos.flatMap((b) => faseDe(b.f) ?? []);
      const mal = bornes.some(({ id, f }) => (id === "PE") !== (f.tipo === "tierra"))
        || activos.some(({ id, f }) => (id === "N" && !!faseDe(f)) || (/^L\d?$/.test(id) && !faseDe(f)))
        // Entre dos fases hay 380 V; en el calefactor trifásico, en cambio, cada borne va con la suya.
        || (c.tipo === "calefactorTrifasico" ? new Set(fases).size < fases.length : new Set(fases).size > 1);
      return mal ? [{ detalle: D.polaridad(m.nombre(c.id)), lugares: enComponente(m, c.id) }] : [];
    }),
  },
  {
    id: "cable-pelado",
    nivel: "grave",
    clausula: "770.10.3.8.3",
    aplica: siempre,
    revisar: (m) => {
      const ids = m.escena.componentes.filter((c) => c.tipo === "puntoPelado" && !c.parametros.aislado).map((c) => c.id);
      return ids.length > 0 ? [{ detalle: D.pelado(ids.length), lugares: enComponente(m, ...ids) }] : [];
    },
  },
  {
    id: "sin-canalizar",
    nivel: "corregir",
    clausula: "770.10.1",
    aplica: siempre,
    revisar: (m) => {
      const rutas = rutasDeCables(m.original);
      // El cable de la jabalina sale del suelo: no se le pide caño.
      const enJabalina = (c: Cable) => [c.desde, c.hasta].some((e) => m.componente(e.componenteId)?.tipo === "jabalina");
      const fuera = m.escena.cables.filter((c) => m.lugar(c.desde.componenteId) !== m.lugar(c.hasta.componenteId) && !rutas.has(c.id) && !enJabalina(c));
      return fuera.length > 0 ? [{ detalle: D.porFuera(fuera.length), lugares: enCable(...fuera) }] : [];
    },
  },
  {
    id: "cano-lleno",
    nivel: "corregir",
    clausula: "770.10.3.8.4",
    aplica: (m) => !!m.original.conductos?.length,
    revisar: (m) => {
      const rutas = rutasDeCables(m.original);
      const deLinea = new Set(m.escena.cables
        .filter((c) => activo(m, c) && (esPrincipal(m, c) || (!circuitoDe(m, c) && m.cargasDe(c).length > 0)))
        .flatMap((c) => rutas.get(c.id) ?? []));
      return Object.entries(resultadoConductos(m.original)).flatMap(([conductoId, r]): Defecto[] => {
        const lugares = [{ conductoId }];
        const interior = INTERIOR_CANO[String(m.original.conductos!.find((c) => c.id === conductoId)?.parametros.diametro)] ?? Infinity;
        return [
          ...(r.ocupacion > K.ocupacionMaximaCano ? [{ detalle: D.canoLleno(r.rotulo, Math.ceil(r.ocupacion * 100), Math.round(K.ocupacionMaximaCano * 100)), lugares }] : []),
          ...(deLinea.has(conductoId) && interior < LIMITES.interiorCano ? [{ detalle: D.canoFino(r.rotulo, LIMITES.interiorCano), lugares }] : []),
        ];
      });
    },
  },
  {
    id: "cano-compartido",
    nivel: "corregir",
    clausula: "770.10.3.8.2",
    aplica: (m) => !!m.original.conductos?.length,
    revisar: (m) => {
      const rotulos = resultadoConductos(m.original);
      return [...circuitosPorCano(m)].flatMap(([conductoId, claves]) => {
        if (claves.size < 2) return [];
        const circuitos = [...claves].map((id) => m.circuitos.find((c) => c.proteccionId === id));
        const generales = circuitos.filter((c): c is Circuito => !!c && !c.trifasico && (c.tipo === "iluminacion" || c.tipo === "tomas"));
        const L = LIMITES.canoCompartido;
        const bien = generales.length === claves.size && generales.length <= L.circuitos
          && new Set(generales.map((c) => c.fase)).size === 1
          && generales.reduce((s, c) => s + c.inA, 0) <= L.amperes
          && new Set(generales.flatMap((c) => c.bocas)).size <= L.bocas;
        if (bien) return [];
        const nombres = [...claves].map((id, i) => (id === "principal" ? R.lineaPrincipal : circuitos[i] ? nombreCircuito(circuitos[i]) : R.seccional));
        return [{ detalle: D.canoCompartido(rotulos[conductoId].rotulo, nombres.join(", ")), lugares: [{ conductoId }] }];
      });
    },
  },
  {
    id: "uniones",
    nivel: "corregir",
    clausula: "770.10.3.8.3",
    aplica: (m) => m.escena.componentes.some((c) => c.tipo === "empalme" || c.tipo === "puntoPelado"),
    revisar: (m) => m.escena.componentes.filter((c) => c.tipo === "empalme" || c.tipo === "puntoPelado").flatMap((c) => {
      const cables = m.escena.cables.filter((x) => [x.desde, x.hasta].some((e) => e.componenteId === c.id && e.borne !== BORNE_ENTRADA));
      const mayor = Math.max(0, ...cables.map((x) => x.seccionMm2));
      return cables.length >= 2 && cables.length > LIMITES.empalme(mayor)
        ? [{ detalle: D.union(m.nombre(c.id), cables.length, fmtNumero(mayor)), lugares: enComponente(m, c.id) }]
        : [];
    }),
  },
  {
    id: "llave-neutro",
    nivel: "recomendacion",
    aplica: (m) => m.escena.componentes.some((c) => c.tipo in CONTACTOS),
    revisar: (m) => m.escena.componentes.filter((c) => c.tipo in CONTACTOS && c.tipo !== "automaticoEscalera").flatMap((c) => {
      const enNeutro = CONTACTOS[c.tipo].flatMap((k) => [k.de, k.a]).some((b) => m.funcion(c.id, b).tipo === "neutro");
      const enCorto = m.cortos.some((x) => x.componenteId === c.id);
      return enNeutro && !enCorto ? [{ detalle: D.llaveNeutro(m.nombre(c.id)), lugares: enComponente(m, c.id) }] : [];
    }),
  },
  {
    id: "conexion-floja",
    nivel: "grave",
    clausula: "770.19.3.1",
    aplica: (m) => m.escena.cables.length > 0,
    revisar: (m) => {
      const puntas = m.escena.cables.flatMap((c) => [c.desde, c.hasta].map((e) => ({ c, e })));
      const flojas = puntas.filter(({ e }) => e.flojo && e.borne !== BORNE_ENTRADA);
      const sueltas = puntas.filter(({ e }) => e.borne === BORNE_ENTRADA);
      return [[flojas, D.floja], [sueltas, D.suelta]].flatMap(([lista, texto]) => {
        const p = lista as typeof puntas;
        return p.length > 0 ? [{ detalle: (texto as typeof D.floja)(p.length), lugares: enCable(...p.map((x) => x.c)) }] : [];
      });
    },
  },
  {
    id: "descargador",
    nivel: "recomendacion",
    clausula: "770.15.4",
    aplica: siempre,
    revisar: (m) => {
      const fases: Fase[] = m.trifasica ? ["L", "L2", "L3"] : ["L"];
      const equipos = m.escena.componentes.filter((c) => c.tipo === "descargador");
      return fases
        .filter((fase) => !equipos.some((c) => {
          const f = m.funcion(c.id, "L");
          return f.tipo === "fase" && f.fase === fase && m.funcion(c.id, "PE").tipo === "tierra";
        }))
        .map((fase) => ({
          detalle: D.sinDescargador(m.trifasica && fase === "L" ? "fase L1" : R.origenes[fase]),
          lugares: equipos.length > 0 ? enComponente(m, ...equipos.map((c) => c.id)) : m.tableroPrincipal ? [{ componenteId: m.tableroPrincipal }] : [],
        }));
    },
  },
];

export const agrupada = (r: Regla): Regla => ({ ...r, revisar: (m) => agrupar(r.revisar(m)) });
export const REGLAS: Regla[] = CONTROLES.map(agrupada);
