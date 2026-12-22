// Recorrido de los cables por los conductos (caños) que unen los componentes. Funciones puras.
import type { Cable, Conducto, Escena } from "./tipos";

const LARGO_MINIMO = 0.1; // m
const MAX_ALTERNATIVAS = 6;
const MAX_TRAMOS = 12;

/** Largo en metros: el que se indicó o, si no, la distancia en el dibujo por la escala. */
export function largoConducto(escena: Escena, c: Conducto): number {
  const propio = Number(c.parametros.largo ?? 0);
  if (Number.isFinite(propio) && propio > 0) return propio;
  const a = escena.componentes.find((x) => x.id === c.desde);
  const b = escena.componentes.find((x) => x.id === c.hasta);
  if (!a || !b) return LARGO_MINIMO;
  return Math.max(LARGO_MINIMO, Math.hypot(a.x - b.x, a.y - b.y) * escena.config.escalaMetrosPorPx);
}

interface Tramo {
  id: string;
  a: string;
  largo: number;
}

function grafo(escena: Escena): Map<string, Tramo[]> {
  const g = new Map<string, Tramo[]>();
  const sumar = (de: string, t: Tramo) => g.set(de, [...(g.get(de) ?? []), t]);
  for (const c of escena.conductos ?? []) {
    const largo = largoConducto(escena, c);
    sumar(c.desde, { id: c.id, a: c.hasta, largo });
    sumar(c.hasta, { id: c.id, a: c.desde, largo });
  }
  return g;
}

/** Componentes por los que pasa una ruta, desde `origen`; null si no es un camino continuo. */
export function paradas(escena: Escena, ruta: string[], origen: string): string[] | null {
  const lista = [origen];
  for (const id of ruta) {
    const c = escena.conductos?.find((x) => x.id === id);
    const aca = lista[lista.length - 1];
    if (!c || (c.desde !== aca && c.hasta !== aca)) return null;
    lista.push(c.desde === aca ? c.hasta : c.desde);
  }
  return lista;
}

/** Dijkstra desde un componente: por cada alcanzable, los conductos del camino más corto. */
function masCortos(g: Map<string, Tramo[]>, origen: string): Map<string, string[]> {
  const distancia = new Map([[origen, 0]]);
  const camino = new Map<string, string[]>([[origen, []]]);
  const pendientes = new Set([origen]);
  while (pendientes.size > 0) {
    let actual = "";
    for (const p of pendientes) if (actual === "" || distancia.get(p)! < distancia.get(actual)!) actual = p;
    pendientes.delete(actual);
    for (const t of g.get(actual) ?? []) {
      const d = distancia.get(actual)! + t.largo;
      if (d >= (distancia.get(t.a) ?? Infinity)) continue;
      distancia.set(t.a, d);
      camino.set(t.a, [...camino.get(actual)!, t.id]);
      pendientes.add(t.a);
    }
  }
  return camino;
}

const cache = new WeakMap<Escena, Map<string, string[]>>();

/** Conductos por los que va cada cable, en orden desde su punta "desde". Los que van por fuera no están. */
export function rutasDeCables(escena: Escena): Map<string, string[]> {
  const previo = cache.get(escena);
  if (previo) return previo;
  const rutas = new Map<string, string[]>();
  if (escena.conductos?.length) {
    const g = grafo(escena);
    const porOrigen = new Map<string, Map<string, string[]>>();
    for (const c of escena.cables) {
      const a = c.desde.componenteId;
      const b = c.hasta.componenteId;
      if (a === b) continue;
      if (c.ruta) {
        if (c.ruta.length === 0) continue;
        if (paradas(escena, c.ruta, a)?.at(-1) === b) {
          rutas.set(c.id, c.ruta);
          continue;
        }
      }
      if (!porOrigen.has(a)) porOrigen.set(a, masCortos(g, a));
      const ruta = porOrigen.get(a)!.get(b);
      if (ruta?.length) rutas.set(c.id, ruta);
    }
  }
  cache.set(escena, rutas);
  return rutas;
}

export function largoRuta(escena: Escena, ruta: string[]): number {
  let total = 0;
  for (const id of ruta) {
    const c = escena.conductos?.find((x) => x.id === id);
    if (c) total += largoConducto(escena, c);
  }
  return total;
}

/** Recorridos posibles de un cable, sin pasar dos veces por el mismo lugar, del más corto al más largo. */
export function alternativas(escena: Escena, cable: Cable): { ruta: string[]; largo: number }[] {
  const g = grafo(escena);
  const destino = cable.hasta.componenteId;
  const lista: { ruta: string[]; largo: number }[] = [];
  const visitados = new Set<string>();
  let pasos = 0;
  const seguir = (en: string, ruta: string[], largo: number) => {
    if (en === destino) {
      if (ruta.length > 0) lista.push({ ruta, largo });
      return;
    }
    // Tope de búsqueda: con muchos caños cruzados las combinaciones se disparan.
    if (ruta.length >= MAX_TRAMOS || ++pasos > 5000) return;
    visitados.add(en);
    for (const t of g.get(en) ?? []) if (!visitados.has(t.a)) seguir(t.a, [...ruta, t.id], largo + t.largo);
    visitados.delete(en);
  };
  if (cable.desde.componenteId !== destino) seguir(cable.desde.componenteId, [], 0);
  return lista.sort((a, b) => a.largo - b.largo).slice(0, MAX_ALTERNATIVAS);
}
