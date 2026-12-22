// Vistas HTML/CSS de los componentes de electricidad.
import type { ComponentType } from "react";
import { T } from "../../../textos";
import type { VistaProps } from "../../tipos";
import type { TipoElectrico } from "../catalogo";
import type { ResultadoComponente } from "../motor/tipos";
import { VistaTablero } from "./VistaTablero";
import { VistaCaja } from "./VistaCaja";
import { ModuloSuelto, Timbre } from "./Timbre";
import { Artefacto, CajaDerivacion, Jabalina, LuzEmergencia, Pilar, TuboLed } from "./VistasInstalacion";
import "./vistas.css";

type Props = VistaProps<ResultadoComponente>;
const E = T.electricidad;

const TENSIONES_RAPIDAS = [
  { v: 170, nombre: E.red.baja },
  { v: 220, nombre: E.red.normal },
  { v: 255, nombre: E.red.alta },
];

function Red(p: Props) {
  const t = p.componente.parametros.tension;
  const tension = t === undefined || t === "" || !Number.isFinite(Number(t)) ? 220 : Number(t);
  return (
    <div className="v-red">
      <div className="v-red-onda" aria-hidden>∿</div>
      <div className="v-red-texto">{tension} V · 50 Hz</div>
      <div className="v-red-rapidas" role="group" aria-label={E.red.ayudaTension} title={E.red.ayudaTension}>
        {TENSIONES_RAPIDAS.map((t) => (
          <button
            key={t.v}
            type="button"
            className={`nodrag ${tension === t.v ? "activa" : ""}`}
            aria-pressed={tension === t.v}
            onClick={() => p.cambiarParametros({ tension: t.v })}
          >
            {t.nombre}
          </button>
        ))}
      </div>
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

/** Protector de tensión: display de 3 dígitos y luces ON, BAJA y ALTA. */
export function ProtectorTension(p: Props) {
  const P = E.protector;
  const r = p.resultado;
  const v = Math.round(Math.abs(r?.tension ?? 0));
  const corte = r?.corte ?? null;
  const encendido = v >= 50;
  // Mientras espera para reconectar, el display alterna la tensión con la cuenta regresiva.
  const texto = !encendido ? "" : corte === "reconectando" ? String(r?.reconexion ?? 0).padStart(3, " ") : String(Math.min(999, v)).padStart(3, " ");
  const estado = corte ? P.cortes[corte] : P.normal;
  return (
    <div className="v-din v-pt" title={estado}>
      <Bornes marcas={["N", "L"]} />
      <div className="v-din-frente v-pt-frente">
        <div className={`v-pt-display ${corte === "reconectando" ? "cuenta" : ""}`} aria-label={`${v} V · ${estado}`} role="img">
          {texto || "\u00a0"}
        </div>
        <div className="v-pt-leds" aria-hidden>
          <span className={`v-pt-led verde ${encendido && !corte ? "on" : ""}`}>{P.on}</span>
          <span className={`v-pt-led rojo ${corte === "baja" ? "on" : ""}`}>{P.ledBaja}</span>
          <span className={`v-pt-led rojo ${corte === "alta" ? "on" : ""}`}>{P.ledAlta}</span>
        </div>
      </div>
      <Bornes marcas={["N", "L"]} />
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

/** Cable pelado: el cobre al aire (o encintado), con la cinta y la mano para probar. */
function PuntoPelado(p: Props) {
  const P = E.pelado;
  const aislado = p.componente.parametros.aislado === true;
  const tocando = !!p.resultado?.tocando;
  return (
    <div className={`v-pelado ${aislado ? "aislado" : "al-aire"}`}>
      <span className="v-pelado-cobre" aria-hidden />
      <div className="v-pelado-acciones">
        <button
          type="button"
          className={`nodrag v-pelado-cinta ${aislado ? "activo" : ""}`}
          onClick={() => p.cambiarParametros({ aislado: !aislado })}
          aria-pressed={aislado}
          aria-label={aislado ? P.desencintar : P.encintar}
          title={aislado ? P.desencintar : P.encintar}
        >
          <span aria-hidden />
        </button>
        <button
          type="button"
          className={`nodrag v-cj-tocar ${tocando ? "activo" : ""}`}
          onClick={() => p.accion(tocando ? "soltar" : "tocar")}
          aria-pressed={tocando}
          aria-label={tocando ? E.soltarCarcasa : E.tocarCarcasa}
          title={tocando ? E.soltarCarcasa : E.tocarCarcasa}
        >
          ✋
        </button>
      </div>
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
  protectorTension: ProtectorTension,
  tablero: VistaTablero,
  puntoPelado: PuntoPelado,
  timbre: Timbre,
  pulsador: ModuloSuelto,
  dimmer: ModuloSuelto,
  llaveDoble: ModuloSuelto,
  llaveCruce: ModuloSuelto,
  tomaUsb: ModuloSuelto,
  pilar: Pilar,
  jabalina: Jabalina,
  cajaDerivacion: CajaDerivacion,
  tuboLed: TuboLed,
  luzEmergencia: LuzEmergencia,
  bomba: Artefacto,
  ventilador: Artefacto,
  heladera: Artefacto,
  aire: Artefacto,
  termotanque: Artefacto,
  pava: Artefacto,
};
