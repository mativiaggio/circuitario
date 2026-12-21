// Cable elegido con clic en el interior de un componente (alternativa a arrastrar).
import { BORNE_ENTRADA } from "../../../escena/tipos";
import type { PuntaCable } from "../../tipos";

export const claveDePunta = (p: PuntaCable) => `${p.cableId}|${p.extremo}`;

/** La elección vale solo si esa punta sigue existiendo y sigue suelta; si no, no hay elección. */
export function eleccionValida(elegida: string | null, puntas: PuntaCable[]): string | null {
  if (!elegida) return null;
  const p = puntas.find((x) => claveDePunta(x) === elegida);
  return p && p.borne === BORNE_ENTRADA ? elegida : null;
}

/** Un puente hecho en el interior: sus dos puntas, con el borne de cada una (o "entrada" si está suelta). */
export interface Puente {
  cableId: string;
  color: PuntaCable["color"];
  bornes: [string, string];
}

/** Los puentes del componente, en el orden en que se hicieron. */
export function puentesDe(puntas: PuntaCable[]): Puente[] {
  const porCable = new Map<string, PuntaCable[]>();
  for (const p of puntas) if (p.puente) porCable.set(p.cableId, [...(porCable.get(p.cableId) ?? []), p]);
  return [...porCable.entries()].map(([cableId, [a, b]]) => ({
    cableId,
    color: a.color,
    bornes: [a.borne, (b ?? a).borne],
  }));
}
