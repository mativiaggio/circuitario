// Dibujo de los cables dentro de los conductos y altas de conductos. Funciones puras sobre la escena.
import { paradas, rutasDeCables } from "../escena/rutas";
import type { Conducto, Escena } from "../escena/tipos";
import type { RutaDibujo } from "./contexto";

const SEPARACION = 4;

/** Por cada cable que va por conductos: sus paradas y cuánto se corre del eje en cada tramo. */
export function dibujoDeRutas(escena: Escena, anchoDe: (c: Conducto) => number): Map<string, RutaDibujo> {
  const rutas = rutasDeCables(escena);
  const enConducto = new Map<string, string[]>();
  for (const [cable, ruta] of rutas) for (const id of ruta) enConducto.set(id, [...(enConducto.get(id) ?? []), cable]);
  const porId = new Map((escena.conductos ?? []).map((c) => [c.id, c]));
  const salida = new Map<string, RutaDibujo>();
  for (const cable of escena.cables) {
    const ruta = rutas.get(cable.id);
    const lista = ruta && paradas(escena, ruta, cable.desde.componenteId);
    if (!ruta || !lista) continue;
    const corrimientos = ruta.map((id, i) => {
      const conducto = porId.get(id)!;
      const todos = enConducto.get(id)!;
      // Cuando no entran a la separación normal, se aprietan para no salirse del tubo.
      const paso = todos.length > 1 ? Math.min(SEPARACION, (anchoDe(conducto) - 4) / (todos.length - 1)) : 0;
      const c = (todos.indexOf(cable.id) - (todos.length - 1) / 2) * paso;
      // El mismo lado del tubo aunque el cable lo recorra al revés.
      return lista[i] === conducto.desde ? c : -c;
    });
    salida.set(cable.id, { paradas: lista, corrimientos });
  }
  return salida;
}

export function hayConductoEntre(escena: Escena, a: string, b: string): boolean {
  return !!escena.conductos?.some((c) => (c.desde === a && c.hasta === b) || (c.desde === b && c.hasta === a));
}
