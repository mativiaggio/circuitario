// Ciclo de un paso de simulación (ERS 6.5).
import { BORNE_ENTRADA, type Componente, type Escena } from "../../../escena/tipos";
import { prepararEscena, resultadoConductos } from "./canalizacion";
import { accionDeModulo, juntarContenedores } from "./contenedores";
import { gravedadDescarga } from "./descarga";
import { actualizarContacto, claveContacto, estaQuemado, firmaContacto, heredarContactos } from "./contactos";
import { T } from "../../../textos";
import type { Medida } from "../../tipos";
import { bool, construirCircuito, num, proteccionCerrada, resistenciaJabalina, type CircuitoConstruido } from "./circuito";
import { arrancando, CARGAS, encendida, esCarga } from "./cargas";
import { CONFIG_MOTOR as K } from "./config";
import { esTrifasico, fasesPilar, fusibleCerrado, idFusible, neutroCortado } from "./acometida";
import { CERO, eficaz, potenciaActiva, sumar, type Fasor } from "./fasores";
import { evaluarContactores, evaluarEscaleras } from "./mando";
import { acumularSobretension, bornesCarga, caeRayo, cartuchoAgotado } from "./sobretension";
import {
  corrienteDiferencial,
  estadoProteccionInicial,
  evaluarDiferencial,
  evaluarTermomagnetico,
  type CorrientesPolos,
} from "./protecciones";
import { resolverCircuito, type Solucion } from "./solver";
import type {
  CausaQuemado,
  EstadoElectrico,
  EstadoProteccion,
  EstadoProtectorTension,
  ResultadoCable,
  ResultadoComponente,
  ResultadoElectrico,
} from "./tipos";

const M = T.electricidad.medidas;

const TERMOMAGNETICOS: Record<string, string[]> = {
  termomagnetico: ["L"],
  termomagnetico1p: ["L"],
  // El tetrapolar cuida los cuatro polos: con que uno salte, abren todos.
  termomagnetico4p: ["L", "L2", "L3", "N"],
};
const esTermomagnetico = (tipo: string) => tipo in TERMOMAGNETICOS;

export function estadoInicial(escena: Escena): EstadoElectrico {
  const protecciones: Record<string, EstadoProteccion> = {};
  for (const c of escena.componentes) {
    if (esTermomagnetico(c.tipo) || c.tipo === "diferencial" || c.tipo === "pilar") protecciones[c.id] = estadoProteccionInicial();
  }
  return { tiempo: 0, protecciones, contactos: {}, tocando: {}, protectores: {} };
}

export interface Resuelto {
  construido: CircuitoConstruido;
  solucion: Solucion;
  /** Corriente de cada resistencia, de a hacia b. */
  corrientes: Fasor[];
  /** Corriente por "componente:parte". */
  porParte: Map<string, Fasor>;
}

function fasorNodos(s: Solucion, a: number, b: number): Fasor {
  return { re: s.tensiones[a] - s.tensiones[b], im: s.tensionesIm[a] - s.tensionesIm[b] };
}

/** Tensión entre dos nodos del circuito. */
export function tensionNodos(r: Resuelto, a: number, b: number): Fasor {
  return fasorNodos(r.solucion, a, b);
}

/**
 * Con dimmers: la carga que ve cada uno sale de sus propios bornes (Thévenin entre L y S), así regula
 * igual en la fase o en el neutro. Una resolución con el dimmer abierto da la tensión en vacío y otra
 * con el dimmer cerrado, la corriente: Rcarga ≈ Vvacío / Icerrado.
 */
function cargasDeDimmers(escena: Escena, estado: EstadoElectrico): Map<string, number> | undefined {
  const dimmers = escena.componentes.filter((c) => c.tipo === "dimmer");
  if (dimmers.length === 0) return undefined;
  const conNivel = (nivel: number) => ({
    ...escena,
    componentes: escena.componentes.map((c) => (c.tipo === "dimmer" ? { ...c, parametros: { ...c.parametros, nivel } } : c)),
  });
  const abierto = construirCircuito(conNivel(0), estado);
  const Vabierto = resolverCircuito(abierto.circuito);
  const cerrado = construirCircuito(conNivel(100), estado);
  const Vcerrado = resolverCircuito(cerrado.circuito);
  const cargas = new Map<string, number>();
  for (const d of dimmers) {
    const l = abierto.nodoDe(d.id, "L");
    const s = abierto.nodoDe(d.id, "S");
    if (l === undefined || s === undefined) continue;
    const vacio = Math.abs(eficaz(fasorNodos(Vabierto, l, s)));
    const corriente = Math.abs(eficaz(fasorNodos(Vcerrado, l, s)) / K.resistenciaLlave);
    if (corriente > 1e-6 && vacio > 1e-3) cargas.set(d.id, Math.max(0, vacio / corriente - K.resistenciaLlave));
  }
  return cargas;
}

export function resolver(escena: Escena, estado: EstadoElectrico): Resuelto {
  const construido = construirCircuito(escena, estado, cargasDeDimmers(escena, estado));
  const solucion = resolverCircuito(construido.circuito);
  const corrientes = construido.circuito.resistencias.map(({ a, b, r }) => {
    const v = fasorNodos(solucion, a, b);
    return { re: v.re / r, im: v.im / r };
  });
  const porParte = new Map<string, Fasor>();
  construido.etiquetas.forEach((e, i) => {
    if (e.tipo === "componente") porParte.set(`${e.id}:${e.parte}`, corrientes[i]);
  });
  return { construido, solucion, corrientes, porParte };
}

/** Tensión entre dos bornes. Un borne que no existe cuenta como la referencia (nodo 0). */
function fasorEntre(r: Resuelto, id: string, a: string, b: string): Fasor {
  return tensionNodos(r, r.construido.nodoDe(id, a) ?? 0, r.construido.nodoDe(id, b) ?? 0);
}

export function tensionEntre(r: Resuelto, id: string, a: string, b: string): number {
  return eficaz(fasorEntre(r, id, a, b));
}

