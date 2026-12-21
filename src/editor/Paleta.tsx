import type { ColorCable, SeccionCable } from "../escena/tipos";
import type { DefinicionComponente } from "../modulos/tipos";
import { T } from "../textos";
import { SelectorColor, SelectorSeccion } from "./SelectorCable";

export interface CableNuevo {
  color: ColorCable;
  seccionMm2: SeccionCable;
}

export const TIPO_ARRASTRE = "application/x-circuitario-tipo";

export function Paleta({
  componentes,
  agregar,
  cableNuevo,
  cambiarCableNuevo,
}: {
  componentes: DefinicionComponente[];
  /** Alternativa con teclado o clic: agrega en el centro de la vista. */
  agregar(tipo: string): void;
  cableNuevo: CableNuevo;
  cambiarCableNuevo(c: CableNuevo): void;
}) {
  return (
    <aside className="paleta" aria-label={T.paleta.titulo}>
      <h2>{T.paleta.titulo}</h2>
      <ul>
        {componentes.map((d) => (
          <li key={d.tipo}>
            <button
              type="button"
              className="paleta-item"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(TIPO_ARRASTRE, d.tipo);
                e.dataTransfer.effectAllowed = "move";
              }}
              onClick={() => agregar(d.tipo)}
              aria-label={d.nombre}
              title={`${d.descripcion.queEs}\n\nArrastrá al área de trabajo o hacé clic para agregar.`}
            >
              <span className={`paleta-icono icono-${d.tipo}`} aria-hidden />
              {d.nombre}
            </button>
          </li>
        ))}
      </ul>
      <p className="ayuda">{T.paleta.ayuda}</p>
      <section className="paleta-cable" aria-label={T.paleta.cableNuevo}>
        <h2>{T.paleta.cableNuevo}</h2>
        <SelectorColor nombre="color-cable-nuevo" valor={cableNuevo.color} alCambiar={(color) => cambiarCableNuevo({ ...cableNuevo, color })} />
        <SelectorSeccion valor={cableNuevo.seccionMm2} alCambiar={(seccionMm2) => cambiarCableNuevo({ ...cableNuevo, seccionMm2 })} />
        <p className="ayuda">{T.paleta.cableNuevoAyuda}</p>
      </section>
    </aside>
  );
}
