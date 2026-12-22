// Vistas de la acometida, la tierra, la canalización, las luces nuevas y los artefactos.
import type { ReactNode } from "react";
import { T } from "../../../textos";
import type { VistaProps } from "../../tipos";
import { esTrifasico, fasesPilar, neutroCortado } from "../motor/acometida";
import { CARGAS, type TipoCarga } from "../motor/cargas";
import { conBorneras, conexionesDe } from "../motor/derivacion";
import type { ResultadoComponente } from "../motor/tipos";
import "./instalacion.css";

type Props = VistaProps<ResultadoComponente>;
const E = T.electricidad;

function numero(p: Props, id: string, porDefecto: number): number {
  const v = p.componente.parametros[id];
  const n = Number(v);
  return v === undefined || v === "" || !Number.isFinite(n) ? porDefecto : n;
}

/** Botones de valores a un clic. */
function Rapidos({ etiqueta, valores, actual, elegir }: {
  etiqueta: string;
  valores: { v: number; nombre: string }[];
  actual: number;
  elegir(v: number): void;
}) {
  return (
    <div className="v-red-rapidas" role="group" aria-label={etiqueta} title={etiqueta}>
      {valores.map((x) => (
        <button key={x.v} type="button" className={`nodrag ${actual === x.v ? "activa" : ""}`} aria-pressed={actual === x.v} onClick={() => elegir(x.v)}>
          {x.nombre}
        </button>
      ))}
    </div>
  );
}

function BotonTocar({ p }: { p: Props }) {
  const tocando = !!p.resultado?.tocando;
  return (
    <button type="button" className={`nodrag v-tocar ${tocando ? "activo" : ""}`} onClick={() => p.accion(tocando ? "soltar" : "tocar")} aria-pressed={tocando}>
      ✋ {tocando ? E.soltarCarcasa : E.tocarCarcasa}
    </button>
  );
}

/** Pilar de mampostería con el medidor arriba y la toma primaria abajo. */
export function Pilar(p: Props) {
  const P = E.pilar;
  const r = p.resultado;
  const tri = esTrifasico(p.componente);
  const cortado = neutroCortado(p.componente);
  const kwh = (r?.energia ?? 0).toFixed(3).replace(".", ",").padStart(8, "0");
  const gira = (r?.potencia ?? 0) > 1;
  return (
    <div className={`v-pilar ${tri ? "tri" : ""}`}>
      <div className="v-medidor" role="img" aria-label={`${P.medidor}: ${kwh} kWh`}>
        <span className="v-medidor-visor">{kwh}</span>
        <span className="v-medidor-unidad">kWh</span>
        {/* Más consumo, más rápido titila. */}
        <span className={`v-medidor-led ${gira ? "on" : ""}`} style={gira ? { animationDuration: `${Math.max(0.15, Math.min(4, 1000 / r!.potencia!))}s` } : undefined} />
      </div>
      <div className="v-primaria">
        <span className="v-primaria-titulo">{P.tomaPrimaria}</span>
        <div className="v-fusibles">
          {fasesPilar(p.componente).map((f, i) => {
            const quemado = !!r?.fusibles?.[i]?.quemado;
            const puesto = p.componente.parametros[f.parametro] !== false;
            const estado = quemado ? P.quemado : puesto ? P.puesto : P.sacado;
            const ayuda = quemado ? P.reponer : puesto ? (tri ? P.sacarFase : P.sacar) : P.poner;
            return (
              <div key={f.borne} className="v-fusible-lugar">
                <button
                  type="button"
                  className={`nodrag v-fusible ${quemado ? "quemado" : puesto ? "puesto" : "sacado"}`}
                  onClick={() =>
                    quemado ? p.accion(f.borne === "L" ? "rearmar" : `rearmar@${f.borne}`) : p.cambiarParametros({ [f.parametro]: !puesto })
                  }
                  aria-label={`${P.fusible}${tri ? ` ${f.etiqueta}` : ""}: ${estado}. ${ayuda}`}
                  title={ayuda}
                >
                  <span className="v-fusible-cuerpo">{numero(p, "fusible", 40)} A</span>
                </button>
                {tri && <span className="v-fusible-fase">{f.etiqueta}</span>}
              </div>
            );
          })}
        </div>
        {r?.fusibles?.filter((f) => f.quemado).map((f) => (
          <span key={f.borne} className="v-disparo">⚠ {tri ? `${f.etiqueta} ` : ""}{P.quemado}: {E.causas[f.causa ?? ""] ?? ""}</span>
        ))}
      </div>
      <Rapidos
        etiqueta={E.red.ayudaTension}
        actual={numero(p, "tension", 220)}
        valores={[
          { v: 170, nombre: E.red.baja },
          { v: 220, nombre: E.red.normal },
          { v: 255, nombre: E.red.alta },
        ]}
        elegir={(v) => p.cambiarParametros({ tension: v })}
      />
      {tri && (
        <button
          type="button"
          className={`nodrag v-pilar-boton ${cortado ? "activo" : ""}`}
          onClick={() => p.cambiarParametros({ neutroCortado: !cortado })}
          aria-pressed={cortado}
          title={P.ayudaNeutro}
        >
          ✂ {cortado ? P.unirNeutro : P.cortarNeutro}
        </button>
      )}
      <button type="button" className="nodrag v-pilar-boton rayo" onClick={() => p.accion("rayo")} title={P.ayudaRayo}>
        ⚡ {P.rayo}
      </button>
      {/* Con cada rayo se monta de nuevo y el destello vuelve a empezar. */}
      {(r?.rayos ?? 0) > 0 && <span key={r!.rayos} className="v-pilar-destello" aria-hidden />}
    </div>
  );
}