/** Protector de tensión: corta fuera de rango y reconecta después de la espera, ya en rango. */
export function evaluarProtector(
  c: Componente,
  previo: EstadoProtectorTension,
  tension: number,
  dt: number,
): EstadoProtectorTension {
  const v = Math.abs(tension);
  const espera = num(c, "espera", 10);
  if (v < K.tensionMinimaProtector) return { cortado: true, causa: "sinTension", espera };
  if (v > num(c, "alta", 245)) return { cortado: true, causa: "alta", espera };
  if (v < num(c, "baja", 180)) return { cortado: true, causa: "baja", espera };
  if (!previo.cortado) return { cortado: false, causa: null, espera: 0 };
  const resta = previo.espera - dt;
  return resta <= 0 ? { cortado: false, causa: null, espera: 0 } : { cortado: true, causa: "reconectando", espera: resta };
}

function polos(r: Resuelto, id: string): CorrientesPolos {
  return { L: r.porParte.get(`${id}:L`) ?? CERO, N: r.porParte.get(`${id}:N`) ?? CERO };
}

/** Corriente del más cargado de esos polos. */
function mayorCorriente(r: Resuelto, id: string, partes: string[]): number {
  return Math.max(...partes.map((p) => Math.abs(eficaz(r.porParte.get(`${id}:${p}`) ?? CERO))));
}

/** Potencia que pasa por un aparato: la suma de sus fases contra el neutro. */
function potenciaFases(r: Resuelto, id: string, fases: { parte: string; borne: string }[], neutro: string): number {
  const p = fases.reduce(
    (s, f) => s + potenciaActiva(fasorEntre(r, id, f.borne, neutro), r.porParte.get(`${id}:${f.parte}`) ?? CERO),
    0,
  );
  return Math.abs(p);
}

/** Lo que mide el medidor del pilar. Contra la referencia si el neutro está cortado: ahí mide la red. */
function potenciaPilar(r: Resuelto, c: Componente): number {
  const fases = fasesPilar(c).map((f) => ({ parte: f.borne, borne: f.borne }));
  return potenciaFases(r, c.id, fases, neutroCortado(c) ? "" : "N");
}

export function paso(
  escena: Escena,
  estadoPrevio: EstadoElectrico,
  dt: number,
): { estado: EstadoElectrico; resultado: ResultadoElectrico } {
  // Las cajas se simulan como sus módulos; después se junta todo en la caja.
  const expansion = prepararEscena(escena);
  const r = pasoPlano(expansion.escena, estadoPrevio, dt);
  const resultado = juntarContenedores(r.resultado, expansion);
  if (escena.conductos?.length) resultado.conductos = resultadoConductos(escena);
  return { estado: r.estado, resultado };
}

function pasoPlano(
  escena: Escena,
  estadoPrevio: EstadoElectrico,
  dt: number,
): { estado: EstadoElectrico; resultado: ResultadoElectrico } {
  let estado: EstadoElectrico = {
    tiempo: estadoPrevio.tiempo + dt,
    protecciones: { ...estadoPrevio.protecciones },
    contactos: heredarContactos(estadoPrevio.contactos ?? {}, escena.cables),
    tocando: { ...estadoPrevio.tocando },
    protectores: { ...estadoPrevio.protectores },
    pulsados: { ...estadoPrevio.pulsados },
    cargas: { ...estadoPrevio.cargas },
    energias: { ...estadoPrevio.energias },
    arranques: { ...estadoPrevio.arranques },
    baterias: { ...estadoPrevio.baterias },
    contactores: { ...estadoPrevio.contactores },
    temporizadores: { ...estadoPrevio.temporizadores },
    sobretensiones: { ...estadoPrevio.sobretensiones },
    quemados: { ...estadoPrevio.quemados },
    rayos: { ...estadoPrevio.rayos },
    descargas: { ...estadoPrevio.descargas },
    tipos: {},
  };
  // Un componente que ya no está, o que ahora es de otro tipo (otro aparato en el mismo lugar del
  // tablero o de la caja), arranca como nuevo: sin disparos, cortes ni persona tocándolo.
  const tipoActual = new Map(
    escena.componentes.map((c) => [c.id, c.parametros.variante ? `${c.tipo}:${String(c.parametros.variante)}` : c.tipo]),
  );
  // Los fusibles de las otras fases tienen su propio estado.
  for (const c of escena.componentes) if (esTrifasico(c)) for (const f of fasesPilar(c)) tipoActual.set(idFusible(c.id, f.borne), "pilar");
  for (const mapa of [
    estado.protecciones, estado.protectores!, estado.tocando, estado.pulsados!, estado.cargas!,
    estado.energias!, estado.arranques!, estado.baterias!, estado.contactores!, estado.temporizadores!,
    estado.sobretensiones!, estado.quemados!, estado.rayos!, estado.descargas!,
  ]) {
    for (const id of Object.keys(mapa)) {
      const antes = estadoPrevio.tipos?.[id];
      if (!tipoActual.has(id) || (antes !== undefined && antes !== tipoActual.get(id))) delete mapa[id];
    }
  }
  for (const [id, tipo] of tipoActual) estado.tipos![id] = tipo;

  let resuelto: Resuelto;
  try {
    resuelto = resolver(escena, estado);
    if (dt > 0) {
      estado = { ...estado, contactos: actualizarContactos(escena, estado, resuelto, dt), cargas: actualizarCargas(escena, estado, resuelto, dt) };
    }
    const contactoresCambiados = new Set<string>();
    for (let iter = 0; iter < K.maxIteracionesDisparo; iter++) {
      // La integración térmica se hace una sola vez por paso.
      const dtTermico = iter === 0 ? dt : 0;
      let hayDisparos = false;
      const protecciones = { ...estado.protecciones };
      for (const c of escena.componentes) {
        if (!esTermomagnetico(c.tipo) && c.tipo !== "diferencial") continue;
        const previo = protecciones[c.id] ?? estadoProteccionInicial();
        let nuevo: EstadoProteccion;
        if (esTermomagnetico(c.tipo)) {
          nuevo = evaluarTermomagnetico(c, previo, mayorCorriente(resuelto, c.id, TERMOMAGNETICOS[c.tipo]), proteccionCerrada(c, estado) ? dtTermico : 0);
          if (!proteccionCerrada(c, estado) && !previo.disparado) {
            // Abierto a mano: se enfría.
            nuevo = { ...previo, energia: Math.max(0, previo.energia - dtTermico / K.termomagnetico.tiempoEnfriamiento) };
          }
        } else {
          nuevo = evaluarDiferencial(previo, polos(resuelto, c.id));
        }
        if (nuevo.disparado && !previo.disparado) hayDisparos = true;
        protecciones[c.id] = nuevo;
      }
      // Fusible del pilar: es el más lento. Si abre una protección de adentro, no llega a quemarse.
      for (const c of escena.componentes) {
        if (c.tipo !== "pilar" || hayDisparos) continue;
        let seQuemo = false;
        for (const f of fasesPilar(c)) {
          const id = idFusible(c.id, f.borne);
          const previo = protecciones[id] ?? estadoProteccionInicial();
          const nuevo = evaluarTermomagnetico(
            { ...c, parametros: { in: num(c, "fusible", K.fusiblePilar), curva: "C" } },
            previo,
            mayorCorriente(resuelto, c.id, [f.borne]),
            fusibleCerrado(c, f, estado) ? dtTermico : 0,
          );
          if (nuevo.disparado && !previo.disparado) seQuemo = true;
          protecciones[id] = nuevo;
        }
        if (seQuemo) hayDisparos = true;
      }
      // Protectores de tensión: miden la entrada y abren o cierran su relé.
      const protectores = { ...estado.protectores };
      for (const c of escena.componentes) {
        if (c.tipo !== "protectorTension") continue;
        const previo = protectores[c.id] ?? { cortado: false, causa: null, espera: 0 };
        const nuevo = evaluarProtector(c, previo, tensionEntre(resuelto, c.id, "L_in", "N_in"), dtTermico);
        if (nuevo.cortado !== previo.cortado) hayDisparos = true;
        protectores[c.id] = nuevo;
      }
      const { contactores, cambio: cambioContactor } = evaluarContactores(escena, estado, resuelto, contactoresCambiados);
      const { temporizadores, cambio: cambioEscalera } = evaluarEscaleras(escena, estado, resuelto, dtTermico);
      if (cambioContactor || cambioEscalera) hayDisparos = true;
      estado = { ...estado, protecciones, protectores, contactores, temporizadores };
      if (!hayDisparos) break;
      resuelto = resolver(escena, estado);
    }
    const pilares = escena.componentes.filter((c) => c.tipo === "pilar" && estadoPrevio.rayoPendiente?.[c.id]);
    for (const c of pilares) {
      estado = { ...estado, ...caeRayo(escena, estado, resuelto, c), rayos: { ...estado.rayos, [c.id]: (estado.rayos?.[c.id] ?? 0) + 1 } };
    }
    if (pilares.length > 0) resuelto = resolver(escena, estado);
  } catch {
    return { estado, resultado: resultadoVacio(escena, estado, T.errores.motor) };
  }

  const resultado = armarResultado(escena, estado, resuelto);
  return { estado: avanzarAparatos(escena, estado, resuelto, dt), resultado };
}

