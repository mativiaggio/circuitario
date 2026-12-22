// Frentes de los módulos de la caja con bastidor: teclas, pulsador, dimmer y tomas.
// Cada uno ocupa un lugar del bastidor (40 px de alto) y se acciona como el aparato real.
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { T } from "../../../textos";
import type { ValorParametro } from "../../../escena/tipos";
import type { VistaProps } from "../../tipos";
import { parametrosModulo, type ModuloCaja } from "../motor/cajas";
import type { ResultadoComponente } from "../motor/tipos";

type Props = VistaProps<ResultadoComponente>;
const E = T.electricidad;
const D = T.electricidad.modulos;

/** Seis puntitos en relieve, como en las teclas reales (ayudan a encontrarlas a oscuras). */
export function Puntitos() {
  return (
    <span className="v-puntitos" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} />
      ))}
    </span>
  );
}

/**
 * Tecla basculante. Como una real: hundir el lado de los puntitos (izquierda) la lleva a "encendida";
 * el otro lado, a "apagada". Con el teclado (detail 0) alterna.
 */
function Basculante({
  encendida,
  poner,
  etiqueta,
  marca,
  chica,
}: {
  encendida: boolean;
  poner(encender: boolean): void;
  etiqueta: string;
  marca?: string;
  chica?: boolean;
}) {
  const alClic = (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail === 0) return poner(!encendida);
    const r = e.currentTarget.getBoundingClientRect();
    const encender = e.clientX - r.left < r.width / 2;
    if (encender !== encendida) poner(encender);
  };
  return (
    <button
      type="button"
      className={`nodrag v-cj-tecla ${encendida ? "encendida" : "apagada"} ${chica ? "chica" : ""}`}
      onClick={alClic}
      aria-label={etiqueta}
      aria-pressed={encendida}
      title={E.accionLlave}
    >
      <Puntitos />
      {marca && (
        <span className="v-cj-vias" aria-hidden>
          {marca}
        </span>
      )}
    </button>
  );
}

const nombre = (n: number, m: ModuloCaja) => `${E.lugar} ${n}, ${E.modulosCaja[m]}`;

export function Tecla({ p, n, modulo }: { p: Props; n: number; modulo: "punto" | "combinacion" | "cruce" }) {
  const params = parametrosModulo(p.componente, n);
  if (modulo === "punto") {
    const encendida = params.cerrada === true;
    return (
      <Basculante
        encendida={encendida}
        poner={(v) => p.cambiarParametros({ [`m${n}_cerrada`]: v })}
        etiqueta={`${nombre(n, modulo)}: ${encendida ? E.cerrada : E.abierta}`}
      />
    );
  }
  const segunda = Number(params.posicion) === 2;
  const estado = modulo === "cruce" ? (segunda ? D.cruzada : D.directa) : `C–${segunda ? 2 : 1}`;
  return (
    <Basculante
      encendida={segunda}
      poner={(v) => p.cambiarParametros({ [`m${n}_posicion`]: v ? 2 : 1 })}
      etiqueta={`${nombre(n, modulo)}: ${estado}`}
      marca={modulo === "cruce" ? "⤨" : "⇅"}
    />
  );
}

/** Dos teclas chicas una arriba de la otra, cada una con su retorno (1 y 2). */
export function TeclaDoble({ p, n }: { p: Props; n: number }) {
  const params = parametrosModulo(p.componente, n);
  return (
    <div className="v-cj-cara-doble">
      {[1, 2].map((t) => {
        const encendida = params[`cerrada${t}`] === true;
        return (
          <Basculante
            key={t}
            chica
            encendida={encendida}
            poner={(v) => p.cambiarParametros({ [`m${n}_cerrada${t}`]: v })}
            etiqueta={`${nombre(n, "doble")}, ${D.tecla(t)}: ${encendida ? E.cerrada : E.abierta}`}
            marca={String(t)}
          />
        );
      })}
    </div>
  );
}

