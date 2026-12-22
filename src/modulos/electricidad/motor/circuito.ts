// Escena → circuito de resistencias y fuentes (ERS 6.1).
import type { Cable, Componente, Escena } from "../../../escena/tipos";
import { definicion } from "../catalogo";
import { fasesPilar, fusibleCerrado, neutroCortado } from "./acometida";
import { CONFIG_MOTOR as K } from "./config";
import { polar } from "./fasores";
import type { Circuito } from "./solver";
import { estaQuemado } from "./contactos";
import type { EstadoElectrico } from "./tipos";
import { encendida, esCarga, resistenciaCarga } from "./cargas";
import { bool, num } from "./valores";

export { bool, num };

/** Qué representa cada resistencia del circuito, para leer su corriente después. */
export type EtiquetaRama =
  | { tipo: "cable"; id: string }
  | { tipo: "componente"; id: string; parte: string }
  | { tipo: "tierra" };

export interface CircuitoConstruido {
  circuito: Circuito;
  /** Resistencia i del circuito ↔ etiqueta i. */
  etiquetas: EtiquetaRama[];
  /** Fuente k del circuito ↔ id de la red k. */
  fuentes: string[];
  nodoDe(componenteId: string, borne: string): number | undefined;
  largos: Map<string, number>;
  /** Nodo de la tierra lejana: el piso donde está parada una persona. */
  tierra: number;
}

const clave = (componenteId: string, borne: string) => `${componenteId}::${borne}`;

class UnionFind {
  private padre = new Map<string, string>();
  tiene(x: string) {
    return this.padre.has(x);
  }
  agregar(x: string) {
    if (!this.padre.has(x)) this.padre.set(x, x);
  }
  raiz(x: string): string {
    let r = x;
    while (this.padre.get(r) !== r) r = this.padre.get(r)!;
    let a = x;
    while (a !== r) {
      const sig = this.padre.get(a)!;
      this.padre.set(a, r);
      a = sig;
    }
    return r;
  }
  unir(a: string, b: string) {
    this.padre.set(this.raiz(a), this.raiz(b));
  }
}

/** Cable ya preparado para simular: con el largo de su recorrido por los caños, si va por adentro. */
export type CableSimulado = Cable & { largoM?: number };

export function largoCable(escena: Escena, cable: CableSimulado): number {
  if (cable.largoM !== undefined) return Math.max(K.largoMinimoCable, cable.largoM);
  const a = escena.componentes.find((c) => c.id === cable.desde.componenteId);
  const b = escena.componentes.find((c) => c.id === cable.hasta.componenteId);
  if (!a || !b) return K.largoMinimoCable;
  const px = Math.hypot(a.x - b.x, a.y - b.y);
  return Math.max(K.largoMinimoCable, px * escena.config.escalaMetrosPorPx);
}

export function proteccionCerrada(c: Componente, estado: EstadoElectrico): boolean {
  return bool(c, "cerrado", true) && !estado.protecciones[c.id]?.disparado;
}

/**
 * Dimmer de corte de fase: entrega a la carga la fracción k de la tensión (y toma k veces la corriente),
 * sin desbalancear fase y neutro. Se modela como una resistencia en serie ajustada a la carga que
 * alimenta: R = Rcarga·(1/k − 1). La carga sale de una primera resolución con el dimmer cerrado.
 */
export function resistenciaDimmer(nivel: number, cargaOhm: number | undefined): number | null {
  const k = Math.min(1, Math.max(0, nivel / 100));
  if (k <= 0) return null;
  if (cargaOhm === undefined || k >= 1) return K.resistenciaLlave;
  // Tope: con una carga casi nula, no hace falta una resistencia astronómica (y empeora el sistema).
  return Math.min(1e7, Math.max(K.resistenciaLlave, cargaOhm * (1 / k - 1)));
}

export function resistenciaJabalina(c: Componente): number {
  return Math.max(0.1, num(c, "resistencia", K.resistenciaJabalina));
}

