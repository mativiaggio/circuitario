// Frente de la caja con bastidor: placa blanca con sus módulos. Las teclas se accionan con un clic.
// La caja se coloca con tapas ciegas; un clic en cada lugar elige qué módulo poner.
import { useRef, useState, type MouseEvent } from "react";
import { T } from "../../../textos";
import type { VistaProps } from "../../tipos";
import { lugaresDe, moduloEn, parametrosModulo, type ModuloCaja } from "../motor/cajas";
import type { ResultadoComponente } from "../motor/tipos";
import { Selector, type OpcionSelector } from "./Selector";

type Props = VistaProps<ResultadoComponente>;
const E = T.electricidad;

/** Seis puntitos en relieve, como en las teclas reales (ayudan a encontrarlas a oscuras). */
function Puntitos() {
  return (
    <span className="v-puntitos" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} />
      ))}
    </span>
  );
}

function Tecla({ p, n, combinacion }: { p: Props; n: number; combinacion: boolean }) {
  const params = parametrosModulo(p.componente, n);
  const encendida = combinacion ? Number(params.posicion) === 2 : params.cerrada === true;
  const poner = (encender: boolean) => {
    if (encender === encendida) return;
    p.cambiarParametros(combinacion ? { [`m${n}_posicion`]: encender ? 2 : 1 } : { [`m${n}_cerrada`]: encender });
  };
  // Como una tecla real: hundir el lado de los puntitos (izquierda) enciende; el otro lado apaga.
  // Con el teclado (detail 0) alterna.
  const alClic = (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail === 0) return poner(!encendida);
    const r = e.currentTarget.getBoundingClientRect();
    poner(e.clientX - r.left < r.width / 2);
  };
  const estado = combinacion ? `C–${encendida ? 2 : 1}` : encendida ? E.cerrada : E.abierta;
  return (
    <button
      type="button"
      className={`nodrag v-cj-tecla ${encendida ? "encendida" : "apagada"}`}
      onClick={alClic}
      aria-label={`${E.lugar} ${n}, ${E.modulosCaja[combinacion ? "combinacion" : "punto"]}: ${estado}`}
      aria-pressed={encendida}
      title={E.accionLlave}
    >
      <Puntitos />
      {combinacion && <span className="v-cj-vias" aria-hidden>⇅</span>}
    </button>
  );
}

function Toma({ p, n }: { p: Props; n: number }) {
  const params = parametrosModulo(p.componente, n);
  const enchufado = params.enchufado !== false;
  const sub = p.resultado?.modulos?.[`m${n}`];
  return (
    <div className="v-cj-toma">
      <button
        type="button"
        className={`nodrag v-cj-toma-cara ${enchufado ? "enchufado" : ""}`}
        onClick={() => p.cambiarParametros({ [`m${n}_enchufado`]: !enchufado })}
        aria-label={`${E.lugar} ${n}, ${E.accionEnchufe}: ${enchufado ? E.enchufado : E.desenchufado}`}
        aria-pressed={enchufado}
        title={`${E.accionEnchufe} · ${Number(params.potencia ?? 0)} W`}
      >
        <span className="v-cj-agujero f1" />
        <span className="v-cj-agujero f2" />
        <span className="v-cj-agujero pe" />
        {enchufado && <span className="v-cj-ficha" />}
      </button>
      <button
        type="button"
        className={`nodrag v-cj-tocar ${sub?.tocando ? "activo" : ""}`}
        onClick={() => p.accion(`${sub?.tocando ? "soltar" : "tocar"}@m${n}`)}
        aria-pressed={!!sub?.tocando}
        aria-label={`${E.lugar} ${n}: ${sub?.tocando ? E.soltarCarcasa : E.tocarCarcasa}`}
        title={sub?.tocando ? E.soltarCarcasa : E.tocarCarcasa}
      >
        ✋
      </button>
    </div>
  );
}

const OPCIONES: ModuloCaja[] = ["punto", "combinacion", "toma"];

function opcionesPara(actual: ModuloCaja): OpcionSelector<ModuloCaja>[] {
  const lista = actual === "vacio" ? OPCIONES : [...OPCIONES.filter((m) => m !== actual), "vacio" as const];
  return lista.map((m) => ({ valor: m, etiqueta: m === "vacio" ? E.caja.sacar : E.modulosCaja[m], mini: `v-cj-mini-${m}` }));
}

export function VistaCaja(p: Props) {
  const total = lugaresDe(p.componente);
  const [abierto, setAbierto] = useState<number | null>(null);
  const cerrar = useRef(() => setAbierto(null)).current;
  return (
    <div className={`v-cj ${total > 3 ? "cuadrada" : ""}`}>
      {Array.from({ length: total }, (_, i) => {
        const n = i + 1;
        const m = moduloEn(p.componente, n);
        return (
          <div key={n} className={`v-cj-lugar v-cj-${m}`}>
            {m === "vacio" && (
              <button
                type="button"
                className="nodrag v-cj-elegir"
                onClick={() => setAbierto(abierto === n ? null : n)}
                aria-haspopup="menu"
                aria-expanded={abierto === n}
                aria-label={`${E.lugar} ${n}, ${E.modulosCaja.vacio}: ${E.caja.elegirModulo}`}
                title={E.caja.elegirModulo}
              >
                +
              </button>
            )}
            {m === "punto" && <Tecla p={p} n={n} combinacion={false} />}
            {m === "combinacion" && <Tecla p={p} n={n} combinacion />}
            {m === "toma" && <Toma p={p} n={n} />}
            {m !== "vacio" && (
              <button
                type="button"
                className="nodrag v-cj-cambiar"
                onClick={() => setAbierto(abierto === n ? null : n)}
                aria-haspopup="menu"
                aria-expanded={abierto === n}
                aria-label={`${E.lugar} ${n}: ${E.caja.cambiarModulo}`}
                title={E.caja.cambiarModulo}
              >
                ⋯
              </button>
            )}
            {abierto === n && (
              <Selector
                opciones={opcionesPara(m)}
                cerrar={cerrar}
                elegir={(nuevo) => {
                  p.cambiarParametros({ [`m${n}`]: nuevo });
                  setAbierto(null);
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
