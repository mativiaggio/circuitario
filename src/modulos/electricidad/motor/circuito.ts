// Escena → circuito de resistencias y fuentes (ERS 6.1).
import type { Cable, Componente, Escena } from "../../../escena/tipos";
import { definicion } from "../catalogo";
import { CONFIG_MOTOR as K } from "./config";
import type { Circuito } from "./solver";
import { estaQuemado } from "./contactos";
import type { EstadoElectrico } from "./tipos";

/** Qué representa cada resistencia del circuito, para leer su corriente después. */
export type EtiquetaRama =
  | { tipo: "cable"; id: string }
  | { tipo: "componente"; id: string; parte: string };

export interface CircuitoConstruido {
  circuito: Circuito;
  /** Resistencia i del circuito ↔ etiqueta i. */
  etiquetas: EtiquetaRama[];
  /** Fuente k del circuito ↔ id de la red k. */
  fuentes: string[];
  nodoDe(componenteId: string, borne: string): number | undefined;
  largos: Map<string, number>;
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

export function num(c: Componente, nombre: string, porDefecto: number): number {
  const v = c.parametros[nombre];
  // Un valor vacío (un aparato que se sacó y se volvió a poner, un campo borrado) no es cero.
  if (v === undefined || v === "") return porDefecto;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : porDefecto;
}

export function bool(c: Componente, nombre: string, porDefecto: boolean): boolean {
  const v = c.parametros[nombre];
  return typeof v === "boolean" ? v : porDefecto;
}

export function largoCable(escena: Escena, cable: Cable): number {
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

export function construirCircuito(
  escena: Escena,
  estado: EstadoElectrico,
  /** Resistencia de la carga que alimenta cada dimmer (de una resolución previa). */
  cargasDimmer?: Map<string, number>,
): CircuitoConstruido {
  const uf = new UnionFind();
  const componentes = escena.componentes.filter((c) => definicion(c.tipo));

  for (const c of componentes) {
    for (const b of definicion(c.tipo)!.bornes) uf.agregar(clave(c.id, b.id));
    if (c.tipo === "bornera") {
      const [primero, ...resto] = definicion(c.tipo)!.bornes;
      for (const b of resto) uf.unir(clave(c.id, primero.id), clave(c.id, b.id));
    }
  }

  // Numeración de nodos: 0 es la referencia (neutro del transformador).
  const nodoDeRaiz = new Map<string, number>();
  let siguiente = 1;
  const nodoDe = (componenteId: string, borne: string): number | undefined => {
    const k = clave(componenteId, borne);
    return uf.tiene(k) ? nodoDeRaiz.get(uf.raiz(k)) : undefined;
  };
  for (const c of componentes) {
    for (const b of definicion(c.tipo)!.bornes) {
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

  for (const c of componentes) {
    const parte = (p: string): EtiquetaRama => ({ tipo: "componente", id: c.id, parte: p });
    switch (c.tipo) {
      case "red": {
        const interno = siguiente++;
        fuentesCircuito.push({ a: interno, b: 0, v: num(c, "tension", K.tensionRed) });
        fuentes.push(c.id);
        agregar(interno, n(c, "L"), K.resistenciaFuente, parte("L"));
        agregar(0, n(c, "N"), K.resistenciaFuente, parte("N"));
        agregar(n(c, "PE"), 0, K.resistenciaPuestaATierra, parte("PE"));
        break;
      }
      case "termomagnetico":
      case "diferencial": {
        if (proteccionCerrada(c, estado)) {
          agregar(n(c, "L_in"), n(c, "L_out"), K.resistenciaPoloProteccion, parte("L"));
          agregar(n(c, "N_in"), n(c, "N_out"), K.resistenciaPoloProteccion, parte("N"));
        }
        break;
      }
      case "protectorTension": {
        // El relé une entrada y salida mientras no esté cortado.
        if (!estado.protectores?.[c.id]?.cortado) {
          agregar(n(c, "L_in"), n(c, "L_out"), K.resistenciaPoloProteccion, parte("L"));
          agregar(n(c, "N_in"), n(c, "N_out"), K.resistenciaPoloProteccion, parte("N"));
        }
        break;
      }
      case "lampara": {
        const p = Math.max(1e-3, num(c, "potencia", 60));
        agregar(n(c, "A"), n(c, "B"), (K.tensionRed * K.tensionRed) / p, parte("carga"));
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
        agregar(n(c, "A"), n(c, "B"), (K.tensionRed * K.tensionRed) / K.potenciaTimbre, parte("carga"));
        break;
      }
      case "tomaUsb": {
        if (!bool(c, "celular", false)) break;
        const lleno = (estado.cargas?.[c.id] ?? K.cargaInicialCelular) >= 100;
        const p = lleno ? K.potenciaCelularLleno : K.potenciaCargaCelular;
        agregar(n(c, "L"), n(c, "N"), (K.tensionRed * K.tensionRed) / p, parte("carga"));
        break;
      }
      case "puntoPelado": {
        // El cobre al aire: si nadie lo encintó, la mano toca el conductor (y los pies, el piso).
        if (estado.tocando?.[c.id] && !bool(c, "aislado", false)) {
          agregar(n(c, "1"), 0, K.resistenciaPersona, parte("persona"));
        }
        break;
      }
      case "toma": {
        // La persona está parada en el piso: la otra punta es la tierra de referencia.
        if (estado.tocando?.[c.id]) agregar(n(c, "PE"), 0, K.resistenciaPersona, parte("persona"));
        if (!bool(c, "enchufado", true)) break;
        const p = num(c, "potencia", 0);
        if (p > 0) agregar(n(c, "L"), n(c, "N"), (K.tensionRed * K.tensionRed) / p, parte("carga"));
        const fuga = num(c, "fugaMa", 0) / 1000;
        if (fuga > 0) agregar(n(c, "L"), n(c, "PE"), K.tensionRed / fuga, parte("fuga"));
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
  };
}
