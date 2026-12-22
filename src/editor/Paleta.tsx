import type { ColorCable, SeccionCable } from "../escena/tipos";
import type { DefinicionComponente } from "../modulos/tipos";
import { T } from "../textos";
import { SelectorColor, SelectorSeccion } from "./SelectorCable";

export interface CableNuevo {
  color: ColorCable;
  seccionMm2: SeccionCable;
}

export const TIPO_ARRASTRE = "application/x-circuitario-tipo";

/** Ítems de la paleta: cada tipo visible, o sus variantes si las tiene ("tipo#n"). */
function items(componentes: DefinicionComponente[]) {
  return componentes
    .filter((d) => !d.oculto)
    .flatMap((d) =>
      d.presets?.length
        ? d.presets.map((p, i) => ({ clave: `${d.tipo}#${i}`, nombre: p.nombre, d }))
        : [{ clave: d.tipo, nombre: d.nombre, d }],
    );
}

/** Los ítems por grupo, en el orden en que aparece cada grupo en el catálogo. */
function grupos(componentes: DefinicionComponente[]) {
  const mapa = new Map<string, ReturnType<typeof items>>();
  for (const i of items(componentes)) mapa.set(i.d.grupo ?? "", [...(mapa.get(i.d.grupo ?? "") ?? []), i]);
  return [...mapa];
}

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
      {grupos(componentes).map(([grupo, lista]) => (
      <section key={grupo} className="paleta-grupo" aria-label={grupo || T.paleta.titulo}>
        {grupo && <h3>{grupo}</h3>}
        <ul>
        {lista.map(({ clave, nombre, d }) => (
          <li key={clave}>
            <button
              type="button"
              className="paleta-item"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(TIPO_ARRASTRE, clave);
                e.dataTransfer.effectAllowed = "move";
              }}
              onClick={() => agregar(clave)}
              aria-label={nombre}
              title={`${d.descripcion.queEs}\n\nArrastrá al área de trabajo o hacé clic para agregar.`}
            >
              <span className={`paleta-icono icono-${d.tipo}`} aria-hidden />
              {nombre}
            </button>
          </li>
        ))}
        </ul>
      </section>
      ))}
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