const POLO_MEDIDOR = [{ parte: "L", borne: "L_in" }];

/** Medidores, arranque de motores y baterías: lo que cambia para el paso siguiente. */
function avanzarAparatos(escena: Escena, estado: EstadoElectrico, r: Resuelto, dt: number): EstadoElectrico {
  const energias = { ...estado.energias };
  const arranques = { ...estado.arranques };
  const baterias = { ...estado.baterias };
  for (const c of escena.componentes) {
    const v = () => Math.abs(tensionEntre(r, c.id, "L", "N"));
    if (c.tipo === "pilar") {
      energias[c.id] = (energias[c.id] ?? 0) + (potenciaPilar(r, c) * dt) / 3.6e6;
    } else if (c.tipo === "medidorRiel") {
      energias[c.id] = (energias[c.id] ?? 0) + (potenciaFases(r, c.id, POLO_MEDIDOR, "N_in") * dt) / 3.6e6;
    } else if (esCarga(c.tipo) && CARGAS[c.tipo].arranque) {
      // Sin tensión se detiene; con poca, no llega a arrancar y sigue pidiendo la corriente de arranque.
      if (!encendida(c) || v() < K.tensionMotorDetenido) arranques[c.id] = 0;
      else if (v() >= K.tensionMinimaAparato) arranques[c.id] = (arranques[c.id] ?? 0) + dt;
    } else if (c.tipo === "luzEmergencia") {
      const actual = baterias[c.id] ?? 100;
      const paso = (100 * dt) / (Math.max(1, num(c, "autonomia", K.autonomiaEmergencia)) * 60);
      baterias[c.id] = Math.min(100, Math.max(0, actual + (emergenciaConLuz(c, estado, v()) ? -paso : paso)));
    }
  }
  return { ...estado, energias, arranques, baterias, ...acumularSobretension(escena, estado, r, dt) };
}

/** Si desde ese borne se llega a una puesta a tierra siguiendo solo cables. */
export function llegaATierra(r: Resuelto, id: string, borne: string): boolean {
  const inicio = r.construido.nodoDe(id, borne);
  if (inicio === undefined) return false;
  const vecinos = new Map<number, number[]>();
  r.construido.circuito.resistencias.forEach(({ a, b }, i) => {
    const e = r.construido.etiquetas[i];
    const conduce = e.tipo === "cable" || (e.tipo === "componente" && (e.parte === "tierra" || e.parte === "PE"));
    if (!conduce) return;
    vecinos.set(a, [...(vecinos.get(a) ?? []), b]);
    vecinos.set(b, [...(vecinos.get(b) ?? []), a]);
  });
  const vistos = new Set([inicio]);
  for (const n of vistos) {
    if (n === r.construido.tierra) return true;
    for (const v of vecinos.get(n) ?? []) vistos.add(v);
  }
  return false;
}

/** La luz de emergencia funciona a batería: sin tensión de red o con el botón de prueba apretado. */
function emergenciaConLuz(c: Componente, estado: EstadoElectrico, tension: number): boolean {
  return tension < K.tensionMinimaAparato || !!estado.pulsados?.[c.id];
}

function corrientesDeCables(r: Resuelto): Map<string, number> {
  const m = new Map<string, number>();
  r.construido.etiquetas.forEach((e, i) => {
    if (e.tipo === "cable") m.set(e.id, Math.abs(eficaz(r.corrientes[i])));
  });
  return m;
}