export function construirCircuito(
  escena: Escena,
  estado: EstadoElectrico,
  /** Resistencia de la carga que alimenta cada dimmer (de una resolución previa). */
  cargasDimmer?: Map<string, number>,
): CircuitoConstruido {
  const uf = new UnionFind();
  const componentes = escena.componentes.filter((c) => definicion(c.tipo));
  // Los contenedores no tienen bornes propios: los de sus módulos ya son componentes aparte.
  const bornesPropios = (c: Componente) => {
    const def = definicion(c.tipo)!;
    return def.bornes.length > 0 ? (def.bornesDe?.(c) ?? def.bornes) : [];
  };

  for (const c of componentes) {
    for (const b of bornesPropios(c)) uf.agregar(clave(c.id, b.id));
    if (c.tipo === "bornera") {
      const [primero, ...resto] = definicion(c.tipo)!.bornes;
      for (const b of resto) uf.unir(clave(c.id, primero.id), clave(c.id, b.id));
    }
  }

  // Numeración de nodos: 0 es la referencia (neutro del transformador).
  const nodoDeRaiz = new Map<string, number>();
  const tierra = 1;
  let siguiente = 2;
  const nodoDe = (componenteId: string, borne: string): number | undefined => {
    const k = clave(componenteId, borne);
    return uf.tiene(k) ? nodoDeRaiz.get(uf.raiz(k)) : undefined;
  };
  for (const c of componentes) {
    for (const b of bornesPropios(c)) {
      const r = uf.raiz(clave(c.id, b.id));
      if (!nodoDeRaiz.has(r)) nodoDeRaiz.set(r, siguiente++);
    }
  }

  const resistencias: Circuito["resistencias"] = [];
  const etiquetas: EtiquetaRama[] = [];
  const fuentesCircuito: Circuito["fuentes"] = [];
  const fuentes: string[] = [];
  const n = (c: Componente, borne: string) => nodoDeRaiz.get(uf.raiz(clave(c.id, borne)))!;
  const agregar = (a: number, b: number, r: number, etiqueta: EtiquetaRama) => {
    resistencias.push({ a, b, r });
    etiquetas.push(etiqueta);
  };

  // El neutro del transformador está puesto a tierra en la calle.
  agregar(tierra, 0, K.resistenciaTierraTransformador, { tipo: "tierra" });

  /** Carcasa de un aparato con tierra: fuga, falla franca y persona que la toca. */
  const agregarCarcasa = (c: Componente, parte: (p: string) => EtiquetaRama, conectado: boolean) => {
    // Una carcasa suelta queda al potencial del piso, no al del neutro.
    agregar(n(c, "PE"), tierra, K.resistenciaAislacion, parte("aislacion"));
    // La persona está parada en el piso.
    if (estado.tocando?.[c.id]) agregar(n(c, "PE"), tierra, K.resistenciaPersona, parte("persona"));
    if (!conectado) return;
    const fuga = num(c, "fugaMa", 0) / 1000;
    if (fuga > 0) agregar(n(c, "L"), n(c, "PE"), K.tensionRed / fuga, parte("fuga"));
    if (bool(c, "falla", false)) agregar(n(c, "L"), n(c, "PE"), K.resistenciaFalla, parte("falla"));
  };

  for (const c of componentes) {
    const parte = (p: string): EtiquetaRama => ({ tipo: "componente", id: c.id, parte: p });
    // Quemado: su resistencia se cortó. La carcasa y una falla de aislación siguen ahí.
    const agregarCarga = (a: string, b: string, potencia: number, nombre = "carga") => {
      if (!estado.quemados?.[c.id]) agregar(n(c, a), n(c, b), (K.tensionRed * K.tensionRed) / potencia, parte(nombre));
    };
    const polo = (entrada: string, salida: string, nombre: string) =>
      agregar(n(c, entrada), n(c, salida), K.resistenciaPoloProteccion, parte(nombre));
    if (esCarga(c.tipo)) {
      // La fuga y la falla están antes de la llave del artefacto: siguen aunque esté apagado.
      agregarCarcasa(c, parte, true);
      if (encendida(c) && !estado.quemados?.[c.id]) agregar(n(c, "L"), n(c, "N"), resistenciaCarga(c, estado.arranques?.[c.id]), parte("carga"));
      continue;
    }
    switch (c.tipo) {
      case "red": {
        const interno = siguiente++;
        fuentesCircuito.push({ a: interno, b: 0, v: num(c, "tension", K.tensionRed) });
        fuentes.push(c.id);
        agregar(interno, n(c, "L"), K.resistenciaFuente, parte("L"));
        agregar(0, n(c, "N"), K.resistenciaFuente, parte("N"));
        agregar(n(c, "PE"), tierra, K.resistenciaPuestaATierra - K.resistenciaTierraTransformador, parte("PE"));
        break;
      }
      case "pilar": {
        // El fusible corta solo la fase; el neutro sigue de largo.
        for (const f of fasesPilar(c)) {
          const interno = siguiente++;
          const { re, im } = polar(num(c, "tension", K.tensionRed), f.angulo);
          fuentesCircuito.push({ a: interno, b: 0, v: re, vi: im });
          fuentes.push(c.id);
          if (fusibleCerrado(c, f, estado)) agregar(interno, n(c, f.borne), K.resistenciaFuente, parte(f.borne));
        }
        if (!neutroCortado(c)) agregar(0, n(c, "N"), K.resistenciaFuente, parte("N"));
        break;
      }
      case "tuboLed": {
        agregarCarga("L", "N", Math.max(1, num(c, "potencia", 18)));
        break;
      }
      case "luzEmergencia": {
        const llena = (estado.baterias?.[c.id] ?? 100) >= 100;
        agregarCarga("L", "N", llena ? K.potenciaEmergenciaLlena : K.potenciaCargaEmergencia);
        break;
      }
      case "jabalina": {
        agregar(n(c, "PE"), tierra, resistenciaJabalina(c), parte("tierra"));
        break;
      }
      case "termomagnetico":
      case "diferencial": {
        if (proteccionCerrada(c, estado)) {
          polo("L_in", "L_out", "L");
          polo("N_in", "N_out", "N");
        }
        break;
      }
      case "termomagnetico1p": {
        if (proteccionCerrada(c, estado)) polo("L_in", "L_out", "L");
        break;
      }
      case "termomagnetico4p": {
        if (proteccionCerrada(c, estado)) for (const p of ["L", "L2", "L3", "N"]) polo(`${p}_in`, `${p}_out`, p);
        break;
      }
      case "medidorRiel": {
        polo("L_in", "L_out", "L");
        polo("N_in", "N_out", "N");
        break;
      }
      case "contactor": {
        agregar(n(c, "A1"), n(c, "A2"), (K.tensionRed * K.tensionRed) / K.contactor.potenciaBobina, parte("bobina"));
        if (!estado.contactores?.[c.id]) break;
        for (const k of [1, 2, 3, 4]) {
          agregar(n(c, String(2 * k - 1)), n(c, String(2 * k)), K.resistenciaLlave, parte(`contacto${k}`));
        }
        break;
      }
      case "automaticoEscalera": {
        agregar(n(c, "L"), n(c, "N"), (K.tensionRed * K.tensionRed) / K.automaticoEscalera.potencia, parte("circuito"));
        agregar(n(c, "P"), n(c, "N"), K.automaticoEscalera.resistenciaMando, parte("mando"));
        if ((estado.temporizadores?.[c.id] ?? 0) > 0) agregar(n(c, "L"), n(c, "S"), K.resistenciaLlave, parte("contacto"));
        break;
      }
      case "calefactorTrifasico": {
        agregarCarcasa(c, parte, true);
        if (!encendida(c)) break;
        const porFase = Math.max(3, num(c, "potencia", K.potenciaCalefactor)) / 3;
        agregarCarga("L", "N", porFase);
        agregarCarga("L2", "N", porFase, "carga2");
        agregarCarga("L3", "N", porFase, "carga3");
        break;
      }
      case "protectorTension": {
        // El relé une entrada y salida mientras no esté cortado.
        if (!estado.protectores?.[c.id]?.cortado) {
          polo("L_in", "L_out", "L");
          polo("N_in", "N_out", "N");
        }
        break;
      }
      case "lampara": {
        agregarCarga("A", "B", Math.max(1e-3, num(c, "potencia", 60)));
        break;
      }
      case "llave1": {
        if (bool(c, "cerrada", false)) agregar(n(c, "A"), n(c, "B"), K.resistenciaLlave, parte("contacto"));
        break;
      }
      case "llaveCombinacion": {
        const via = num(c, "posicion", 1) === 2 ? "2" : "1";
        agregar(n(c, "C"), n(c, via), K.resistenciaLlave, parte("contacto"));
        break;
      }
      case "llaveDoble": {
        if (bool(c, "cerrada1", false)) agregar(n(c, "L"), n(c, "1"), K.resistenciaLlave, parte("contacto1"));
        if (bool(c, "cerrada2", false)) agregar(n(c, "L"), n(c, "2"), K.resistenciaLlave, parte("contacto2"));
        break;
      }
      case "llaveCruce": {
        const cruzada = num(c, "posicion", 1) === 2;
        agregar(n(c, "A1"), n(c, cruzada ? "B2" : "B1"), K.resistenciaLlave, parte("contacto1"));
        agregar(n(c, "A2"), n(c, cruzada ? "B1" : "B2"), K.resistenciaLlave, parte("contacto2"));
        break;
      }
      case "pulsador": {
        if (estado.pulsados?.[c.id]) agregar(n(c, "A"), n(c, "B"), K.resistenciaLlave, parte("contacto"));
        break;
      }
      case "dimmer": {
        const r = resistenciaDimmer(num(c, "nivel", 100), cargasDimmer?.get(c.id));
        if (r !== null) agregar(n(c, "L"), n(c, "S"), r, parte("contacto"));
        break;
      }
      case "timbre": {
        agregarCarga("A", "B", K.potenciaTimbre);
        break;
      }
      case "tomaUsb": {
        if (!bool(c, "celular", false)) break;
        const lleno = (estado.cargas?.[c.id] ?? K.cargaInicialCelular) >= 100;
        agregarCarga("L", "N", lleno ? K.potenciaCelularLleno : K.potenciaCargaCelular);
        break;
      }
      case "puntoPelado": {
        // El cobre al aire: si nadie lo encintó, la mano toca el conductor (y los pies, el piso).
        if (estado.tocando?.[c.id] && !bool(c, "aislado", false)) {
          agregar(n(c, "1"), tierra, K.resistenciaPersona, parte("persona"));
        }
        break;
      }
      case "toma": {
        agregarCarcasa(c, parte, bool(c, "enchufado", true));
        if (!bool(c, "enchufado", true)) break;
        const p = num(c, "potencia", 0);
        if (p > 0) agregarCarga("L", "N", p);
        break;
      }
    }
  }

  const largos = new Map<string, number>();
  const ids = new Set(componentes.map((c) => c.id));
  for (const cable of escena.cables) {
    if (!ids.has(cable.desde.componenteId) || !ids.has(cable.hasta.componenteId)) continue;
    const a = nodoDe(cable.desde.componenteId, cable.desde.borne);
    const b = nodoDe(cable.hasta.componenteId, cable.hasta.borne);
    if (a === undefined || b === undefined) continue;
    const contactos = estado.contactos ?? {};
    if (estaQuemado(contactos, cable.id, "desde", cable.desde) || estaQuemado(contactos, cable.id, "hasta", cable.hasta)) continue;
    const largo = largoCable(escena, cable);
    largos.set(cable.id, largo);
    const flojos = (cable.desde.flojo ? 1 : 0) + (cable.hasta.flojo ? 1 : 0);
    const r = (K.resistividadCobre * largo) / cable.seccionMm2 + flojos * K.contacto.resistenciaFlojo;
    agregar(a, b, r, { tipo: "cable", id: cable.id });
  }

  return {
    circuito: { cantidadNodos: siguiente, resistencias, fuentes: fuentesCircuito, gmin: K.gmin },
    etiquetas,
    fuentes,
    nodoDe,
    largos,
    tierra,
  };
}
