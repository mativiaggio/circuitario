import type { DefinicionComponente } from "../modulos/tipos";
import { T } from "../textos";

export const TIPO_ARRASTRE = "application/x-circuitario-tipo";

export function Paleta({
  componentes,
  agregar,
}: {
  componentes: DefinicionComponente[];
  /** Alternativa con teclado o clic: agrega en el centro de la vista. */
  agregar(tipo: string): void;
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
              title="Arrastrá al área de trabajo o hacé clic para agregar"
            >
              <span className={`paleta-icono icono-${d.tipo}`} aria-hidden />
              {d.nombre}
            </button>
          </li>
        ))}
      </ul>
      <p className="ayuda">{T.paleta.ayuda}</p>
    </aside>
  );
}