function actualizarContactos(escena: Escena, estado: EstadoElectrico, r: Resuelto, dt: number) {
  const corrientes = corrientesDeCables(r);
  const contactos = { ...estado.contactos };
  for (const cable of escena.cables) {
    for (const extremo of ["desde", "hasta"] as const) {
      const e = cable[extremo];
      const clave = claveContacto(cable.id, extremo);
      if (e.borne === BORNE_ENTRADA) {
        delete contactos[clave];
        continue;
      }
      contactos[clave] = actualizarContacto(contactos[clave], firmaContacto(e), corrientes.get(cable.id) ?? 0, !!e.flojo, dt);
    }
  }
  return contactos;
}

/** Celular en la toma USB: carga mientras hay tensión; desenchufado conserva la batería. */
function actualizarCargas(escena: Escena, estado: EstadoElectrico, r: Resuelto, dt: number) {
  const cargas = { ...estado.cargas };
  for (const c of escena.componentes) {
    if (c.tipo !== "tomaUsb") continue;
    const actual = cargas[c.id] ?? K.cargaInicialCelular;
    const hayTension = Math.abs(tensionEntre(r, c.id, "L", "N")) >= K.tensionMinimaAparato;
    cargas[c.id] = bool(c, "celular", false) && hayTension && !estado.quemados?.[c.id] ? Math.min(100, actual + K.velocidadCarga * dt) : actual;
  }
  return cargas;
}

export function accion(estado: EstadoElectrico, idComponente: string, nombreAccion: string): EstadoElectrico {
  const { componenteId, nombre } = accionDeModulo(idComponente, nombreAccion);
  if (nombre === "rearmar") {
    return { ...estado, protecciones: { ...estado.protecciones, [componenteId]: estadoProteccionInicial() } };
  }
  if (nombre === "tocar" || nombre === "soltar") {
    return { ...estado, tocando: { ...estado.tocando, [componenteId]: nombre === "tocar" } };
  }
  if (nombre === "pulsar" || nombre === "liberar") {
    return { ...estado, pulsados: { ...estado.pulsados, [componenteId]: nombre === "pulsar" } };
  }
  if (nombre === "reponer") {
    const quemados = { ...estado.quemados };
    delete quemados[componenteId];
    return { ...estado, quemados, sobretensiones: { ...estado.sobretensiones, [componenteId]: 0 } };
  }
  if (nombre === "rayo") return { ...estado, rayoPendiente: { ...estado.rayoPendiente, [componenteId]: true } };
  if (nombre === "cambiarCartucho") return { ...estado, descargas: { ...estado.descargas, [componenteId]: 0 } };
  if (nombre === "cero") return { ...estado, energias: { ...estado.energias, [componenteId]: 0 } };
  if (nombre === "test") {
    return {
      ...estado,
      protecciones: { ...estado.protecciones, [componenteId]: { disparado: true, causa: "prueba", energia: 0 } },
    };
  }
  return estado;
}

// ---------- Formato ----------

export function fmtTension(v: number): string {
  return `${Math.abs(v) < 0.05 ? "0" : v.toFixed(1).replace(".", ",")} V`;
}

export function fmtCorriente(i: number): string {
  const a = Math.abs(i);
  if (a < 1e-4) return "0 A";
  if (a < 1) return `${(a * 1000).toFixed(1).replace(".", ",")} mA`;
  return `${a.toFixed(2).replace(".", ",")} A`;
}

