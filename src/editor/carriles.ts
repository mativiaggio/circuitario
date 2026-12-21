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
    // Un puente se dibuja aparte, como un rulo: no cuenta para el abanico.
    if (c.desde === c.hasta) continue;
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

type Punto = [number, number];
type Direccion = [number, number];

/** Rodeo mínimo, en px, cuando el cable tiene que dar la vuelta. */
const RODEO = 14;

/** Recorrido en ángulo para asas verticales (arriba o abajo); `carril` corre el tramo del medio. */
function vertical(a: Punto, ds: number, b: Punto, dt: number, carril: number): Punto[] {
  const k = carril * SEPARACION_CABLES;
  if (ds === -dt && (b[1] - a[1]) * ds > 0) {
    // Se miran de frente: un tramo horizontal a mitad de camino, en su carril.
    const y = (a[1] + b[1]) / 2 + k;
    return [a, [a[0], y], [b[0], y], b];
  }
  if (ds === dt) {
    // Las dos asas miran para el mismo lado: el tramo horizontal pasa más allá de la más alejada.
    const borde = ds < 0 ? Math.min(a[1], b[1]) : Math.max(a[1], b[1]);
    const y = borde + ds * Math.max(6, RODEO + 2 * SEPARACION_CABLES + k);
    return [a, [a[0], y], [b[0], y], b];
  }
  // El destino queda para atrás: sale, cruza por el medio (en su carril) y entra.
  const y1 = a[1] + ds * RODEO;
  const y2 = b[1] + dt * RODEO;
  const x = (a[0] + b[0]) / 2 + k;
  return [a, [a[0], y1], [x, y1], [x, y2], [b[0], y2], b];
}

/**
 * Puntos del recorrido entre dos puntas que ya salieron de su asa (`a` y `b`), con la dirección
 * hacia afuera de cada asa. Si una asa es vertical y la otra no, devuelve null.
 */
export function puntosCable(a: Punto, da: Direccion, b: Punto, db: Direccion, carril: number): Punto[] | null {
  const aVertical = da[1] !== 0;
  if (aVertical !== (db[1] !== 0)) return null;
  if (aVertical) return vertical(a, da[1], b, db[1], carril);
  // Asas a los costados: se resuelve girado (x por y) y se vuelve a girar.
  const girar = (p: Punto): Punto => [p[1], p[0]];
  return vertical(girar(a), da[0], girar(b), db[0], carril).map(girar);
}

/** Camino SVG por los puntos, con las esquinas redondeadas. */
export function caminoRedondeado(puntos: Punto[], radio: number): string {
  const p = puntos.filter((q, i) => i === 0 || q[0] !== puntos[i - 1][0] || q[1] !== puntos[i - 1][1]);
  let d = `M ${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [ax, ay] = p[i - 1];
    const [x, y] = p[i];
    const [bx, by] = p[i + 1];
    const la = Math.hypot(x - ax, y - ay);
    const lb = Math.hypot(bx - x, by - y);
    const r = Math.min(radio, la / 2, lb / 2);
    if (r <= 0) {
      d += ` L ${x} ${y}`;
      continue;
    }
    d += ` L ${x - ((x - ax) / la) * r} ${y - ((y - ay) / la) * r}`;
    d += ` Q ${x} ${y} ${x + ((bx - x) / lb) * r} ${y + ((by - y) / lb) * r}`;
  }
  const u = p[p.length - 1];
  return `${d} L ${u[0]} ${u[1]}`;
}
