// Vistas HTML/CSS de los componentes de electricidad.
import type { ComponentType } from "react";
import { T } from "../../../textos";
import type { VistaProps } from "../../tipos";
import type { TipoElectrico } from "../catalogo";
import type { ResultadoComponente } from "../motor/tipos";
import { VistaCaja } from "./VistaCaja";
import "./vistas.css";

type Props = VistaProps<ResultadoComponente>;
const E = T.electricidad;

function Red() {
  return (
    <div className="v-red">
      <div className="v-red-onda" aria-hidden>∿</div>
      <div className="v-red-texto">220 V · 50 Hz</div>
    </div>
  );
}

function estadoProteccion(p: Props) {
  const cerrado = p.componente.parametros.cerrado !== false;
  const disparado = !!p.resultado?.disparado;
  return { cerrado: cerrado && !disparado, disparado };
}

/** Palanca azul del módulo: arriba I·ON, abajo O·OFF. Disparada queda abajo con borde rojo. */
function Palanca({ p, dobles }: { p: Props; dobles?: boolean }) {
  const { cerrado, disparado } = estadoProteccion(p);
  const alClic = () => {
    if (disparado) p.accion("rearmar");
    else p.cambiarParametros({ cerrado: !cerrado });
  };
  const titulo = disparado ? E.rearmar : cerrado ? E.cerrado : E.abierto;
  return (
    <button
      type="button"
      className={`nodrag v-palanca ${cerrado ? "arriba" : "abajo"} ${disparado ? "disparada" : ""} ${dobles ? "dobles" : ""}`}
      onClick={alClic}
      aria-label={`${E.accionPalanca}: ${titulo}`}
      title={disparado ? E.rearmar : E.accionPalanca}
      aria-pressed={cerrado}
    >
      <span className="v-palanca-mango">
        <span>{cerrado ? "I·ON" : "O·OFF"}</span>
        {dobles && <span>{cerrado ? "I·ON" : "O·OFF"}</span>}
      </span>
    </button>
  );
}

function Disparo({ p }: { p: Props }) {
  if (!p.resultado?.disparado) return null;
  return <div className="v-disparo">⚠ {E.causas[p.resultado.causa ?? ""] ?? E.disparado}</div>;
}

/** Fila de dos bornes (aro azul con tornillo), alineada con los puntos de conexión del nodo. */
function Bornes({ marcas }: { marcas: [string, string] }) {
  return (
    <div className="v-din-bornes" aria-hidden>
      {marcas.map((m, i) => (
        <span key={i} className="v-din-borne">
          <span className="v-din-marca">{m}</span>
        </span>
      ))}
    </div>
  );
}

function Indicador({ p }: { p: Props }) {
  // Rojo: contactos cerrados. Verde: abiertos.
  return <span className={`v-din-indicador ${estadoProteccion(p).cerrado ? "on" : ""}`} aria-hidden />;
}

