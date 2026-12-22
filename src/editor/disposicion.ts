// Forma de la pantalla y qué paneles están a la vista. Los cortes viven solo acá: el CSS lee `data-forma`.
import { useCallback, useState, useSyncExternalStore } from "react";

export type Forma = "escritorio" | "tablet" | "celular";
export type PanelId = "componentes" | "propiedades" | "cable" | "herramientas";

const ANCHO_ESCRITORIO = 1100;
const ANCHO_TABLET = 700;
/** Un celular acostado tiene ancho de tablet, pero no alto. */
const ALTO_ACOSTADO = 480;

export function formaDe(ancho: number, alto: number): Forma {
  if (ancho >= ANCHO_ESCRITORIO) return "escritorio";
  return ancho < ANCHO_TABLET || alto <= ALTO_ACOSTADO ? "celular" : "tablet";
}

export const panelesIniciales = (forma: Forma): PanelId[] => (forma === "escritorio" ? ["componentes", "propiedades"] : []);

/** En escritorio cada panel va por su cuenta; en el resto se abre uno por vez, para no tapar el plano. */
export function alternar(abiertos: PanelId[], panel: PanelId, forma: Forma): PanelId[] {
  if (abiertos.includes(panel)) return abiertos.filter((p) => p !== panel);
  return forma === "escritorio" ? [...abiertos, panel] : [panel];
}

/** En celular la hoja taparía el plano cada vez que se acciona una llave: se abre desde la barra. */
export const abreAlSeleccionar = (forma: Forma): boolean => forma === "tablet";

const suscribir = (avisar: () => void) => {
  window.addEventListener("resize", avisar);
  return () => window.removeEventListener("resize", avisar);
};

export function useDisposicion() {
  const forma = useSyncExternalStore(suscribir, () => formaDe(window.innerWidth, window.innerHeight));
  const [estado, setEstado] = useState({ forma, abiertos: panelesIniciales(forma) });
  // Al cambiar de forma (girar el equipo, achicar la ventana) valen los paneles por defecto de la nueva.
  const abiertos = estado.forma === forma ? estado.abiertos : panelesIniciales(forma);
  const cambiar = useCallback(
    (f: (previos: PanelId[]) => PanelId[]) =>
      setEstado((e) => ({ forma, abiertos: f(e.forma === forma ? e.abiertos : panelesIniciales(forma)) })),
    [forma],
  );
  const alternarPanel = useCallback((p: PanelId) => cambiar((a) => alternar(a, p, forma)), [cambiar, forma]);
  const abrirPanel = useCallback((p: PanelId) => cambiar((a) => (a.includes(p) ? a : alternar(a, p, forma))), [cambiar, forma]);
  /** Cierra lo que esté encima del plano. En escritorio los paneles no tapan nada: quedan. */
  const despejar = useCallback(() => {
    if (forma !== "escritorio") cambiar((a) => (a.length ? [] : a));
  }, [cambiar, forma]);
  return { forma, abiertos, alternarPanel, abrirPanel, despejar };
}
