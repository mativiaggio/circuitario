import { useEffect, useRef, useState, type ComponentType, type DragEvent } from "react";
import { BORNE_ENTRADA } from "../../../escena/tipos";
import { T } from "../../../textos";
import type { InteriorProps, PuntaCable } from "../../tipos";
import type { TipoElectrico } from "../catalogo";
import type { ResultadoComponente } from "../motor/tipos";
import { bornesCaja, moduloEn } from "../motor/cajas";
import { DibujoDerivacion } from "./DibujoDerivacion";
import { modulosDerivacion } from "../motor/derivacion";
import { DibujoCaja } from "./DibujoCaja";
import { DibujoTablero, marcaBorne } from "./DibujoTablero";
import { modulosTablero } from "../motor/tablero";
import { DibujoModular } from "./DibujoModular";
import { DibujoToma, type PropsDibujo } from "./DibujoToma";
import { claveDePunta, eleccionValida, puentesDe } from "./eleccion";
import "./interior.css";

type Props = InteriorProps<ResultadoComponente>;
const I = T.electricidad.interior;
const TIPO_PUNTA = "application/x-circuitario-punta";

interface Tornillo {
  borne: string;
  /** Marca que trae el aparato junto al borne. */
  nombre: string;
  /** Dónde está el borne en el aparato, si ayuda a ubicarlo. */
  lugar?: string;
}

/** Bornes de la parte de atrás de la toma, en el orden en que están en el aparato. */
const BORNES_TOMA: Tornillo[] = [
  { borne: "L", nombre: "L" },
  { borne: "PE", nombre: I.tierra },
  { borne: "N", nombre: "N" },
];

/** Módulos de riel: numeración de los bornes impresa en el frente (arriba, después abajo). */
const BORNES_TM: Tornillo[] = [
  { borne: "L_in", nombre: "1", lugar: I.arriba },
  { borne: "N_in", nombre: "3", lugar: I.arriba },
  { borne: "L_out", nombre: "2", lugar: I.abajo },
  { borne: "N_out", nombre: "4", lugar: I.abajo },
];
const BORNES_ID: Tornillo[] = [
  { borne: "L_in", nombre: "1", lugar: I.arriba },
  { borne: "N_in", nombre: "N", lugar: I.arriba },
  { borne: "L_out", nombre: "2", lugar: I.abajo },
  { borne: "N_out", nombre: "N", lugar: I.abajo },
];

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

type FuenteTornillos = Tornillo[] | ((c: Props["componente"]) => Tornillo[]);

function crearInterior(tornillos: FuenteTornillos, Dibujo: ComponentType<PropsDibujo>, columnas: number) {
  return function Interior(p: Props) {
    const TORNILLOS = typeof tornillos === "function" ? tornillos(p.componente) : tornillos;
    return <InteriorConDibujo p={p} TORNILLOS={TORNILLOS} Dibujo={Dibujo} columnas={columnas} />;
  };
}

/** Caja: los bornes de cada módulo puesto, con el lugar y el módulo como referencia. */
function bornesDeCaja(c: Props["componente"]): Tornillo[] {
  return bornesCaja(c).map((b) => {
    const [lugar, borne] = b.id.split("_");
    return {
      borne: b.id,
      nombre: `${lugar.slice(1)}·${borne === "PE" ? I.tierra : borne}`,
      lugar: T.electricidad.modulosCaja[moduloEn(c, Number(lugar.slice(1)))],
    };
  });
}

/** Bornes del tablero: "3·1" es el borne 1 del aparato 3. */
function bornesDeTablero(c: Props["componente"]): Tornillo[] {
  return modulosTablero(c).flatMap((m) => {
    const nombre = m.prefijo.slice(m.prefijo.indexOf("·") + 2);
    return m.bornes.map((b) => ({
      borne: `${m.lugar}_${b.id}`,
      nombre: `${m.rotulo}·${marcaBorne(m.tipo, b.id)}`,
      lugar: b.lado === "abajo" && m.tipo !== "bornera" ? `${nombre}, ${I.abajo}` : b.lado === "arriba" && m.tipo !== "bornera" ? `${nombre}, ${I.arriba}` : nombre,
    }));
  });
}