function Termomagnetico(p: Props) {
  const progreso = p.resultado?.progresoTermico ?? 0;
  return (
    <div className="v-din">
      <Bornes marcas={["1", "3"]} />
      <div className="v-din-frente">
        <div className="v-din-ventana" aria-hidden />
        <div className="v-din-calibre">
          {String(p.componente.parametros.curva ?? "C")}
          {String(p.componente.parametros.in ?? 16)}
        </div>
        <Palanca p={p} dobles />
        <Indicador p={p} />
        {progreso > 0 && !p.resultado?.disparado && (
          <div className="v-progreso" role="progressbar" aria-valuenow={Math.round(progreso * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div style={{ width: `${Math.min(100, progreso * 100)}%` }} />
          </div>
        )}
      </div>
      <Bornes marcas={["2", "4"]} />
      <Disparo p={p} />
    </div>
  );
}

function Diferencial(p: Props) {
  return (
    <div className="v-din">
      <Bornes marcas={["1", "N"]} />
      <div className="v-din-frente v-din-id">
        <div className="v-din-izq">
          <button type="button" className="nodrag v-test" onClick={() => p.accion("test")} aria-label={E.test} title={E.test}>
            T
          </button>
          <div className="v-din-dato">30 mA</div>
          <Indicador p={p} />
        </div>
        <Palanca p={p} />
      </div>
      <Bornes marcas={["2", "N"]} />
      <Disparo p={p} />
    </div>
  );
}

function Lampara(p: Props) {
  const brillo = p.resultado?.brillo ?? 0;
  const encendida = !!p.resultado?.encendida;
  return (
    <div className="v-lampara">
      <div
        className={`v-bulbo ${encendida ? "encendida" : ""}`}
        style={{
          background: `rgba(255, ${190 + brillo * 50}, ${60 + brillo * 80}, ${0.12 + brillo * 0.88})`,
          boxShadow: brillo > 0.02 ? `0 0 ${8 + brillo * 30}px ${brillo * 10}px rgba(255, 200, 60, ${brillo * 0.8})` : "none",
        }}
        aria-label={encendida ? E.encendida : E.apagada}
        role="img"
      />
      <div className="v-sub">{String(p.componente.parametros.potencia ?? 60)} W</div>
    </div>
  );
}

function Llave1(p: Props) {
  const cerrada = p.componente.parametros.cerrada === true;
  return (
    <div className="v-placa">
      <button
        type="button"
        className={`nodrag v-tecla ${cerrada ? "on" : ""}`}
        onClick={() => p.cambiarParametros({ cerrada: !cerrada })}
        aria-label={`${E.accionLlave}: ${cerrada ? E.cerrada : E.abierta}`}
        aria-pressed={cerrada}
        title={E.accionLlave}
      >
        <span>{cerrada ? "I" : "O"}</span>
      </button>
    </div>
  );
}

function LlaveCombinacion(p: Props) {
  const pos = Number(p.componente.parametros.posicion) === 2 ? 2 : 1;
  return (
    <div className="v-placa v-placa-comb">
      <button
        type="button"
        className={`nodrag v-tecla ${pos === 2 ? "on" : ""}`}
        onClick={() => p.cambiarParametros({ posicion: pos === 1 ? 2 : 1 })}
        aria-label={`${E.accionLlave}: C–${pos}`}
        title={E.accionLlave}
      >
        <span>C–{pos}</span>
      </button>
    </div>
  );
}

function Toma(p: Props) {
  const enchufado = p.componente.parametros.enchufado !== false;
  const potencia = Number(p.componente.parametros.potencia ?? 0);
  const fuga = Number(p.componente.parametros.fugaMa ?? 0);
  return (
    <div className="v-toma">
      <button
        type="button"
        className={`nodrag v-toma-cara ${enchufado ? "enchufado" : ""}`}
        onClick={() => p.cambiarParametros({ enchufado: !enchufado })}
        aria-label={`${E.accionEnchufe}: ${enchufado ? E.enchufado : E.desenchufado}`}
        aria-pressed={enchufado}
        title={E.accionEnchufe}
      >
        <span className="v-agujero a1" />
        <span className="v-agujero a2" />
        <span className="v-agujero tierra" />
        {enchufado && <span className="v-ficha" />}
      </button>
      <div className="v-sub">
        {enchufado ? `${potencia} W` : E.desenchufado}
        {enchufado && fuga > 0 && <span className="v-fuga"> · fuga {fuga} mA</span>}
      </div>
      <button
        type="button"
        className={`nodrag v-tocar ${p.resultado?.tocando ? "activo" : ""}`}
        onClick={() => p.accion(p.resultado?.tocando ? "soltar" : "tocar")}
        aria-pressed={!!p.resultado?.tocando}
      >
        ✋ {p.resultado?.tocando ? E.soltarCarcasa : E.tocarCarcasa}
      </button>
    </div>
  );
}

function Bornera() {
  return (
    <div className="v-bornera" aria-hidden>
      <span /> <span /> <span /> <span />
    </div>
  );
}

/** El empalme se dibuja con CSS en el propio nodo: un punto. */
function Empalme() {
  return null;
}

export const VISTAS: Record<TipoElectrico, ComponentType<Props>> = {
  red: Red,
  termomagnetico: Termomagnetico,
  diferencial: Diferencial,
  lampara: Lampara,
  llave1: Llave1,
  llaveCombinacion: LlaveCombinacion,
  toma: Toma,
  bornera: Bornera,
  empalme: Empalme,
  caja: VistaCaja,
};
