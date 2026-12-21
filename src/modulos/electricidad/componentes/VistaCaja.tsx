// Frente de la caja con bastidor: placa blanca con sus módulos. Las teclas se accionan con un clic.
// La caja se coloca con tapas ciegas; un clic en cada lugar elige qué módulo poner.
import { useEffect, useRef, useState } from "react";
import { T } from "../../../textos";
import type { VistaProps } from "../../tipos";
import { lugaresDe, moduloEn, parametrosModulo, type ModuloCaja } from "../motor/cajas";
import type { ResultadoComponente } from "../motor/tipos";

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
  const alClic = () =>
    p.cambiarParametros(combinacion ? { [`m${n}_posicion`]: encendida ? 1 : 2 } : { [`m${n}_cerrada`]: !encendida });
  const estado = combinacion ? `C–${encendida ? 2 : 1}` : encendida ? E.cerrada : E.abierta;
  return (
    <button
      type="button"
      className={`nodrag v-cj-tecla ${encendida ? "abajo" : "arriba"}`}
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

/** Menú para elegir el módulo de un lugar. Se cierra con Esc o con un clic afuera. */
function Selector({ actual, elegir, cerrar }: { actual: ModuloCaja; elegir(m: ModuloCaja): void; cerrar(): void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const afuera = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      // El botón que lo abrió ya lo cierra con su propio clic.
      if (!ref.current?.contains(t) && !t.closest?.('[aria-expanded="true"]')) cerrar();
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    document.addEventListener("pointerdown", afuera, true);
    document.addEventListener("keydown", tecla);
    ref.current?.querySelector("button")?.focus();
    return () => {
      document.removeEventListener("pointerdown", afuera, true);
      document.removeEventListener("keydown", tecla);
    };
  }, [cerrar]);
  const opciones = actual === "vacio" ? OPCIONES : [...OPCIONES.filter((m) => m !== actual), "vacio" as const];
  return (
    <div ref={ref} className="nodrag nowheel v-cj-menu" role="menu">
      {opciones.map((m) => (
        <button key={m} type="button" role="menuitem" onClick={() => elegir(m)}>
          <span className={`v-cj-mini v-cj-mini-${m}`} aria-hidden />
          {m === "vacio" ? E.caja.sacar : E.modulosCaja[m]}
        </button>
      ))}
    </div>
  );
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
                actual={m}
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
