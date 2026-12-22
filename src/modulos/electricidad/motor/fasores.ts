// Magnitudes de corriente alterna como fasores: valor eficaz y ángulo, en parte real e imaginaria.

export interface Fasor {
  re: number;
  im: number;
}

export const CERO: Fasor = { re: 0, im: 0 };

/**
 * Valor eficaz. Sin parte imaginaria (red monofásica) conserva el signo, que dice el sentido respecto
 * de la fase: es el número de siempre. Con fases desfasadas el signo no significa nada: da el módulo.
 */
export function eficaz(f: Fasor): number {
  return f.im === 0 ? f.re : Math.hypot(f.re, f.im);
}

export function sumar(...fs: Fasor[]): Fasor {
  return fs.reduce((s, f) => ({ re: s.re + f.re, im: s.im + f.im }), CERO);
}

/** Potencia activa, en W: la parte real de V·I*. */
export function potenciaActiva(v: Fasor, i: Fasor): number {
  return v.re * i.re + v.im * i.im;
}

/** Tensión eficaz `v` con un ángulo en grados. */
export function polar(v: number, grados: number): Fasor {
  if (grados === 0) return { re: v, im: 0 };
  const a = (grados * Math.PI) / 180;
  return { re: v * Math.cos(a), im: v * Math.sin(a) };
}
