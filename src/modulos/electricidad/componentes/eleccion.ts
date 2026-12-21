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