/** Pulsador de timbre: conduce solo mientras se lo mantiene apretado (mouse, dedo o barra espaciadora). */
export function Pulsador({ p, n }: { p: Props; n: number }) {
  const apretado = !!p.resultado?.modulos?.[`m${n}`]?.apretado;
  const sostenido = useRef(false);
  const pulsar = () => {
    if (sostenido.current) return;
    sostenido.current = true;
    p.accion(`pulsar@m${n}`);
  };
  const liberar = () => {
    if (!sostenido.current) return;
    sostenido.current = false;
    p.accion(`liberar@m${n}`);
  };
  const teclado = (e: KeyboardEvent, abajo: boolean) => {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    if (abajo) pulsar();
    else liberar();
  };
  return (
    <div className="v-cj-pulsador-placa">
      <button
        type="button"
        className={`nodrag nokey v-cj-boton-timbre ${apretado ? "apretado" : ""}`}
        onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pulsar();
        }}
        onPointerUp={liberar}
        onPointerCancel={liberar}
        onLostPointerCapture={liberar}
        onBlur={liberar}
        onKeyDown={(e) => teclado(e, true)}
        onKeyUp={(e) => teclado(e, false)}
        aria-pressed={apretado}
        aria-label={`${nombre(n, "pulsador")}: ${apretado ? D.apretado : D.suelto}`}
        title={D.pulsar}
      >
        <svg viewBox="0 0 16 16" aria-hidden>
          <path d="M8 2.2a1 1 0 0 1 1 1v.5a4 4 0 0 1 3 3.9V10l1.2 1.4H2.8L4 10V7.6a4 4 0 0 1 3-3.9v-.5a1 1 0 0 1 1-1Z" />
          <path d="M6.6 12.4a1.5 1.5 0 0 0 2.8 0" />
        </svg>
      </button>
    </div>
  );
}

const NIVEL_MIN_GIRO = -135;
const NIVEL_MAX_GIRO = 135;

