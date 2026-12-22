// Vistas de los aparatos de riel nuevos: termomagnéticos de 1 y 4 polos, contactor, automático de
// escalera, medidor y descargador. Un módulo DIN mide 48 px de ancho.
import { T } from "../../../textos";
import type { VistaProps } from "../../tipos";
import { fmtTiempo } from "../motor/paso";
import type { ResultadoComponente } from "../motor/tipos";
import { Bornes, Disparo, Indicador, Palanca, Progreso } from "./PiezasRiel";

type Props = VistaProps<ResultadoComponente>;
const E = T.electricidad;

const calibre = (p: Props, porDefecto: number) => `${String(p.componente.parametros.curva ?? "C")}${String(p.componente.parametros.in ?? porDefecto)}`;

function Termo({ p, arriba, abajo, calibre: c }: { p: Props; arriba: string[]; abajo: string[]; calibre: string }) {
  return (
    <div className={`v-din ${arriba.length === 1 ? "angosto" : ""}`}>
      <Bornes marcas={arriba} />
      <div className="v-din-frente">
        <div className="v-din-ventana" aria-hidden />
        <div className="v-din-calibre">{c}</div>
        <Palanca p={p} mangos={arriba.length} />
        <Indicador p={p} />
        <Progreso p={p} />
      </div>
      <Bornes marcas={abajo} />
      <Disparo p={p} />
    </div>
  );
}

export function Monopolar(p: Props) {
  return <Termo p={p} arriba={["1"]} abajo={["2"]} calibre={calibre(p, 16)} />;
}

export function Tetrapolar(p: Props) {
  return <Termo p={p} arriba={["1", "3", "5", "N"]} abajo={["2", "4", "6", "N"]} calibre={calibre(p, 25)} />;
}

export function Contactor(p: Props) {
  const C = E.contactor;
  const cerrado = !!p.resultado?.accionado;
  return (
    <div className="v-din v-contactor" title={`${C.contactos}: ${cerrado ? C.cerrados : C.abiertos}`}>
      <Bornes chicos marcas={["A1", "1", "3", "5", "7"]} />
      <div className="v-din-frente" role="img" aria-label={`${C.nombre}. ${C.contactos}: ${cerrado ? C.cerrados : C.abiertos}`}>
        {/* La pieza móvil: al atraerse la bobina, los puentes tocan los contactos. */}
        <div className={`v-contactos ${cerrado ? "cerrados" : ""}`} aria-hidden>
          {[1, 2, 3, 4].map((k) => (
            <span key={k}><i /></span>
          ))}
        </div>
        <div className={`v-bobina ${cerrado ? "atraida" : ""}`} aria-hidden>220 V~</div>
      </div>
      <Bornes chicos marcas={["A2", "2", "4", "6", "8"]} />
    </div>
  );
}

export function AutomaticoEscalera(p: Props) {
  const A = E.escalera;
  const r = p.resultado;
  const minutos = Math.min(10, Math.max(1, Number(p.componente.parametros.minutos) || 3));
  const texto = r?.accionado ? fmtTiempo(r.restante ?? 0) : `${minutos} min`;
  return (
    <div className="v-din angosto" title={r?.accionado ? A.contando(texto) : A.enEspera}>
      <Bornes chicos marcas={["L", "P"]} />
      <div className="v-din-frente" role="img" aria-label={`${A.nombre}. ${r?.accionado ? A.contando(texto) : A.enEspera}`}>
        <span className={`v-led ${r?.accionado ? "on" : ""}`} aria-hidden />
        <span className="v-dial" aria-hidden style={{ ["--giro" as string]: `${-135 + ((minutos - 1) / 9) * 270}deg` }} />
        <span className="v-din-dato">{texto}</span>
      </div>
      <Bornes chicos marcas={["N", "S"]} />
    </div>
  );
}

export function MedidorRiel(p: Props) {
  const R = E.medidorRiel;
  const r = p.resultado;
  const kwh = (r?.energia ?? 0).toFixed(3).replace(".", ",").padStart(7, "0");
  const gira = (r?.potencia ?? 0) > 1;
  return (
    <div className="v-din">
      <Bornes marcas={["L", "N"]} />
      <div className="v-din-frente">
        <span className="v-medidor-visor" role="img" aria-label={`${R.nombre}: ${kwh} kWh`}>{kwh}</span>
        <div className="v-medidor-pie">
          <span className={`v-medidor-led ${gira ? "on" : ""}`} style={gira ? { animationDuration: `${Math.max(0.15, Math.min(4, 1000 / r!.potencia!))}s` } : undefined} />
          <span className="v-medidor-unidad">kWh</span>
          <button type="button" className="nodrag v-test" onClick={() => p.accion("cero")} aria-label={R.cero} title={R.cero}>
            0
          </button>
        </div>
      </div>
      <Bornes marcas={["L", "N"]} />
    </div>
  );
}

export function Descargador(p: Props) {
  const D = E.descargador;
  const agotado = !!p.resultado?.agotado;
  const estado = agotado ? D.agotado : D.bien;
  return (
    <div className="v-din" title={`${D.cartucho}: ${estado}`}>
      <Bornes marcas={["L", "N"]} />
      <div className="v-din-frente">
        <div className={`v-cartuchos ${agotado ? "agotados" : ""}`} role="img" aria-label={`${D.cartucho}: ${estado}`}>
          <span><i /></span>
          <span><i /></span>
        </div>
        {agotado && (
          <button type="button" className="nodrag v-reponer" onClick={() => p.accion("cambiarCartucho")} aria-label={D.cambiar} title={D.cambiar}>
            ↻ {D.cartucho}
          </button>
        )}
      </div>
      <Bornes marcas={["⏚"]} />
    </div>
  );
}
