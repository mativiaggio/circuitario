// Frente de un módulo bipolar de riel DIN (termomagnético o diferencial), visto de frente.
// Cada borne tiene la boca por donde entra el cable y el tornillo al frente, dentro de un aro.
// Arriba entran los cables de alimentación y abajo salen los de la carga.
import { T } from "../../../textos";
import { AISLACION, type CableEnBorne, type PropsDibujo } from "./DibujoToma";

const ANCHO = 400;
const ALTO = 560;
const CUERPO = { x: 112, y: 84, ancho: 176, alto: 392 };
const X_POLO = [158, 242];
const Y_ARRIBA = 130;
const Y_ABAJO = 430;
const E = T.electricidad;

/** Cada borne: en qué polo está y si va arriba o abajo. */
const LUGAR: Record<string, { polo: 0 | 1; arriba: boolean }> = {
  L_in: { polo: 0, arriba: true },
  N_in: { polo: 1, arriba: true },
  L_out: { polo: 0, arriba: false },
  N_out: { polo: 1, arriba: false },
};

function CableVertical({ cable, x, arriba, quemado }: { cable: CableEnBorne; x: number; arriba: boolean; quemado: boolean }) {
  // La boca del borne está en la cara de arriba (o de abajo) del módulo.
  const boca = arriba ? CUERPO.y + 6 : CUERPO.y + CUERPO.alto - 6;
  const signo = arriba ? -1 : 1;
  // Firme: la aislación llega a la boca. Flojo: asoma el cobre pelado.
  const inicio = boca + signo * (cable.flojo ? 18 : 2);
  const fin = arriba ? -12 : ALTO + 12;
  const xFin = 200 + (x - 200) * 1.7;
  const d = `M ${x} ${inicio} C ${x} ${inicio + signo * 70}, ${xFin} ${fin - signo * 70}, ${xFin} ${fin}`;
  return (
    <g aria-hidden className={cable.resaltado ? "d-resaltado" : undefined}>
      {cable.flojo && (
        <rect x={x - 3} y={Math.min(boca, inicio) - 2} width={6} height={Math.abs(inicio - boca) + 6} rx={2} fill="url(#m-cobre)" />
      )}
      <path d={d} fill="none" stroke="rgba(0,0,0,.22)" strokeWidth={12} transform="translate(2 2)" />
      <path d={d} fill="none" stroke={AISLACION[cable.color]} strokeWidth={11} />
      {cable.color === "verdeAmarillo" && <path d={d} fill="none" stroke="#f2c919" strokeWidth={11} strokeDasharray="9 9" />}
      <path d={d} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth={2.5} transform="translate(-2.5 0)" />
      {quemado && <path d={d} fill="none" stroke="#1b1612" strokeWidth={12} pathLength={100} strokeDasharray="16 84" />}
    </g>
  );
}

function Borne({ x, y, arriba, marca, estado, quemado }: {
  x: number;
  y: number;
  arriba: boolean;
  marca: string;
  estado: "libre" | "flojo" | "ajustado";
  quemado: boolean;
}) {
  const yBoca = arriba ? CUERPO.y : CUERPO.y + CUERPO.alto - 12;
  // Tornillo de cabeza combinada: la cruz se ve girada mientras no está apretado.
  const giro = estado === "ajustado" ? 0 : estado === "flojo" ? 30 : -22;
  return (
    <g aria-hidden>
      <rect x={x - 15} y={yBoca} width={30} height={12} rx={3} fill="#2b2d31" />
      <circle cx={x} cy={y} r={27} fill={quemado ? "url(#m-aro-quemado)" : "url(#m-aro)"} />
      <circle cx={x} cy={y} r={18.5} fill="#f4f5f2" />
      <circle cx={x + 1} cy={y + 1.5} r={13} fill="rgba(0,0,0,.18)" />
      <circle cx={x} cy={y} r={13} fill="url(#m-acero)" stroke="#6c6f75" strokeWidth={1} />
      <g transform={`rotate(${giro} ${x} ${y})`} fill="#44474d">
        <rect x={x - 9} y={y - 1.7} width={18} height={3.4} rx={1.2} />
        <rect x={x - 1.7} y={y - 9} width={3.4} height={18} rx={1.2} />
      </g>
      {quemado && <ellipse cx={x} cy={arriba ? y - 22 : y + 22} rx={34} ry={42} fill="url(#m-hollin)" />}
      <text x={x + (x < 200 ? -36 : 36)} y={arriba ? y + 34 : y - 26} textAnchor="middle" className="d-marca">
        {marca}
      </text>
    </g>
  );
}

