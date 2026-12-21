// Menú para elegir qué va en un lugar (módulo de la caja, aparato del tablero).
// Se cierra con Esc o con un clic afuera; enfoca la primera opción al abrirse.
import { useEffect, useRef } from "react";

export interface OpcionSelector<V extends string> {
  valor: V;
  etiqueta: string;
  /** Clase de la miniatura ("v-cj-mini-toma", "v-tb-mini-diferencial"). */
  mini: string;
  detalle?: string;
}

export function Selector<V extends string>({
  opciones,
  elegir,
  cerrar,
}: {
  opciones: OpcionSelector<V>[];
  elegir(v: V): void;
  cerrar(): void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const afuera = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      // El botón que lo abrió ya lo cierra con su propio clic.
      if (!ref.current?.contains(t) && !t.closest?.('[aria-expanded="true"]')) cerrar();
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    document.addEventListener("pointerdown", afuera, true);
    document.addEventListener("keydown", tecla);
    ref.current?.querySelector("button")?.focus();
    return () => {
      document.removeEventListener("pointerdown", afuera, true);
      document.removeEventListener("keydown", tecla);
    };
  }, [cerrar]);
  return (
    <div ref={ref} className="nodrag nowheel v-cj-menu" role="menu">
      {opciones.map((o) => (
        <button key={o.valor} type="button" role="menuitem" onClick={() => elegir(o.valor)}>
          <span className={`v-cj-mini ${o.mini}`} aria-hidden />
          <span className="v-cj-menu-texto">
            {o.etiqueta}
            {o.detalle && <span className="v-cj-menu-detalle">{o.detalle}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