export function fmtNumero(n: number): string {
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

export function fmtEnergia(kwh: number): string {
  return `${kwh.toFixed(3).replace(".", ",")} kWh`;
}

export function fmtTiempo(s: number): string {
  const t = Math.ceil(s - 1e-6);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

export function fmtPotencia(p: number): string {
  return `${Math.abs(p) < 0.05 ? "0" : p.toFixed(1).replace(".", ",")} W`;
}

function medida(etiqueta: string, valor: string): Medida {
  return { etiqueta, valor };
}

// ---------- Resultado ----------

function resultadoVacio(escena: Escena, estado: EstadoElectrico, error: string | null): ResultadoElectrico {
  const componentes: Record<string, ResultadoComponente> = {};
  for (const c of escena.componentes) {
    const p = estado.protecciones[c.id];
    componentes[c.id] = {
      medidas: [],
      tension: 0,
      corriente: 0,
      potencia: 0,
      brillo: 0,
      encendida: false,
      disparado: p?.disparado ?? false,
      causa: p?.causa ?? null,
      progresoTermico: p?.energia ?? 0,
    };
  }
  const cables: Record<string, ResultadoCable> = {};
  for (const cable of escena.cables) {
    cables[cable.id] = { medidas: [], activo: false, corriente: 0, largo: 0, resistencia: 0 };
  }
  return { error, tiempo: estado.tiempo, componentes, cables };
}

/** Un artefacto quemado no hace nada, tenga la tensión que tenga. */
function marcarQuemado(res: ResultadoComponente, causa: CausaQuemado): void {
  const Q = T.electricidad.quemado;
  res.quemado = causa;
  res.potencia = 0;
  res.brillo = 0;
  for (const k of ["encendida", "funcionando", "arrancando", "sonando", "cargando"] as const) if (res[k]) res[k] = false;
  const aviso = Q.avisos[causa];
  res.avisos = [aviso, ...(res.avisos ?? []).filter((a) => a !== T.electricidad.cargas.noArranca)];
  res.medidas = [medida(M.estado, Q.estado), ...res.medidas.filter((m) => m.etiqueta !== M.estado && m.etiqueta !== M.potencia)];
}

function armarResultado(escena: Escena, estado: EstadoElectrico, r: Resuelto): ResultadoElectrico {
  const resultado = resultadoVacio(escena, estado, null);
  const tension = (id: string, a: string, b: string) => tensionEntre(r, id, a, b);
  /** Tensión de un nodo contra el neutro del transformador. */
  const alNeutro = (n: number | undefined) => (n === undefined ? 0 : eficaz(tensionNodos(r, n, 0)));
  /** Corriente por una parte del componente, o la suma de varias. */
  const parte = (id: string, ...partes: string[]) => eficaz(sumar(...partes.map((p) => r.porParte.get(`${id}:${p}`) ?? CERO)));
  /** Tensión de un borne contra el piso (la tierra lejana). */
  const aTierra = (id: string, b: string) => {
    const n = r.construido.nodoDe(id, b);
    return n === undefined ? 0 : eficaz(tensionNodos(r, n, r.construido.tierra));
  };
  /** Avisos y medidas de un aparato con carcasa: tensión de contacto, polaridad y persona. */
  const agregarCarcasa = (c: Componente, res: ResultadoComponente) => {
    const avisos = (res.avisos ??= []);
    res.tensionContacto = Math.abs(aTierra(c.id, "PE"));
    res.medidas.push(medida(M.tensionContacto, fmtTension(res.tensionContacto)));
    if (res.tensionContacto > K.tensionCarcasaPeligrosa) avisos.push(T.electricidad.avisos.carcasaConTension);
    if (Math.abs(aTierra(c.id, "N")) > K.tensionCarcasaPeligrosa && Math.abs(aTierra(c.id, "L")) < K.tensionCarcasaPeligrosa) {
      avisos.push(T.electricidad.avisos.polaridadInvertida);
    }
    res.tocando = !!estado.tocando[c.id];
    if (res.tocando) {
      const persona = parte(c.id, "persona");
      res.corrientePersona = Math.abs(persona);
      const gravedad = gravedadDescarga(persona);
      if (gravedad === "noPuedeSoltarse" || gravedad === "fibrilacion") avisos.push(T.electricidad.avisos.descarga);
      res.medidas.push(medida(M.persona, `${fmtCorriente(persona)} · ${T.electricidad.gravedades[gravedad]}`));
    }
    if (avisos.length === 0) delete res.avisos;
  };

  for (const c of escena.componentes) {
    const res = resultado.componentes[c.id];
    if (esCarga(c.tipo)) {
      const G = T.electricidad.cargas;
      const conMotor = !!CARGAS[c.tipo].arranque;
      const prendida = encendida(c);
      res.tension = tension(c.id, "L", "N");
      res.corriente = Math.abs(parte(c.id, "carga"));
      res.potencia = Math.abs(res.tension * res.corriente);
      const v = Math.abs(res.tension);
      res.funcionando = prendida && v >= K.tensionMinimaAparato;
      res.arrancando = prendida && v >= K.tensionMotorDetenido && arrancando(c, estado.arranques?.[c.id]);
      if (conMotor && res.arrancando && !res.funcionando) res.avisos = [G.noArranca];
      const estadoTexto = !prendida ? G.apagado : res.arrancando ? G.arrancando : res.funcionando ? G.funcionando : G.sinTension;
      res.medidas = [
        medida(M.estado, estadoTexto),
        medida(`${M.tension} L–N`, fmtTension(v)),
        medida(M.corriente, fmtCorriente(res.corriente)),
        medida(M.potencia, fmtPotencia(res.potencia)),
        medida(M.fuga, fmtCorriente(parte(c.id, "fuga", "falla"))),
      ];
      agregarCarcasa(c, res);
      continue;
    }
    switch (c.tipo) {
      case "pilar": {
        const P = T.electricidad.pilar;
        const tri = esTrifasico(c);
        const fases = fasesPilar(c);
        const conTierra = llegaATierra(r, c.id, "PE");
        res.tension = tension(c.id, "L", "N");
        res.corriente = mayorCorriente(r, c.id, fases.map((f) => f.borne));
        res.potencia = potenciaPilar(r, c);
        res.energia = estado.energias?.[c.id] ?? 0;
        res.rayos = estado.rayos?.[c.id] ?? 0;
        res.fusibles = fases.map((f) => {
          const p = estado.protecciones[idFusible(c.id, f.borne)];
          return { borne: f.borne, etiqueta: f.etiqueta, quemado: !!p?.disparado, causa: p?.causa ?? null };
        });
        const de = (nombre: string, etiqueta: string) => (tri ? `${nombre} ${etiqueta}` : nombre);
        res.medidas = [
          ...res.fusibles.map((f, i) =>
            medida(
              de(P.fusible, f.etiqueta),
              f.quemado ? `${P.quemado} (${T.electricidad.causas[f.causa ?? ""] ?? ""})` : bool(c, fases[i].parametro, true) ? P.puesto : P.sacado,
            ),
          ),
          ...fases.map((f) => medida(`${M.tension} ${f.etiqueta}–N`, fmtTension(tension(c.id, f.borne, "N")))),
          ...(tri
            ? fases.map((f, i) => {
                const g = fases[(i + 1) % fases.length];
                return medida(`${M.tension} ${f.etiqueta}–${g.etiqueta}`, fmtTension(tension(c.id, f.borne, g.borne)));
              })
            : []),
          ...fases.map((f) => medida(de(M.corriente, f.etiqueta), fmtCorriente(parte(c.id, f.borne)))),
          ...(tri ? [medida(`${M.corriente} N`, fmtCorriente(parte(c.id, "N")))] : []),
          medida(M.potencia, fmtPotencia(res.potencia)),
          medida(P.energia, fmtEnergia(res.energia)),
          medida(P.tierra, conTierra ? P.conTierra : P.sinTierra),
        ];
        if (neutroCortado(c)) res.avisos = [P.avisoNeutro];
        break;
      }
      case "calefactorTrifasico": {
        const G = T.electricidad.cargas;
        const fases = [["L", "carga"], ["L2", "carga2"], ["L3", "carga3"]];
        const tensiones = fases.map(([b]) => Math.abs(tension(c.id, b, "N")));
        const corrientes = fases.map(([, p]) => Math.abs(parte(c.id, p)));
        const conTension = tensiones.filter((v) => v >= K.tensionMinimaAparato).length;
        res.tension = Math.max(...tensiones);
        res.corriente = Math.max(...corrientes);
        // Resistencias: tensión y corriente en fase dentro de cada una.
        res.potencia = tensiones.reduce((s, v, i) => s + v * corrientes[i], 0);
        res.funcionando = encendida(c) && conTension > 0;
        res.medidas = [
          medida(M.estado, !encendida(c) ? G.apagado : conTension === 3 ? G.funcionando : conTension > 0 ? G.conFases(conTension) : G.sinTension),
          ...tensiones.map((v, i) => medida(`${M.tension} L${i + 1}–N`, fmtTension(v))),
          ...corrientes.map((x, i) => medida(`${M.corriente} L${i + 1}`, fmtCorriente(x))),
          medida(M.potencia, fmtPotencia(res.potencia)),
          medida(M.fuga, fmtCorriente(parte(c.id, "fuga", "falla"))),
        ];
        agregarCarcasa(c, res);
        break;
      }
      case "contactor": {
        const C = T.electricidad.contactor;
        res.accionado = !!estado.contactores?.[c.id];
        res.tension = tension(c.id, "A1", "A2");
        const contactos = ["contacto1", "contacto2", "contacto3", "contacto4"];
        res.corriente = mayorCorriente(r, c.id, contactos);
        res.medidas = [
          medida(C.contactos, res.accionado ? C.cerrados : C.abiertos),
          medida(C.bobina, fmtTension(Math.abs(res.tension))),
          ...contactos.map((p, i) => medida(`${M.corriente} ${2 * i + 1}–${2 * i + 2}`, fmtCorriente(parte(c.id, p)))),
        ];
        break;
      }
      case "automaticoEscalera": {
        const A = T.electricidad.escalera;
        res.restante = estado.temporizadores?.[c.id] ?? 0;
        res.accionado = res.restante > 0;
        res.tension = tension(c.id, "L", "N");
        res.corriente = Math.abs(parte(c.id, "contacto"));
        res.medidas = [
          medida(M.estado, res.accionado ? A.contando(fmtTiempo(res.restante)) : A.enEspera),
          medida(`${M.tension} L–N`, fmtTension(res.tension)),
          medida(M.corriente, fmtCorriente(res.corriente)),
        ];
        break;
      }
      case "medidorRiel": {
        res.tension = tension(c.id, "L_in", "N_in");
        res.corriente = Math.abs(parte(c.id, "L"));
        res.potencia = potenciaFases(r, c.id, POLO_MEDIDOR, "N_in");
        res.energia = estado.energias?.[c.id] ?? 0;
        res.medidas = [
          medida(T.electricidad.pilar.energia, fmtEnergia(res.energia)),
          medida(M.potencia, fmtPotencia(res.potencia)),
          medida(M.tension, fmtTension(res.tension)),
          medida(M.corriente, fmtCorriente(res.corriente)),
        ];
        break;
      }
      case "descargador": {
        const D = T.electricidad.descargador;
        const limite = Math.max(1, num(c, "rayos", K.rayosDescargador));
        const conTierra = llegaATierra(r, c.id, "PE");
        res.tension = tension(c.id, "L", "N");
        res.descargas = Math.min(limite, estado.descargas?.[c.id] ?? 0);
        res.agotado = cartuchoAgotado(c, estado);
        res.medidas = [
          medida(D.cartucho, res.agotado ? D.agotado : D.bien),
          medida(D.absorbidos, `${res.descargas} ${D.de} ${limite}`),
          medida(`${M.tension} L–N`, fmtTension(res.tension)),
          medida(D.tierra, conTierra ? T.electricidad.pilar.conTierra : T.electricidad.pilar.sinTierra),
        ];
        const avisos: string[] = [];
        if (res.agotado) avisos.push(D.avisoAgotado);
        if (!conTierra && Math.abs(res.tension) >= K.tensionMinimaAparato) avisos.push(D.avisoSinTierra);
        if (avisos.length > 0) res.avisos = avisos;
        break;
      }
      case "tuboLed": {
        res.tension = tension(c.id, "L", "N");
        res.corriente = Math.abs(parte(c.id, "carga"));
        res.potencia = Math.abs(res.tension * res.corriente);
        // El driver regula: mientras le alcance la tensión, la luz es siempre la misma.
        res.encendida = Math.abs(res.tension) >= K.tensionMinimaDriver;
        res.brillo = res.encendida ? 1 : 0;
        res.medidas = [
          medida(M.estado, res.encendida ? T.electricidad.encendida : T.electricidad.apagada),
          medida(M.tension, fmtTension(res.tension)),
          medida(M.corriente, fmtCorriente(res.corriente)),
          medida(M.potencia, fmtPotencia(res.potencia)),
        ];
        break;
      }
      case "luzEmergencia": {
        const G = T.electricidad.emergencia;
        res.tension = tension(c.id, "L", "N");
        res.corriente = Math.abs(parte(c.id, "carga"));
        res.carga = estado.baterias?.[c.id] ?? 100;
        const aBateria = emergenciaConLuz(c, estado, Math.abs(res.tension));
        res.encendida = aBateria && res.carga > 0;
        res.apretado = !!estado.pulsados?.[c.id];
        res.cargando = !aBateria && res.carga < 100;
        res.medidas = [
          medida(M.estado, res.encendida ? G.conBateria : aBateria ? G.descargada : res.cargando ? G.cargando : G.enEspera),
          medida(G.bateria, `${Math.round(res.carga)} %`),
          medida(M.tension, fmtTension(res.tension)),
        ];
        break;
      }
      case "red": {
        const k = r.construido.fuentes.indexOf(c.id);
        res.tension = tension(c.id, "L", "N");
        res.corriente =
          k >= 0 ? eficaz({ re: r.solucion.corrientesFuentes[k], im: r.solucion.corrientesFuentesIm[k] }) : 0;
        res.medidas = [
          medida(`${M.tension} L–N`, fmtTension(res.tension)),
          medida(`${M.tension} N–PE`, fmtTension(tension(c.id, "N", "PE"))),
          medida(M.corriente, fmtCorriente(res.corriente)),
          medida(M.potencia, fmtPotencia(res.tension * res.corriente)),
        ];
        break;
      }
      case "jabalina": {
        res.tension = aTierra(c.id, "PE");
        res.corriente = Math.abs(parte(c.id, "tierra"));
        res.medidas = [
          medida(M.resistenciaTierra, `${fmtNumero(resistenciaJabalina(c))} Ω`),
          medida(M.fuga, fmtCorriente(res.corriente)),
          medida(M.tensionTierra, fmtTension(Math.abs(res.tension))),
        ];
        break;
      }
      case "protectorTension": {
        const p = estado.protectores?.[c.id];
        const P = T.electricidad.protector;
        res.tension = tension(c.id, "L_in", "N_in");
        res.corriente = Math.abs(parte(c.id, "L"));
        res.corte = p?.cortado ? p.causa : null;
        res.reconexion = p?.causa === "reconectando" ? Math.ceil(p.espera) : 0;
        const estadoTexto = res.corte
          ? `${P.cortes[res.corte]}${res.corte === "reconectando" ? ` (${P.reconectaEn(res.reconexion)})` : ""}`
          : P.normal;
        res.medidas = [
          medida(M.estado, estadoTexto),
          medida(M.tensionEntrada, fmtTension(res.tension)),
          medida(M.tensionSalida, fmtTension(tension(c.id, "L_out", "N_out"))),
          medida(M.corriente, fmtCorriente(res.corriente)),
        ];
        break;
      }
      case "termomagnetico":
      case "termomagnetico1p":
      case "termomagnetico4p":
      case "diferencial": {
        const p = polos(r, c.id);
        const unipolar = c.tipo === "termomagnetico1p";
        const partes = c.tipo === "termomagnetico4p" ? TERMOMAGNETICOS[c.tipo] : unipolar ? ["L"] : ["L", "N"];
        const rotulo = (x: string) => (c.tipo === "termomagnetico4p" && x === "L" ? "L1" : x);
        // El monopolar no tiene neutro: muestra la tensión contra el neutro de la red.
        const contraNeutro = (b: string) => (unipolar ? alNeutro(r.construido.nodoDe(c.id, `L_${b}`)) : tension(c.id, `L_${b}`, `N_${b}`));
        res.tension = contraNeutro("in");
        res.corriente = c.tipo === "termomagnetico4p" ? mayorCorriente(r, c.id, partes) : Math.abs(eficaz(p.L));
        const est = estado.protecciones[c.id];
        const estadoTexto = est?.disparado
          ? `${T.electricidad.disparado} (${T.electricidad.causas[est.causa ?? ""] ?? ""})`
          : bool(c, "cerrado", true)
            ? T.electricidad.cerrado
            : T.electricidad.abierto;
        res.medidas = [
          medida(M.estado, estadoTexto),
          medida(`${M.tension} entrada`, fmtTension(res.tension)),
          medida(`${M.tension} salida`, fmtTension(contraNeutro("out"))),
          ...partes.map((x) => medida(`${M.corriente} ${rotulo(x)}`, fmtCorriente(parte(c.id, x)))),
        ];
        if (esTermomagnetico(c.tipo)) {
          res.medidas.push(medida(M.termico, `${Math.round((est?.energia ?? 0) * 100)} %`));
        } else {
          res.corrienteDiferencial = corrienteDiferencial(p);
          res.medidas.push(medida(M.diferencial, fmtCorriente(res.corrienteDiferencial)));
        }
        break;
      }
      case "lampara": {
        const nominal = Math.max(1e-3, num(c, "potencia", 60));
        res.tension = tension(c.id, "A", "B");
        res.corriente = Math.abs(parte(c.id, "carga"));
        res.potencia = (res.tension * res.tension) / ((K.tensionRed * K.tensionRed) / nominal);
        res.brillo = Math.min(1, res.potencia / nominal);
        res.encendida = res.potencia >= K.umbralEncendido * nominal;
        res.medidas = [
          medida(M.estado, res.encendida ? T.electricidad.encendida : T.electricidad.apagada),
          medida(M.tension, fmtTension(res.tension)),
          medida(M.corriente, fmtCorriente(res.corriente)),
          medida(M.potencia, fmtPotencia(res.potencia)),
        ];
        break;
      }
      case "llave1": {
        res.tension = tension(c.id, "A", "B");
        res.corriente = Math.abs(parte(c.id, "contacto"));
        res.medidas = [
          medida(M.estado, bool(c, "cerrada", false) ? T.electricidad.cerrada : T.electricidad.abierta),
          medida(M.tension, fmtTension(res.tension)),
          medida(M.corriente, fmtCorriente(res.corriente)),
        ];
        break;
      }
      case "llaveCombinacion": {
        const via = num(c, "posicion", 1) === 2 ? "2" : "1";
        res.tension = tension(c.id, "C", via);
        res.corriente = Math.abs(parte(c.id, "contacto"));
        res.medidas = [
          medida(M.estado, `C–${via}`),
          medida(`${M.tension} C–1`, fmtTension(tension(c.id, "C", "1"))),
          medida(`${M.tension} C–2`, fmtTension(tension(c.id, "C", "2"))),
          medida(M.corriente, fmtCorriente(res.corriente)),
        ];
        break;
      }
      case "toma": {
        res.tension = tension(c.id, "L", "N");
        const carga = parte(c.id, "carga");
        const fuga = parte(c.id, "fuga", "falla");
        res.corriente = Math.abs(parte(c.id, "carga", "fuga", "falla"));
        res.potencia = Math.abs(res.tension * carga);
        res.medidas = [
          medida(M.estado, bool(c, "enchufado", true) ? T.electricidad.enchufado : T.electricidad.desenchufado),
          medida(`${M.tension} L–N`, fmtTension(res.tension)),
          medida(`${M.tension} L–PE`, fmtTension(tension(c.id, "L", "PE"))),
          medida(M.corriente, fmtCorriente(res.corriente)),
          medida(M.potencia, fmtPotencia(res.potencia)),
          medida(M.fuga, fmtCorriente(fuga)),
        ];
        const avisos: string[] = [];
        const maxA = num(c, "maxA", 0);
        if (maxA > 0 && res.corriente > maxA) avisos.push(T.electricidad.avisos.tomaSobrecargada(maxA));
        const seccionMinima = num(c, "seccionMinima", 0);
        const llegaFino = escena.cables.some(
          (x) => x.seccionMm2 < seccionMinima && [x.desde, x.hasta].some((e) => e.componenteId === c.id && (e.borne === "L" || e.borne === "N")),
        );
        if (llegaFino) avisos.push(T.electricidad.avisos.cableFinoToma);
        if (avisos.length > 0) res.avisos = avisos;
        agregarCarcasa(c, res);
        break;
      }
      case "llaveDoble": {
        const D = T.electricidad.modulos;
        res.tension = tension(c.id, "L", "1");
        res.corriente = Math.abs(parte(c.id, "contacto1")) + Math.abs(parte(c.id, "contacto2"));
        res.medidas = [1, 2].map((t) =>
          medida(D.tecla(t), bool(c, `cerrada${t}`, false) ? T.electricidad.cerrada : T.electricidad.abierta),
        );
        res.medidas.push(medida(M.corriente, fmtCorriente(res.corriente)));
        break;
      }
      case "llaveCruce": {
        const cruzada = num(c, "posicion", 1) === 2;
        res.corriente = Math.abs(parte(c.id, "contacto1")) + Math.abs(parte(c.id, "contacto2"));
        res.medidas = [
          medida(M.estado, cruzada ? T.electricidad.modulos.cruzada : T.electricidad.modulos.directa),
          medida(M.corriente, fmtCorriente(res.corriente)),
        ];
        break;
      }
      case "pulsador": {
        res.apretado = !!estado.pulsados?.[c.id];
        res.tension = tension(c.id, "A", "B");
        res.corriente = Math.abs(parte(c.id, "contacto"));
        res.medidas = [
          medida(M.estado, res.apretado ? T.electricidad.modulos.apretado : T.electricidad.modulos.suelto),
          medida(M.corriente, fmtCorriente(res.corriente)),
        ];
        break;
      }
      case "dimmer": {
        res.tension = tension(c.id, "L", "S");
        res.corriente = Math.abs(parte(c.id, "contacto"));
        res.medidas = [
          medida(T.electricidad.modulos.nivel, `${Math.round(num(c, "nivel", 100))} %`),
          medida(M.corriente, fmtCorriente(res.corriente)),
        ];
        break;
      }
      case "timbre": {
        res.tension = tension(c.id, "A", "B");
        res.corriente = Math.abs(parte(c.id, "carga"));
        res.sonando = Math.abs(res.tension) >= K.tensionMinimaAparato;
        res.medidas = [
          medida(M.estado, res.sonando ? T.electricidad.timbre.sonando : T.electricidad.timbre.callado),
          medida(M.tension, fmtTension(res.tension)),
          medida(M.corriente, fmtCorriente(res.corriente)),
        ];
        break;
      }
      case "tomaUsb": {
        const D = T.electricidad.modulos;
        res.tension = tension(c.id, "L", "N");
        res.corriente = Math.abs(parte(c.id, "carga"));
        res.carga = estado.cargas?.[c.id] ?? K.cargaInicialCelular;
        const conCelular = bool(c, "celular", false);
        res.cargando = conCelular && res.carga < 100 && Math.abs(res.tension) >= K.tensionMinimaAparato;
        res.medidas = [
          medida(`${M.tension} L–N`, fmtTension(res.tension)),
          medida(D.carga, conCelular ? `${Math.floor(res.carga)} % · ${res.cargando ? D.cargando : res.carga >= 100 ? D.cargado : D.sinCarga}` : "—"),
        ];
        break;
      }
      case "puntoPelado": {
        res.tension = alNeutro(r.construido.nodoDe(c.id, "1"));
        const aislado = bool(c, "aislado", false);
        res.medidas = [
          medida(M.estado, aislado ? T.electricidad.pelado.encintado : T.electricidad.pelado.alAire),
          medida(M.tensionTierra, fmtTension(res.tension)),
        ];
        const avisos: string[] = [];
        if (!aislado && Math.abs(res.tension) > K.tensionCarcasaPeligrosa) avisos.push(T.electricidad.avisos.sinAislar);
        res.tocando = !!estado.tocando[c.id];
        if (res.tocando) {
          const persona = aislado ? 0 : parte(c.id, "persona");
          res.corrientePersona = Math.abs(persona);
          const gravedad = gravedadDescarga(persona);
          if (gravedad === "noPuedeSoltarse" || gravedad === "fibrilacion") avisos.push(T.electricidad.avisos.descarga);
          res.medidas.push(medida(M.persona, `${fmtCorriente(persona)} · ${T.electricidad.gravedades[gravedad]}`));
        }
        if (avisos.length > 0) res.avisos = avisos;
        break;
      }
      case "bornera":
      case "empalme": {
        res.tension = alNeutro(r.construido.nodoDe(c.id, "1"));
        res.medidas = [medida(M.tensionTierra, fmtTension(res.tension))];
        break;
      }
    }
  }

  for (const c of escena.componentes) {
    const quemado = estado.quemados?.[c.id];
    if (quemado && bornesCarga(c.tipo).length > 0) marcarQuemado(resultado.componentes[c.id], quemado);
  }

  r.construido.etiquetas.forEach((e, i) => {
    if (e.tipo !== "cable") return;
    const corriente = Math.abs(eficaz(r.corrientes[i]));
    const largo = r.construido.largos.get(e.id) ?? 0;
    const resistencia = r.construido.circuito.resistencias[i].r;
    resultado.cables[e.id] = {
      corriente,
      largo,
      resistencia,
      caida: corriente * resistencia,
      activo: corriente > K.umbralCorrienteVisible,
      medidas: [
        medida(M.corriente, fmtCorriente(corriente)),
        medida(M.largo, `${largo.toFixed(2).replace(".", ",")} m`),
        medida(M.resistencia, `${(resistencia * 1000).toFixed(2).replace(".", ",")} mΩ`),
        medida(M.caida, `${fmtNumero(corriente * resistencia)} V`),
      ],
    };
  });

  // Cables que no entraron al circuito: punta suelta o contacto quemado.
  const avisar = (id: string, texto: string) => {
    const c = resultado.componentes[id];
    if (c && !(c.avisos ??= []).includes(texto)) c.avisos.push(texto);
  };
  for (const cable of escena.cables) {
    const quemados = (["desde", "hasta"] as const).filter((x) => estaQuemado(estado.contactos, cable.id, x, cable[x]));
    for (const x of quemados) {
      avisar(cable[x].componenteId, T.electricidad.avisos.conexionQuemada);
      const c = resultado.componentes[cable[x].componenteId];
      if (c && !(c.bornesQuemados ??= []).includes(cable[x].borne)) c.bornesQuemados.push(cable[x].borne);
    }
    if (r.construido.largos.has(cable.id)) continue;
    const suelto = cable.desde.borne === BORNE_ENTRADA || cable.hasta.borne === BORNE_ENTRADA;
    const texto = quemados.length > 0 ? T.electricidad.avisos.conexionQuemada : suelto ? T.electricidad.sinConectar : null;
    if (texto) {
      resultado.cables[cable.id] = { ...resultado.cables[cable.id], medidas: [medida(M.estado, texto)], activo: false };
      if (quemados.length > 0) resultado.cables[cable.id].avisos = [texto];
    }
  }

  return resultado;
}