/** Dimmer: perilla giratoria. Se arrastra a los costados (o con las flechas) y se suelta para fijar. */
export function Dimmer({ p, n }: { p: Props; n: number }) {
  const guardado = Number(parametrosModulo(p.componente, n).nivel ?? 100);
  const [arrastre, setArrastre] = useState<{ x: number; desde: number; nivel: number } | null>(null);
  const nivel = arrastre?.nivel ?? guardado;
  // El último valor pedido: dos pasos de la ruedita en el mismo cuadro suman los dos.
  const ultimo = useRef(guardado);
  useEffect(() => {
    ultimo.current = guardado;
  }, [guardado]);
  const fijar = (v: number) => {
    const limpio = Math.round(Math.min(100, Math.max(0, v)) / 5) * 5;
    if (limpio === ultimo.current) return;
    ultimo.current = limpio;
    // Mismo campo: girar varias veces se deshace de una vez.
    p.cambiarParametros({ [`m${n}_nivel`]: limpio }, `m${n}_nivel`);
  };
  const giro = NIVEL_MIN_GIRO + ((NIVEL_MAX_GIRO - NIVEL_MIN_GIRO) * nivel) / 100;
  return (
    <div className="v-cj-dimmer-placa">
      <span className="v-cj-dimmer-escala" style={{ ["--nivel" as string]: `${nivel * 2.7}deg` }} aria-hidden />
      <button
        type="button"
        role="slider"
        className={`nodrag nowheel nokey v-cj-perilla ${arrastre ? "girando" : ""}`}
        style={{ ["--giro" as string]: `${giro}deg` }}
        aria-label={`${nombre(n, "dimmer")}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(nivel)}
        aria-valuetext={`${Math.round(nivel)} %`}
        title={`${D.girar} · ${Math.round(nivel)} %`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setArrastre({ x: e.clientX, desde: guardado, nivel: guardado });
        }}
        onPointerMove={(e) => {
          if (!arrastre) return;
          const v = Math.min(100, Math.max(0, arrastre.desde + (e.clientX - arrastre.x) * 1.2));
          setArrastre({ ...arrastre, nivel: v });
        }}
        onPointerUp={() => {
          if (arrastre) fijar(arrastre.nivel);
          setArrastre(null);
        }}
        onPointerCancel={() => setArrastre(null)}
        onWheel={(e) => fijar(ultimo.current + (e.deltaY < 0 ? 5 : -5))}
        onKeyDown={(e) => {
          const paso = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, Home: -100, End: 100 }[e.key];
          if (paso === undefined) return;
          e.preventDefault();
          fijar(ultimo.current + paso);
        }}
      >
        <span className="v-cj-perilla-marca" aria-hidden />
      </button>
      <span className="v-cj-dimmer-valor" aria-hidden>
        {Math.round(nivel)}%
      </span>
    </div>
  );
}

function BotonTocar({ p, n }: { p: Props; n: number }) {
  const sub = p.resultado?.modulos?.[`m${n}`];
  return (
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
  );
}

/** Tomas con artefacto: la común (IRAM 10 A), la schuko (16 A) y la de 20 A. Clic: enchufar o desenchufar. */
export function Toma({ p, n, modulo }: { p: Props; n: number; modulo: "toma" | "schuko" | "toma20" }) {
  const params = parametrosModulo(p.componente, n);
  const enchufado = params.enchufado !== false;
  const cambios: Record<string, ValorParametro> = { [`m${n}_enchufado`]: !enchufado };
  return (
    <div className="v-cj-toma">
      <button
        type="button"
        className={`nodrag v-cj-toma-cara ${modulo} ${enchufado ? "enchufado" : ""}`}
        onClick={() => p.cambiarParametros(cambios)}
        aria-label={`${nombre(n, modulo)}, ${E.accionEnchufe}: ${enchufado ? E.enchufado : E.desenchufado}`}
        aria-pressed={enchufado}
        title={`${E.accionEnchufe} · ${Number(params.potencia ?? 0)} W · ${D.limite(Number(params.maxA ?? 10))}`}
      >
        {modulo === "schuko" ? (
          <>
            <span className="v-cj-schuko-copa" />
            <span className="v-cj-schuko-clip arriba" />
            <span className="v-cj-schuko-clip abajo" />
            <span className="v-cj-schuko-agujero izq" />
            <span className="v-cj-schuko-agujero der" />
            {enchufado && <span className="v-cj-ficha redonda" />}
          </>
        ) : (
          <>
            <span className="v-cj-agujero f1" />
            <span className="v-cj-agujero f2" />
            <span className="v-cj-agujero pe" />
            {modulo === "toma20" && <span className="v-cj-rotulo-20">20A</span>}
            {enchufado && <span className="v-cj-ficha" />}
          </>
        )}
      </button>
      <BotonTocar p={p} n={n} />
    </div>
  );
}

/** Toma USB: dos puertos; clic enchufa o desenchufa el celular, que muestra su batería. */
export function TomaUsb({ p, n }: { p: Props; n: number }) {
  const conCelular = parametrosModulo(p.componente, n).celular === true;
  const sub = p.resultado?.modulos?.[`m${n}`];
  const carga = Math.floor(sub?.carga ?? 0);
  return (
    <button
      type="button"
      className={`nodrag v-cj-cara-usb ${conCelular ? "con-celular" : ""} ${sub?.cargando ? "cargando" : ""}`}
      onClick={() => p.cambiarParametros({ [`m${n}_celular`]: !conCelular })}
      aria-pressed={conCelular}
      aria-label={`${nombre(n, "usb")}: ${conCelular ? `${D.carga} ${carga} %` : D.enchufarCelular}`}
      title={conCelular ? D.desenchufarCelular : D.enchufarCelular}
    >
      <span className="v-cj-usb-puertos" aria-hidden>
        <span className="v-cj-usb-puerto" />
        <span className="v-cj-usb-puerto" />
      </span>
      <span className="v-cj-usb-rotulo" aria-hidden>
        USB
      </span>
      {conCelular && (
        <span className="v-cj-celular" aria-hidden>
          <span className="v-cj-bateria" style={{ ["--carga" as string]: `${carga}%` }} />
          <span className="v-cj-carga">{carga}%</span>
        </span>
      )}
    </button>
  );
}
