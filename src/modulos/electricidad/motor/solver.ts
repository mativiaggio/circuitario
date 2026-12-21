// Solver MNA genérico: resistencias y fuentes de tensión ideales.
// El nodo 0 es la referencia (0 V).

export interface Resistencia {
  a: number;
  b: number;
  r: number;
}

export interface FuenteTension {
  /** Borne positivo. */
  a: number;
  /** Borne negativo. */
  b: number;
  v: number;
}

export interface Circuito {
  cantidadNodos: number; // incluye la referencia (nodo 0)
  resistencias: Resistencia[];
  fuentes: FuenteTension[];
  /** Conductancia de cada nodo a la referencia, para que no queden nodos flotantes. */
  gmin: number;
}

export interface Solucion {
  tensiones: number[]; // por nodo, tensiones[0] = 0
  corrientesFuentes: number[]; // corriente que sale del borne positivo de cada fuente hacia el circuito
}

export class ErrorSolver extends Error {}

/** Resuelve A·x = b por eliminación de Gauss con pivoteo parcial. Modifica A y b. */
export function resolverSistema(A: number[][], b: number[]): number[] {
  const n = b.length;
  for (let col = 0; col < n; col++) {
    let filaPivote = col;
    let maximo = Math.abs(A[col][col]);
    for (let f = col + 1; f < n; f++) {
      const v = Math.abs(A[f][col]);
      if (v > maximo) {
        maximo = v;
        filaPivote = f;
      }
    }
    if (maximo < 1e-15) throw new ErrorSolver("Sistema singular");
    if (filaPivote !== col) {
      [A[col], A[filaPivote]] = [A[filaPivote], A[col]];
      [b[col], b[filaPivote]] = [b[filaPivote], b[col]];
    }
    const filaCol = A[col];
    for (let f = col + 1; f < n; f++) {
      const fila = A[f];
      const factor = fila[col] / filaCol[col];
      if (factor === 0) continue;
      for (let k = col; k < n; k++) fila[k] -= factor * filaCol[k];
      b[f] -= factor * b[col];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let f = n - 1; f >= 0; f--) {
    let suma = b[f];
    for (let k = f + 1; k < n; k++) suma -= A[f][k] * x[k];
    x[f] = suma / A[f][f];
  }
  return x;
}

export function resolverCircuito(c: Circuito): Solucion {
  const nNodos = c.cantidadNodos - 1; // sin la referencia
  const n = nNodos + c.fuentes.length;
  if (n === 0) return { tensiones: [0], corrientesFuentes: [] };

  const A: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const b = new Array<number>(n).fill(0);
  const idx = (nodo: number) => nodo - 1; // -1 = referencia

  for (let i = 0; i < nNodos; i++) A[i][i] += c.gmin;

  for (const { a, b: nb, r } of c.resistencias) {
    if (!(r > 0) || !Number.isFinite(r)) throw new ErrorSolver(`Resistencia inválida: ${r}`);
    const g = 1 / r;
    const ia = idx(a);
    const ib = idx(nb);
    if (ia >= 0) A[ia][ia] += g;
    if (ib >= 0) A[ib][ib] += g;
    if (ia >= 0 && ib >= 0) {
      A[ia][ib] -= g;
      A[ib][ia] -= g;
    }
  }

  c.fuentes.forEach((f, k) => {
    const fila = nNodos + k;
    const ia = idx(f.a);
    const ib = idx(f.b);
    // Incógnita extra: corriente que entra al borne positivo desde el circuito.
    if (ia >= 0) {
      A[ia][fila] += 1;
      A[fila][ia] += 1;
    }
    if (ib >= 0) {
      A[ib][fila] -= 1;
      A[fila][ib] -= 1;
    }
    b[fila] = f.v;
  });

  const x = resolverSistema(A, b);
  if (x.some((v) => !Number.isFinite(v))) throw new ErrorSolver("Solución no finita");

  const tensiones = [0, ...x.slice(0, nNodos)];
  // x[fila] es la corriente que entra al borne + desde el circuito; la que sale es la opuesta.
  const corrientesFuentes = c.fuentes.map((_, k) => -x[nNodos + k]);
  return { tensiones, corrientesFuentes };
}