/** Conexiones de la caja de derivación: un empalme es un solo punto; una bornera, cuatro. */
function bornesDeDerivacion(c: Props["componente"]): Tornillo[] {
  return modulosDerivacion(c).flatMap((m) =>
    m.bornes.map((b) => ({ borne: `${m.lugar}_${b.id}`, nombre: b.etiqueta ? `${m.rotulo}${b.etiqueta}` : m.prefijo })),
  );
}

function InteriorConDibujo({
  p,
  TORNILLOS,
  Dibujo,
  columnas,
}: {
  p: Props;
  TORNILLOS: Tornillo[];
  Dibujo: ComponentType<PropsDibujo>;
  columnas: number;
}) {
  const [eleccion, setElegida] = useState<string | null>(null);
  // Si el cable elegido se deshizo, se borró o ya se conectó, no queda nada elegido.
  const elegida = eleccionValida(eleccion, p.puntas);
  const porClave = new Map(p.puntas.map((x) => [clave(x), x]));
  const sueltas = p.puntas.filter((x) => x.borne === BORNE_ENTRADA);
  const puentes = puentesDe(p.puntas);
  const [puenteElegido, setPuenteElegido] = useState<string | null>(null);
  // Si el puente elegido se quitó o se deshizo, no queda nada elegido.
  const puenteSel = puentes.some((x) => x.cableId === puenteElegido) ? puenteElegido : null;
  const quitarPuente = p.quitarPuente;
  const listaPuentes = useRef<HTMLUListElement>(null);
  // Al quitar un puente, el foco queda en la lista (o en la ventana), no se pierde en la página.
  const quitarElegido = (cableId: string) => {
    quitarPuente?.(cableId);
    setPuenteElegido(null);
    requestAnimationFrame(() => {
      const siguiente = listaPuentes.current?.querySelector("button");
      (siguiente ?? (document.querySelector(".ventana") as HTMLElement | null))?.focus();
    });
  };
  const quitar = () => puenteSel && quitarElegido(puenteSel);
  // Supr saca el puente elegido (la ventana es "nokey": no llega al lienzo de atrás).
  useEffect(() => {
    if (!puenteSel || !quitarPuente) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== "Delete") return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
      e.preventDefault();
      quitarElegido(puenteSel);
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [puenteSel, quitarPuente]);
  const nombreBorne = (borne: string) =>
    borne === BORNE_ENTRADA ? I.puenteSuelto : (TORNILLOS.find((t) => t.borne === borne)?.nombre ?? borne);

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
    if (medicion?.objetivo === "borne") return medicion.tocarBorne(borne);
    if (elegida) return llevar(porClave.get(elegida), borne);
    const enTornillo = p.puntas.filter((x) => x.borne === borne);
    if (enTornillo.length === 0) return;
    const hayFlojas = enTornillo.some((x) => x.flojo);
    for (const x of enTornillo) p.ajustar(x.cableId, x.extremo, !hayFlojas);
  };

  const medicion = p.medicion;
  const datos = (borne: string) => {
    const enTornillo = p.puntas.filter((x) => x.borne === borne);
    const flojo = enTornillo.some((x) => x.flojo);
    const quemado = (p.resultado?.bornesQuemados ?? []).includes(borne);
    const estado = enTornillo.length === 0 ? I.vacio : quemado ? I.quemado : flojo ? I.flojo : I.ajustado;
    const ayuda = medicion?.objetivo === "borne" ? I.clicMedir : elegida ? I.clicLlevar : enTornillo.length === 0 ? "" : flojo ? I.clicAjustar : I.clicAflojar;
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
        {p.puente && (
          <section className="i-puentes" aria-label={I.cablePuente}>
            <h3>{I.cablePuente}</h3>
            {p.selectorCablePuente}
            <button type="button" className="i-puente" onClick={p.puente} title={I.puenteAyuda}>
              ＋ {I.puente}
            </button>
            {puentes.length > 0 && (
              <>
                <h3>{I.puentesHechos}</h3>
                <ul ref={listaPuentes} className="i-lista i-lista-puentes" aria-label={I.puentesHechos}>
                  {puentes.map((x) => {
                    const [a, b] = x.bornes.map(nombreBorne);
                    const elegido = puenteSel === x.cableId;
                    return (
                      <li key={x.cableId}>
                        <button
                          type="button"
                          className={`i-punta i-puente-hecho ${elegido ? "elegida" : ""}`}
                          onClick={() => setPuenteElegido(elegido ? null : x.cableId)}
                          aria-pressed={elegido}
                          aria-label={`${T.colores[x.color]}: ${I.puenteDe(a, b)}`}
                        >
                          <Cable color={x.color} />
                          <span className="i-origen">
                            {a} ↔ {b}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {p.quitarPuente && (
                  <button
                    type="button"
                    className="i-quitar-puente"
                    onClick={quitar}
                    disabled={!puenteSel}
                    title={I.quitarPuenteAyuda}
                  >
                    {I.quitarPuente}
                  </button>
                )}
                {!puenteSel && <p className="ayuda">{I.elegirPuente}</p>}
              </>
            )}
          </section>
        )}
      </section>

      <section className="i-mecanismo" aria-label={I.parteTrasera}>
        <Dibujo
          componente={p.componente}
          resultado={p.resultado}
          destino={!!elegida}
          alClic={clicTornillo}
          alSoltar={(borne, e) => alSoltar(e, borne)}
          bornes={TORNILLOS.map((t) => {
            const { enTornillo, estado, ayuda, quemado } = datos(t.borne);
            return {
              borne: t.borne,
              etiqueta: `${I.tornillo} ${t.nombre}${t.lugar ? ` (${t.lugar})` : ""}: ${estado}. ${ayuda}`,
              quemado,
              cables: enTornillo.map((x) => ({
                clave: clave(x),
                color: x.color,
                flojo: x.flojo,
                resaltado: x.cableId === puenteSel,
              })),
            };
          })}
        />
        <ul className="i-fichas" style={{ gridTemplateColumns: `repeat(${columnas}, 1fr)` }}>
          {TORNILLOS.map((t) => {
            const { enTornillo, estado, quemado } = datos(t.borne);
            const marca = medicion?.marcaBorne(t.borne);
            return (
              <li key={t.borne} className={`i-ficha ${marca ? `i-punta-${marca}` : ""}`}>
                <span className="i-marca">
                  {t.nombre}
                  {t.lugar && <span className="i-lugar"> · {t.lugar}</span>}
                </span>
                {marca && <span className="i-medicion">● {I.puntaApoyada(marca)}</span>}
                <span className={`i-estado ${quemado ? "i-quemado" : ""}`}>{estado}</span>
                <ul className="i-conectados">
                  {enTornillo.map((x) => (
                    <li key={clave(x)}>
                      <Cable color={x.color} />
                      <span className="i-origen" title={x.origen}>
                        {x.origen}
                      </span>
                      {/* Con la pinza en la mano el botón la engancha; si no, saca el cable. */}
                      {medicion?.objetivo === "cable" ? (
                        <button
                          type="button"
                          className={`i-sacar ${medicion.cableEnganchado(x.cableId) ? "i-enganchado" : ""}`}
                          aria-pressed={medicion.cableEnganchado(x.cableId)}
                          aria-label={`${I.enganchar}: ${T.colores[x.color]}, ${x.origen}`}
                          onClick={() => medicion.tocarCable(x.cableId)}
                        >
                          {medicion.cableEnganchado(x.cableId) ? I.midiendo : I.medir}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="i-sacar"
                          onClick={() => llevar(x, BORNE_ENTRADA)}
                          aria-label={`${I.sacar}: ${T.colores[x.color]}, ${x.origen}`}
                        >
                          {I.sacar}
                        </button>
                      )}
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
  toma: crearInterior(BORNES_TOMA, DibujoToma, 3),
  termomagnetico: crearInterior(BORNES_TM, DibujoModular, 2),
  diferencial: crearInterior(BORNES_ID, DibujoModular, 2),
  caja: crearInterior(bornesDeCaja, DibujoCaja, 3),
  tablero: crearInterior(bornesDeTablero, DibujoTablero, 4),
  cajaDerivacion: crearInterior(bornesDeDerivacion, DibujoDerivacion, 3),
};
