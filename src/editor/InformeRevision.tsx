// Informe de la revisión de la escena. Genérico: muestra lo que devuelve el módulo, sin saber de reglas.
import { useEffect, useRef } from "react";
import type { InformeRevision as Informe, LugarRevision } from "../modulos/tipos";
import { T } from "../textos";

const R = T.revision;
/** Renglones que se muestran de entrada en un hallazgo con muchos casos. */
const MAX_DETALLES = 5;

interface Props {
  informe: Informe;
  /** La escena cambió después de la revisión. */
  viejo: boolean;
  alRevisar(): void;
  alCerrar(): void;
  /** Pasa al panel de lo seleccionado sin perder el informe. */
  alVerPanel(): void;
  alVer(lugares: LugarRevision[]): void;
}

export function InformeRevision({ informe, viejo, alRevisar, alCerrar, alVerPanel, alVer }: Props) {
  const titulo = useRef<HTMLHeadingElement>(null);
  // Al abrir o revisar de nuevo, el foco va al informe: con teclado o lector se sigue desde ahí.
  useEffect(() => titulo.current?.focus(), [informe]);
  const cuantos = (nivel: string) => informe.hallazgos.filter((h) => h.nivel === nivel).length;
  return (
    <aside className="panel informe" aria-label={R.titulo}>
      <div className="lateral-cabecera informe-cabecera">
        <h2 ref={titulo} tabIndex={-1}>{R.titulo}</h2>
        <button type="button" className="boton" onClick={alVerPanel}>
          {R.verPanel}
        </button>
        <button type="button" className="boton" onClick={alCerrar}>
          {R.cerrar}
        </button>
      </div>
      <div className="lateral-cuerpo">
      {viejo && (
        <div className="informe-viejo" role="status">
          <p>{R.vieja}</p>
          <button type="button" className="boton" onClick={alRevisar}>
            {R.deNuevo}
          </button>
        </div>
      )}
      {informe.impedimento ? (
        <p>{informe.impedimento}</p>
      ) : (
        <>
          <p className="informe-resumen" role="status">
            {R.resumen(cuantos("grave"), cuantos("corregir"), cuantos("recomendacion"), informe.correctos.length)}
          </p>
          {informe.hallazgos.length === 0 && <p>{R.sinDefectos}</p>}
          <ul className="hallazgos">
            {informe.hallazgos.map((h) => (
              <li key={h.id} className={`hallazgo ${h.nivel}`}>
                <span className="hallazgo-nivel">{R.niveles[h.nivel]}</span>
                <h3>{h.titulo}</h3>
                <ul className="hallazgo-detalles">
                  {h.detalles.slice(0, MAX_DETALLES).map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                  {h.detalles.length > MAX_DETALLES && <li>{R.mas(h.detalles.length - MAX_DETALLES)}</li>}
                </ul>
                <p>
                  <strong>{R.comoSeArregla}:</strong> {h.arreglo}
                </p>
                {h.referencia && <p className="suave">{h.referencia}</p>}
                {h.lugares.length > 0 && (
                  <button type="button" className="boton" onClick={() => alVer(h.lugares)} aria-label={`${R.ver}: ${h.titulo}`}>
                    {R.ver}
                  </button>
                )}
              </li>
            ))}
          </ul>
          <details>
            <summary>{R.correctos(informe.correctos.length)}</summary>
            <ul>
              {informe.correctos.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </details>
          <details>
            <summary>{R.sinRevisar(informe.sinRevisar.length)}</summary>
            <ul>
              {informe.sinRevisar.map((s) => (
                <li key={s.que}>
                  <strong>{s.que}.</strong> {s.motivo}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
      <p className="ayuda">{informe.aclaracion}</p>
      </div>
    </aside>
  );
}