export function Jabalina(p: Props) {
  const J = E.jabalina;
  const abierta = p.componente.parametros.abierta === true;
  const corriente = (p.resultado?.corriente ?? 0) > 0.001;
  return (
    <div className="v-jabalina">
      <button
        type="button"
        className={`nodrag v-inspeccion ${abierta ? "abierta" : ""}`}
        onClick={() => p.cambiarParametros({ abierta: !abierta })}
        aria-pressed={abierta}
        aria-label={abierta ? J.cerrar : J.abrir}
        title={abierta ? J.cerrar : J.abrir}
      >
        {abierta ? <span className="v-inspeccion-toma" /> : <span className="v-inspeccion-tapa">⏚</span>}
      </button>
      <div className={`v-terreno ${corriente ? "con-corriente" : ""}`} aria-hidden>
        <span className="v-varilla" />
      </div>
      <div className="v-sub">{String(numero(p, "resistencia", 10)).replace(".", ",")} Ω</div>
      <Rapidos
        etiqueta={J.valores}
        actual={numero(p, "resistencia", 10)}
        valores={[5, 10, 40].map((v) => ({ v, nombre: `${v} Ω` }))}
        elegir={(v) => p.cambiarParametros({ resistencia: v })}
      />
    </div>
  );
}

export function CajaDerivacion(p: Props) {
  const n = conexionesDe(p.componente);
  return (
    <div className={`v-derivacion ${n === 0 ? "de-paso" : ""}`} aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={conBorneras(p.componente) ? "v-derivacion-bornera" : "v-derivacion-empalme"} />
      ))}
    </div>
  );
}

export function TuboLed(p: Props) {
  const encendida = !!p.resultado?.encendida;
  return (
    <div className="v-tubo-led">
      <div className={`v-tubo ${encendida ? "encendido" : ""}`} role="img" aria-label={encendida ? E.encendida : E.apagada} />
      <div className="v-driver" aria-hidden>DRIVER</div>
      <div className="v-sub">{numero(p, "potencia", 18)} W</div>
    </div>
  );
}

export function LuzEmergencia(p: Props) {
  const G = E.emergencia;
  const r = p.resultado;
  const carga = Math.round(r?.carga ?? 100);
  const soltar = () => r?.apretado && p.accion("liberar");
  return (
    <div className={`v-emergencia ${r?.encendida ? "encendida" : ""}`}>
      <div className="v-emergencia-focos" role="img" aria-label={r?.encendida ? G.conBateria : E.apagada}>
        <span />
        <span />
      </div>
      <div className="v-emergencia-pie">
        <span className={`v-emergencia-led ${r?.cargando ? "cargando" : carga > 0 ? "lista" : ""}`} aria-hidden />
        <span className="v-emergencia-bateria">{carga} %</span>
        <button
          type="button"
          className="nodrag v-test"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            p.accion("pulsar");
          }}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          onBlur={soltar}
          onKeyDown={(e) => {
            if ((e.key === " " || e.key === "Enter") && !e.repeat) p.accion("pulsar");
          }}
          onKeyUp={soltar}
          aria-pressed={!!r?.apretado}
          aria-label={G.probar}
          title={G.probar}
        >
          T
        </button>
      </div>
    </div>
  );
}

