import { useEffect, useRef } from "react";
import { T } from "../textos";
import { puntasDe } from "./conexionDetallada";
import { useEditor } from "./contexto";
import { SelectorColor, SelectorSeccion } from "./SelectorCable";

/**
 * Ventana con el interior de un componente. Todo sale de la escena y del resultado en vivo,
 * sin copia local: deshacer, borrar un cable o borrar el componente se reflejan solos.
 */
export function VentanaInterior({ componenteId, alCerrar }: { componenteId: string; alCerrar(): void }) {
  const ctx = useEditor();
  const ref = useRef<HTMLDivElement>(null);
  const componente = ctx.escena.componentes.find((c) => c.id === componenteId);
  const def = componente ? ctx.definiciones[componente.tipo] : undefined;
  const Interior = def?.Interior;

  // Si el componente se borró (o dejó de tener interior), la ventana se cierra.
  useEffect(() => {
    if (!Interior) alCerrar();
  }, [Interior, alCerrar]);

  useEffect(() => {
    ref.current?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        alCerrar();
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [alCerrar]);

  if (!componente || !def || !Interior) return null;

  return (
    // "nokey": React Flow no aplica sus atajos (Supr borraría lo seleccionado detrás de la ventana).
    <div className="ventana-fondo nokey" onMouseDown={(e) => e.target === e.currentTarget && alCerrar()}>
      <div
        ref={ref}
        className="ventana"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ventana-titulo"
        tabIndex={-1}
      >
        <header className="ventana-cabecera">
          <h2 id="ventana-titulo">{T.interior.titulo(def.nombre)}</h2>
          <button type="button" className="boton" onClick={alCerrar}>
            {T.interior.cerrar}
          </button>
        </header>
        <Interior
          componente={componente}
          puntas={puntasDe(ctx.escena, componenteId, ctx.definiciones)}
          resultado={ctx.resultado.componentes[componenteId]}
          conectar={ctx.conectarPunta}
          ajustar={ctx.ajustarPunta}
          puente={() => ctx.agregarPuente(componenteId)}
          quitarPuente={ctx.borrarCable}
          selectorCablePuente={
            <div className="selector-puente">
              <SelectorColor
                nombre="color-puente"
                valor={ctx.cableNuevo.color}
                alCambiar={(color) => ctx.cambiarCableNuevo({ ...ctx.cableNuevo, color })}
              />
              <SelectorSeccion
                valor={ctx.cableNuevo.seccionMm2}
                alCambiar={(seccionMm2) => ctx.cambiarCableNuevo({ ...ctx.cableNuevo, seccionMm2 })}
              />
            </div>
          }
          accion={(a) => ctx.accion(componenteId, a)}
        />
      </div>
    </div>
  );
}
