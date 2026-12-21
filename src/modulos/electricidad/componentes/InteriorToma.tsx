import { useState, type ComponentType, type DragEvent } from "react";
import { BORNE_ENTRADA } from "../../../escena/tipos";
import { T } from "../../../textos";
import type { InteriorProps, PuntaCable } from "../../tipos";
import type { TipoElectrico } from "../catalogo";
import type { ResultadoComponente } from "../motor/tipos";
import { DibujoToma } from "./DibujoToma";
import { claveDePunta, eleccionValida } from "./eleccion";
import "./interior.css";

type Props = InteriorProps<ResultadoComponente>;
const I = T.electricidad.interior;
const TIPO_PUNTA = "application/x-circuitario-punta";

/** Bornes de la parte de atrás de la toma, en el orden en que están en el aparato. */
const TORNILLOS = [
  { borne: "L", nombre: "L" },
  { borne: "PE", nombre: I.tierra },
  { borne: "N", nombre: "N" },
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

  const datos = (borne: string) => {
    const enTornillo = p.puntas.filter((x) => x.borne === borne);
    const flojo = enTornillo.some((x) => x.flojo);
    const quemado = (p.resultado?.bornesQuemados ?? []).includes(borne);
    const estado = enTornillo.length === 0 ? I.vacio : quemado ? I.quemado : flojo ? I.flojo : I.ajustado;
    const ayuda = elegida ? I.clicLlevar : enTornillo.length === 0 ? "" : flojo ? I.clicAjustar : I.clicAflojar;
    return { enTornillo, estado, ayuda, quemado };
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
        <DibujoToma
          destino={!!elegida}
          alClic={clicTornillo}
          alSoltar={(borne, e) => alSoltar(e, borne)}
          bornes={TORNILLOS.map((t) => {
            const { enTornillo, estado, ayuda, quemado } = datos(t.borne);
            return {
              borne: t.borne,
              etiqueta: `${I.tornillo} ${t.nombre}: ${estado}. ${ayuda}`,
              quemado,
              cables: enTornillo.map((x) => ({ clave: clave(x), color: x.color, flojo: x.flojo })),
            };
          })}
        />
        <ul className="i-fichas">
          {TORNILLOS.map((t) => {
            const { enTornillo, estado, quemado } = datos(t.borne);
            return (
              <li key={t.borne} className="i-ficha">
                <span className="i-marca">{t.nombre}</span>
                <span className={`i-estado ${quemado ? "i-quemado" : ""}`}>{estado}</span>
                <ul className="i-conectados">
                  {enTornillo.map((x) => (
                    <li key={clave(x)}>
                      <Cable color={x.color} />
                      <span className="i-origen" title={x.origen}>
                        {x.origen}
                      </span>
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
              </li>
            );
          })}
        </ul>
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