/** Dibujo de cada artefacto, de 80 × 72. Lo que gira o se ilumina lleva su clase para animarse. */
const DIBUJOS: Record<TipoCarga, ReactNode> = {
  bomba: (
    <>
      <rect x="34" y="22" width="36" height="26" rx="4" className="a-azul" />
      {[42, 49, 56, 63].map((x) => <line key={x} x1={x} y1="25" x2={x} y2="45" className="a-linea" />)}
      <circle cx="24" cy="35" r="15" className="a-azul" />
      <g className="a-gira" style={{ transformOrigin: "24px 35px" }}>
        <path d="M24 25v20M14 35h20" className="a-aspa" />
      </g>
      <path d="M20 21V10h8v11M9 31H2v8h7" className="a-gris" />
      <rect x="30" y="50" width="42" height="5" rx="1" className="a-gris" />
    </>
  ),
  ventilador: (
    <>
      <circle cx="40" cy="28" r="24" className="a-blanco" />
      <g className="a-gira" style={{ transformOrigin: "40px 28px" }}>
        {[0, 120, 240].map((g) => <ellipse key={g} cx="40" cy="17" rx="6" ry="11" className="a-azul" transform={`rotate(${g} 40 28)`} />)}
      </g>
      <circle cx="40" cy="28" r="4" className="a-gris" />
      <path d="M38 52h4v10h-4zM26 62h28v4H26z" className="a-gris" />
    </>
  ),
  heladera: (
    <>
      <rect x="22" y="3" width="36" height="64" rx="4" className="a-blanco" />
      <line x1="22" y1="25" x2="58" y2="25" className="a-linea" />
      <path d="M27 11v9M27 31v14" className="a-manija" />
      <circle cx="52" cy="10" r="2" className="a-luz" />
    </>
  ),
  aire: (
    <>
      <rect x="4" y="14" width="72" height="26" rx="5" className="a-blanco" />
      <line x1="10" y1="33" x2="70" y2="33" className="a-linea" />
      <circle cx="68" cy="22" r="2" className="a-luz" />
      <path d="M20 46c0 5-5 5-5 11M40 46c0 5-5 5-5 11M60 46c0 5-5 5-5 11" className="a-brisa" />
    </>
  ),
  termotanque: (
    <>
      <rect x="22" y="4" width="36" height="58" rx="10" className="a-blanco" />
      <circle cx="40" cy="42" r="7" className="a-gris" />
      <path d="M40 42l4-4" className="a-linea" />
      <circle cx="40" cy="55" r="2" className="a-luz" />
      <path d="M30 62v7M50 62v7" className="a-manija" />
    </>
  ),
  pava: (
    <>
      <path d="M24 24h28l5 36H19z" className="a-blanco" />
      <path d="M24 28l-9 5 7 6" className="a-blanco" />
      <path d="M53 28c16 0 16 24 4 25" className="a-manija" />
      <path d="M26 24c0-8 24-8 24 0z" className="a-gris" />
      <rect x="16" y="61" width="44" height="5" rx="2" className="a-gris" />
      <circle cx="38" cy="53" r="2.5" className="a-luz" />
      <path d="M32 11c0-3 3-3 3-7M42 11c0-3 3-3 3-7" className="a-brisa" />
    </>
  ),
};

function MarcoArtefacto({ p, dibujo, potencia, estado }: { p: Props; dibujo: ReactNode; potencia: number; estado: string }) {
  const G = E.cargas;
  const r = p.resultado;
  const encendido = p.componente.parametros.encendido !== false;
  return (
    <div className={`v-artefacto ${r?.funcionando ? "andando" : ""} ${r?.arrancando ? "arrancando" : ""}`}>
      <svg viewBox="0 0 80 72" aria-hidden>{dibujo}</svg>
      <button
        type="button"
        className={`nodrag v-encender ${encendido ? "on" : ""}`}
        onClick={() => p.cambiarParametros({ encendido: !encendido })}
        aria-pressed={encendido}
        aria-label={encendido ? G.apagar : G.encender}
        title={encendido ? G.apagar : G.encender}
      >
        ⏻ {numero(p, "potencia", potencia)} W
      </button>
      <div className="v-sub">{r?.quemado ? E.quemado.estado : estado}</div>
      <BotonTocar p={p} />
    </div>
  );
}

export function Artefacto(p: Props) {
  const G = E.cargas;
  const r = p.resultado;
  const encendido = p.componente.parametros.encendido !== false;
  const estado = !encendido ? G.apagado : r?.arrancando ? G.arrancando : r?.funcionando ? G.funcionando : G.sinTension;
  const tipo = p.componente.tipo as TipoCarga;
  return <MarcoArtefacto p={p} dibujo={DIBUJOS[tipo]} potencia={CARGAS[tipo].potencia} estado={estado} />;
}

/** Tres resistencias a la vista, una por fase, que se ponen al rojo. */
const DIBUJO_CALEFACTOR = (
  <>
    <rect x="6" y="8" width="68" height="48" rx="5" className="a-gris" />
    <rect x="12" y="14" width="56" height="36" rx="2" className="a-fondo" />
    {[20, 32, 44].map((y) => (
      <path key={y} d={`M16 ${y}q3-5 6 0t6 0t6 0t6 0t6 0t6 0t6 0t6 0`} className="a-resistencia" />
    ))}
    <path d="M16 56v8M64 56v8" className="a-manija" />
  </>
);

export function CalefactorTrifasico(p: Props) {
  const estado = p.resultado?.medidas[0]?.valor ?? E.cargas.sinTension;
  return <MarcoArtefacto p={p} dibujo={DIBUJO_CALEFACTOR} potencia={6000} estado={estado} />;
}