function Palanca({ x, ancho, cerrado, dobles }: { x: number; ancho: number; cerrado: boolean; dobles: boolean }) {
  const yRanura = 284;
  const alto = 92;
  const yMango = cerrado ? yRanura + 6 : yRanura + alto / 2;
  const mitad = (ancho - 12) / 2;
  const mangos = dobles ? [x + 6, x + 6 + mitad + 0] : [x + 6];
  const anchoMango = dobles ? mitad - 3 : ancho - 12;
  return (
    <g aria-hidden>
      <rect x={x} y={yRanura} width={ancho} height={alto} rx={7} fill="#d7dad9" stroke="#bfc3c2" />
      <rect x={x + 4} y={yRanura + 4} width={ancho - 8} height={alto - 8} rx={5} fill="#c4c8c7" />
      {dobles && <rect x={x + 8} y={yMango + 10} width={ancho - 16} height={8} rx={2} fill="#244f9e" />}
      {mangos.map((mx) => (
        <g key={mx}>
          <rect x={mx} y={yMango + 3} width={anchoMango} height={alto / 2 - 10} rx={5} fill="rgba(0,0,0,.2)" />
          <rect x={mx} y={yMango} width={anchoMango} height={alto / 2 - 10} rx={5} fill="url(#m-azul)" />
          <text x={mx + anchoMango / 2} y={yMango + 23} textAnchor="middle" className="m-on">
            {cerrado ? "I·ON" : "O·OFF"}
          </text>
        </g>
      ))}
    </g>
  );
}

