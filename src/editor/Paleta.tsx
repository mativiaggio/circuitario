import { useState } from "react";
import type { ColorCable, SeccionCable, ValorParametro } from "../escena/tipos";
import type { DefinicionComponente } from "../modulos/tipos";
import { T } from "../textos";
import { coincide } from "./buscar";
import { IconoBuscar, IconoCerrar, IconoGrupo } from "./iconos";
import { SelectorColor, SelectorSeccion } from "./SelectorCable";

export interface CableNuevo {
  color: ColorCable;
  seccionMm2: SeccionCable;
}

export const TIPO_ARRASTRE = "application/x-circuitario-tipo";

interface Item {
  clave: string;
  nombre: string;
  d: DefinicionComponente;
  parametros: Record<string, ValorParametro>;
}

/** Ítems de la paleta: cada tipo visible, o sus variantes si las tiene ("tipo#n"). */
function items(componentes: DefinicionComponente[]): Item[] {
  return componentes
    .filter((d) => !d.oculto)
    .flatMap((d) =>
      d.presets?.length
        ? d.presets.map((p, i) => ({ clave: `${d.tipo}#${i}`, nombre: p.nombre, d, parametros: { ...d.parametrosPorDefecto, ...p.parametros } }))
        : [{ clave: d.tipo, nombre: d.nombre, d, parametros: d.parametrosPorDefecto }],
    );
}

/** Los ítems por grupo, en el orden en que aparece cada grupo en el catálogo. */
function grupos(componentes: DefinicionComponente[], busqueda: string) {
  const mapa = new Map<string, Item[]>();
  for (const i of items(componentes)) {
    if (coincide(i.nombre, busqueda)) mapa.set(i.d.grupo ?? "", [...(mapa.get(i.d.grupo ?? "") ?? []), i]);
  }
  return [...mapa];
}

/** Color y sección con que se tienden los cables. En escritorio y tablet va al pie de la paleta; en celular, en su hoja. */
export function EditorCableNuevo({ cableNuevo, cambiar }: { cableNuevo: CableNuevo; cambiar(c: CableNuevo): void }) {
  return (
    <section className="cable-nuevo" aria-label={T.paleta.cableNuevo} title={T.paleta.cableNuevoAyuda}>
      <h2>
        {T.paleta.cableNuevo} <span>{T.colores[cableNuevo.color]}</span>
      </h2>
      <SelectorColor nombre="color-cable-nuevo" valor={cableNuevo.color} alCambiar={(color) => cambiar({ ...cableNuevo, color })} />
      <SelectorSeccion valor={cableNuevo.seccionMm2} alCambiar={(seccionMm2) => cambiar({ ...cableNuevo, seccionMm2 })} />
    </section>
  );
}

export function Paleta({
  componentes,
  agregar,
  alOcultar,
}: {
  componentes: DefinicionComponente[];
  /** Con un toque, un clic o el teclado: agrega en el centro de la vista. */
  agregar(tipo: string): void;
  /** Sin esto no hay botón para cerrar (en escritorio se oculta desde la barra). */
  alOcultar?(): void;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [cerrados, setCerrados] = useState<string[]>([]);
  const lista = grupos(componentes, busqueda);
  const buscando = busqueda.trim() !== "";
  return (
    <aside className="paleta" aria-label={T.paleta.titulo}>
      <div className="lateral-cabecera">
        <h2>{T.paleta.titulo}</h2>
        {alOcultar && (
          <button type="button" className="boton-icono" onClick={alOcultar} aria-label={T.barra.ocultar}>
            <IconoCerrar />
          </button>
        )}
        <label className="buscador">
          <IconoBuscar />
          <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder={T.paleta.buscar} aria-label={T.paleta.buscar} />
        </label>
      </div>
      <div className="lateral-cuerpo">
        {lista.length === 0 && (
          <p className="suave" role="status">
            {T.paleta.sinResultados(busqueda.trim())}
          </p>
        )}
        {lista.map(([grupo, delGrupo]) => {
          // Al buscar se ven todos los resultados, también los de un grupo plegado.
          const abierto = buscando || !cerrados.includes(grupo);
          return (
            <section key={grupo} className="paleta-grupo" aria-label={grupo || T.paleta.titulo}>
              {grupo && (
                <h3>
                  <button
                    type="button"
                    aria-expanded={abierto}
                    disabled={buscando}
                    onClick={() => setCerrados((c) => (c.includes(grupo) ? c.filter((g) => g !== grupo) : [...c, grupo]))}
                  >
                    <IconoGrupo />
                    {grupo}
                  </button>
                </h3>
              )}
              {abierto && (
                <ul>
                  {delGrupo.map(({ clave, nombre, d, parametros }) => (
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
                        title={`${d.descripcion.queEs}\n\n${T.paleta.comoAgregar}`}
                      >
                        <span className="ficha-icono">{d.Icono && <d.Icono parametros={parametros} />}</span>
                        {nombre}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
        {!buscando && <p className="ayuda">{T.paleta.ayuda}</p>}
      </div>
    </aside>
  );
}
