// Reparte los cables en el lienzo para que no se superpongan en la misma línea: los que llegan a
// la misma asa se abren en abanico justo antes de llegar, y los que unen los mismos dos componentes
// van por carriles paralelos. Los cables siguen llegando al mismo punto.

export interface CableDibujado {
  id: string;
  desde: string;
  asaDesde: string;
  hasta: string;
  asaHasta: string;
  /** Posición horizontal aproximada de cada punta, para ordenar el abanico sin cruces. */
  xDesde: number;
  xHasta: number;
}

export interface Reparto {
  /** Corrimiento lateral, en px, de la punta de origen y de destino. */
  abanicoDesde: number;
  abanicoHasta: number;
  /** Carril del tramo del medio: 0 es el centro, ±1, ±2… a cada lado. */
  carril: number;
}

/** Separación entre cables paralelos, en px. */
export const SEPARACION_CABLES = 10;

function centrados(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i - (n - 1) / 2);
}

export function distribuirCables(cables: CableDibujado[]): Map<string, Reparto> {
  const reparto = new Map<string, Reparto>(cables.map((c) => [c.id, { abanicoDesde: 0, abanicoHasta: 0, carril: 0 }]));

  // Abanico en cada asa compartida, ordenado por la posición de la otra punta.
  const porAsa = new Map<string, { id: string; lado: "desde" | "hasta"; xOtro: number }[]>();
  const sumar = (clave: string, v: { id: string; lado: "desde" | "hasta"; xOtro: number }) =>
    porAsa.set(clave, [...(porAsa.get(clave) ?? []), v]);
  for (const c of cables) {
    sumar(`${c.desde}\u0000${c.asaDesde}`, { id: c.id, lado: "desde", xOtro: c.xHasta });
    sumar(`${c.hasta}\u0000${c.asaHasta}`, { id: c.id, lado: "hasta", xOtro: c.xDesde });
  }
  for (const lista of porAsa.values()) {
    if (lista.length < 2) continue;
    const orden = [...lista].sort((a, b) => a.xOtro - b.xOtro || a.id.localeCompare(b.id));
    const pos = centrados(orden.length);
    orden.forEach((v, i) => {
      const r = reparto.get(v.id)!;
      if (v.lado === "desde") r.abanicoDesde = pos[i] * SEPARACION_CABLES;
      else r.abanicoHasta = pos[i] * SEPARACION_CABLES;
    });
  }

  // Carriles entre los mismos dos componentes.
  const porPar = new Map<string, CableDibujado[]>();
  for (const c of cables) {
    if (c.desde === c.hasta) continue;
    const clave = [c.desde, c.hasta].sort().join("\u0000");
    porPar.set(clave, [...(porPar.get(clave) ?? []), c]);
  }
  for (const lista of porPar.values()) {
    if (lista.length < 2) continue;
    const orden = [...lista].sort((a, b) => Math.min(a.xDesde, a.xHasta) - Math.min(b.xDesde, b.xHasta) || a.id.localeCompare(b.id));
    const pos = centrados(orden.length);
    orden.forEach((c, i) => (reparto.get(c.id)!.carril = pos[i]));
  }
  return reparto;
}