export function DibujoModular({ componente, resultado, bornes, destino, alClic, alSoltar }: PropsDibujo) {
  const esDiferencial = componente.tipo === "diferencial";
  const disparado = !!resultado?.disparado;
  const cerrado = componente.parametros.cerrado !== false && !disparado;
  const porcentaje = (v: number, total: number) => `${(v / total) * 100}%`;
  const marcas: Record<string, string> = esDiferencial
    ? { L_in: "1", N_in: "N", L_out: "2", N_out: "N" }
    : { L_in: "1", N_in: "3", L_out: "2", N_out: "4" };
  const posicion = (borne: string) => {
    const l = LUGAR[borne];
    return l ? { x: X_POLO[l.polo], y: l.arriba ? Y_ARRIBA : Y_ABAJO, arriba: l.arriba } : null;
  };

  return (
    <div className={`dibujo-toma dibujo-modular ${destino ? "destino" : ""}`}>
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-hidden>
        <defs>
          <linearGradient id="m-cuerpo" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#e3e6e4" />
            <stop offset=".12" stopColor="#f7f8f6" />
            <stop offset=".88" stopColor="#f3f4f2" />
            <stop offset="1" stopColor="#d9dcda" />
          </linearGradient>
          <radialGradient id="m-aro" cx=".4" cy=".35" r=".75">
            <stop offset="0" stopColor="#5a86d6" />
            <stop offset=".7" stopColor="#2a56a8" />
            <stop offset="1" stopColor="#1d3f82" />
          </radialGradient>
          <radialGradient id="m-aro-quemado" cx=".4" cy=".35" r=".75">
            <stop offset="0" stopColor="#5b4630" />
            <stop offset="1" stopColor="#21170d" />
          </radialGradient>
          <linearGradient id="m-azul" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4f7fd4" />
            <stop offset="1" stopColor="#2652a4" />
          </linearGradient>
          <radialGradient id="m-acero" cx=".35" cy=".3" r=".8">
            <stop offset="0" stopColor="#f4f5f7" />
            <stop offset=".6" stopColor="#b9bcc2" />
            <stop offset="1" stopColor="#7d8087" />
          </radialGradient>
          <linearGradient id="m-cobre" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#a9581f" />
            <stop offset=".5" stopColor="#e99a5c" />
            <stop offset="1" stopColor="#a04f1a" />
          </linearGradient>
          <linearGradient id="m-vidrio" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f2f6f9" />
            <stop offset="1" stopColor="#d8e1e8" />
          </linearGradient>
          <radialGradient id="m-hollin" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#120d09" stopOpacity=".9" />
            <stop offset=".55" stopColor="#2a1d14" stopOpacity=".55" />
            <stop offset="1" stopColor="#2a1d14" stopOpacity="0" />
          </radialGradient>
          <filter id="m-sombra" x="-20%" y="-10%" width="140%" height="125%">
            <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#0f172a" floodOpacity=".22" />
          </filter>
        </defs>

        {/* Riel DIN detrás del módulo. */}
        <rect x={20} y={262} width={360} height={36} rx={3} fill="#b7bcc2" />
        <rect x={20} y={270} width={360} height={20} fill="#a2a8af" />

        {/* Cuerpo: frente escalonado, con la franja central más saliente. */}
        <rect x={CUERPO.x} y={CUERPO.y} width={CUERPO.ancho} height={CUERPO.alto} rx={10} fill="url(#m-cuerpo)" stroke="#c9ccca" filter="url(#m-sombra)" />
        <rect x={CUERPO.x + 6} y={178} width={CUERPO.ancho - 12} height={206} rx={6} fill="#fafbf9" stroke="#dcdfdd" />
        <line x1={200} y1={CUERPO.y + 4} x2={200} y2={174} stroke="#d5d8d6" strokeWidth={1.5} />
        <line x1={200} y1={388} x2={200} y2={CUERPO.y + CUERPO.alto - 4} stroke="#d5d8d6" strokeWidth={1.5} />

        {/* Ventana de rótulo y datos de placa (genéricos, sin marca). */}
        {esDiferencial ? (
          <>
            <rect x={130} y={190} width={64} height={40} rx={4} fill="url(#m-vidrio)" stroke="#c3ccd4" />
            <rect x={138} y={194} width={48} height={18} rx={3} fill="url(#m-azul)" />
            <text x={162} y={208} textAnchor="middle" className="m-on">T</text>
            <text x={162} y={225} textAnchor="middle" className="m-chico">{E.probarMensual}</text>
            <text x={130} y={252} className="m-dato">In 40 A</text>
            <text x={130} y={268} className="m-chico">IΔn 0,03 A · 230 V~</text>
            <text x={214} y={200} className="m-chico">I ↑ ON</text>
            <text x={214} y={214} className="m-chico">O ↓ OFF</text>
          </>
        ) : (
          <>
            <rect x={128} y={188} width={144} height={38} rx={4} fill="url(#m-vidrio)" stroke="#c3ccd4" />
            <rect x={128} y={188} width={144} height={10} rx={4} fill="rgba(255,255,255,.6)" />
            <text x={130} y={258} className="m-calibre">
              {String(componente.parametros.curva ?? "C")}
              {String(componente.parametros.in ?? 16)}
            </text>
            <rect x={196} y={240} width={40} height={18} rx={2} fill="none" stroke="#5d6168" />
            <text x={216} y={254} textAnchor="middle" className="m-chico">3000</text>
            <text x={130} y={274} className="m-chico">230/400 V~</text>
          </>
        )}

        {/* Indicador de contactos: rojo cerrado, verde abierto. */}
        <rect x={esDiferencial ? 150 : 192} y={esDiferencial ? 372 : 410} width={16} height={7} rx={1.5} fill={cerrado ? "#d63a2f" : "#2f9e57"} />

        <Palanca x={esDiferencial ? 210 : 130} ancho={esDiferencial ? 64 : 140} cerrado={cerrado} dobles={!esDiferencial} />

        {bornes.map((b) => {
          const pos = posicion(b.borne);
          if (!pos) return null;
          const estado = b.cables.length === 0 ? "libre" : b.cables.some((c) => c.flojo) ? "flojo" : "ajustado";
          return <Borne key={b.borne} {...pos} marca={marcas[b.borne] ?? ""} estado={estado} quemado={b.quemado} />;
        })}

        {bornes.map((b) => {
          const pos = posicion(b.borne);
          if (!pos) return null;
          return b.cables.map((c, i) => {
            const desfase = (i - (b.cables.length - 1) / 2) * 8;
            return <CableVertical key={c.clave} cable={c} x={pos.x + desfase} arriba={pos.arriba} quemado={b.quemado} />;
          });
        })}
      </svg>

      {bornes.map((b) => {
        const pos = posicion(b.borne);
        if (!pos) return null;
        const arriba = pos.arriba ? CUERPO.y - 16 : pos.y - 32;
        return (
          <button
            key={b.borne}
            type="button"
            className="d-zona"
            style={{
              left: porcentaje(pos.x - 34, ANCHO),
              top: porcentaje(arriba, ALTO),
              width: porcentaje(68, ANCHO),
              height: porcentaje(80, ALTO),
            }}
            onClick={() => alClic(b.borne)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => alSoltar(b.borne, e)}
            aria-label={b.etiqueta}
            title={b.etiqueta}
          />
        );
      })}
    </div>
  );
}
