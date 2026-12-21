import { useState, type ComponentType, type DragEvent } from "react";
import { BORNE_ENTRADA } from "../../../escena/tipos";
import { T } from "../../../textos";
import type { InteriorProps, PuntaCable } from "../../tipos";
import type { TipoElectrico } from "../catalogo";
import type { ResultadoComponente } from "../motor/tipos";
import { claveDePunta, eleccionValida } from "./eleccion";
import "./interior.css";

type Props = InteriorProps<ResultadoComponente>;
const I = T.electricidad.interior;
const TIPO_PUNTA = "application/x-circuitario-punta";

/** Tornillos de la parte de atrás de la toma, con la marca que trae el aparato. */
const TORNILLOS = [
  { borne: "L", marca: "L", clase: "t-izquierda" },
  { borne: "N", marca: "N", clase: "t-derecha" },
  { borne: "PE", marca: "⏚", clase: "t-abajo" },
] as const;

const clave = claveDePunta;

function Cable({ color }: { color: string }) {
  return <span className={`i-cable color-${color}`} aria-hidden />;
}

/** Punta suelta que se arrastra a un tornillo (o se elige con clic). Fuera del render padre para
 *  que no se vuelva a montar en cada paso de simulación y corte el arrastre. */
function Punta({ punta, elegida, elegir }: { punta: PuntaCable; elegida: boolean; elegir(): void }) {
  return (
    <button
      type="button"
      className={`i-punta ${elegida ? "elegida" : ""}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(TIPO_PUNTA, clave(punta));
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={elegir}
      aria-pressed={elegida}
      aria-label={`${T.colores[punta.color]}: ${punta.origen}`}
      title={I.arrastrar}
    >
      <Cable color={punta.color} />
      <span className="i-origen">{punta.origen}</span>
    </button>
  );
}

function InteriorToma(p: Props) {
  const [eleccion, setElegida] = useState<string | null>(null);
  // Si el cable elegido se deshizo, se borró o ya se conectó, no queda nada elegido.
  const elegida = eleccionValida(eleccion, p.puntas);
  const porClave = new Map(p.puntas.map((x) => [clave(x), x]));
  const sueltas = p.puntas.filter((x) => x.borne === BORNE_ENTRADA);

  const llevar = (punta: PuntaCable | undefined, borne: string) => {
    setElegida(null);
    if (punta) p.conectar(punta.cableId, punta.extremo, borne);
  };

  const alSoltar = (e: DragEvent, borne: string) => {
    e.preventDefault();
    llevar(porClave.get(e.dataTransfer.getData(TIPO_PUNTA)), borne);
  };

  /** Clic en el tornillo: si hay una punta elegida la lleva ahí; si no, ajusta o afloja. */
  const clicTornillo = (borne: string) => {
    if (elegida) return llevar(porClave.get(elegida), borne);
    const enTornillo = p.puntas.filter((x) => x.borne === borne);
    if (enTornillo.length === 0) return;
    const hayFlojas = enTornillo.some((x) => x.flojo);
    for (const x of enTornillo) p.ajustar(x.cableId, x.extremo, !hayFlojas);
  };

  return (
    <div className="interior-toma">
      <section className="i-columna" onDragOver={(e) => e.preventDefault()} onDrop={(e) => alSoltar(e, BORNE_ENTRADA)}>
        <h3>{I.cablesQueLlegan}</h3>
        {sueltas.length === 0 && <p className="suave">{p.puntas.length === 0 ? I.sinCables : I.todosConectados}</p>}
        <ul className="i-lista">
          {sueltas.map((x) => (
            <li key={clave(x)}>
              <Punta
                punta={x}
                elegida={elegida === clave(x)}
                elegir={() => setElegida(elegida === clave(x) ? null : clave(x))}
              />
            </li>
          ))}
        </ul>
        <p className="ayuda">{I.ayuda}</p>
      </section>

      <section className="i-mecanismo" aria-label={I.parteTrasera}>
        {TORNILLOS.map((t) => {
          const enTornillo = p.puntas.filter((x) => x.borne === t.borne);
          const flojo = enTornillo.some((x) => x.flojo);
          const quemado = (p.resultado?.bornesQuemados ?? []).includes(t.borne);
          const estado = enTornillo.length === 0 ? I.vacio : quemado ? I.quemado : flojo ? I.flojo : I.ajustado;
          const ayuda = elegida ? I.clicLlevar : enTornillo.length === 0 ? "" : flojo ? I.clicAjustar : I.clicAflojar;
          return (
            <div
              key={t.borne}
              className={`i-tornillo ${t.clase} ${elegida ? "destino" : ""}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => alSoltar(e, t.borne)}
            >
              <button
                type="button"
                className={`i-cabeza ${enTornillo.length === 0 ? "vacio" : flojo ? "flojo" : "ajustado"} ${quemado ? "quemado" : ""}`}
                onClick={() => clicTornillo(t.borne)}
                aria-label={`${I.tornillo} ${t.marca}: ${estado}. ${ayuda}`}
              >
                <span className="i-ranura" aria-hidden />
              </button>
              <span className="i-marca">{t.marca}</span>
              <span className={`i-estado ${quemado ? "i-quemado" : ""}`}>{estado}</span>
              <ul className="i-conectados">
                {enTornillo.map((x) => (
                  <li key={clave(x)}>
                    <Cable color={x.color} />
                    <span className="i-origen" title={x.origen}>{x.origen}</span>
                    <button
                      type="button"
                      className="i-sacar"
                      onClick={() => llevar(x, BORNE_ENTRADA)}
                      aria-label={`${I.sacar}: ${T.colores[x.color]}, ${x.origen}`}
                    >
                      {I.sacar}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <section className="i-estado-toma">
        {(p.resultado?.avisos ?? []).length > 0 && (
          <ul className="avisos-panel" role="status">
            {p.resultado!.avisos!.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        )}
        <dl className="medidas">
          {(p.resultado?.medidas ?? []).map((m) => (
            <div key={m.etiqueta}>
              <dt>{m.etiqueta}</dt>
              <dd>{m.valor}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

export const INTERIORES: Partial<Record<TipoElectrico, ComponentType<Props>>> = {
  toma: InteriorToma,
};
