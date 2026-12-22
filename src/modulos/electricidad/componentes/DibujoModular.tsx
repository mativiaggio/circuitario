// Frente de un termomagnético (1, 2 o 4 polos) o un diferencial de riel DIN, visto de frente.
// Cada borne tiene la boca por donde entra el cable y el tornillo al frente, dentro de un aro.
// Arriba entran los cables de alimentación y abajo salen los de la carga.
import { T } from "../../../textos";
import { AISLACION, type CableEnBorne, type PropsDibujo } from "./DibujoToma";

const ALTO = 560;
const CUERPO = { y: 84, alto: 392 };
/** Ancho del dibujo y del cuerpo por cada módulo DIN, y distancia entre polos. */
const ANCHO_MODULO = 200;
const CUERPO_MODULO = 88;
const PASO_POLO = 84;
const Y_ARRIBA = 130;
const Y_ABAJO = 430;
const E = T.electricidad;

const POLOS: Record<string, string[]> = {
  termomagnetico1p: ["L"],
  termomagnetico4p: ["L", "L2", "L3", "N"],
};
const POLOS_BIPOLAR = ["L", "N"];

/** Numeración impresa junto a cada borne. */
export const MARCAS_MODULAR: Record<string, Record<string, string>> = {
  termomagnetico: { L_in: "1", N_in: "3", L_out: "2", N_out: "4" },
  diferencial: { L_in: "1", N_in: "N", L_out: "2", N_out: "N" },
  termomagnetico1p: { L_in: "1", L_out: "2" },
  termomagnetico4p: { L_in: "1", L2_in: "3", L3_in: "5", N_in: "N", L_out: "2", L2_out: "4", L3_out: "6", N_out: "N" },
};

function CableVertical({ cable, x, centro, arriba, quemado }: { cable: CableEnBorne; x: number; centro: number; arriba: boolean; quemado: boolean }) {
  // La boca del borne está en la cara de arriba (o de abajo) del módulo.
  const boca = arriba ? CUERPO.y + 6 : CUERPO.y + CUERPO.alto - 6;
  const signo = arriba ? -1 : 1;
  // Firme: la aislación llega a la boca. Flojo: asoma el cobre pelado.
  const inicio = boca + signo * (cable.flojo ? 18 : 2);
  const fin = arriba ? -12 : ALTO + 12;
  const xFin = centro + (x - centro) * 1.7;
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

function Borne({ x, y, centro, arriba, marca, estado, quemado }: {
  x: number;
  centro: number;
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
      <text x={x + (x < centro ? -36 : 36)} y={arriba ? y + 34 : y - 26} textAnchor="middle" className="d-marca">
        {marca}
      </text>
    </g>
  );
}

function Palanca({ x, ancho, cerrado, cantidad }: { x: number; ancho: number; cerrado: boolean; cantidad: number }) {
  const yRanura = 284;
  const alto = 92;
  const yMango = cerrado ? yRanura + 6 : yRanura + alto / 2;
  const parte = (ancho - 12) / cantidad;
  const mangos = Array.from({ length: cantidad }, (_, i) => x + 6 + i * parte);
  const anchoMango = cantidad > 1 ? parte - 3 : parte;
  return (
    <g aria-hidden>
      <rect x={x} y={yRanura} width={ancho} height={alto} rx={7} fill="#d7dad9" stroke="#bfc3c2" />
      <rect x={x + 4} y={yRanura + 4} width={ancho - 8} height={alto - 8} rx={5} fill="#c4c8c7" />
      {cantidad > 1 && <rect x={x + 8} y={yMango + 10} width={ancho - 16} height={8} rx={2} fill="#244f9e" />}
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
  const marcas = MARCAS_MODULAR[componente.tipo] ?? {};
  const polos = POLOS[componente.tipo] ?? POLOS_BIPOLAR;
  const ANCHO = ANCHO_MODULO * polos.length;
  const centro = ANCHO / 2;
  const cuerpo = { x: centro - (CUERPO_MODULO * polos.length) / 2, ancho: CUERPO_MODULO * polos.length };
  const xPolo = (i: number) => centro + (i - (polos.length - 1) / 2) * PASO_POLO;
  const posicion = (borne: string) => {
    const [polo, extremo] = borne.split("_");
    const i = polos.indexOf(polo);
    return i < 0 ? null : { x: xPolo(i), y: extremo === "in" ? Y_ARRIBA : Y_ABAJO, arriba: extremo === "in", centro };
  };

  return (
    <div className={`dibujo-toma dibujo-modular ${destino ? "destino" : ""}`} style={{ aspectRatio: `${ANCHO} / ${ALTO}` }}>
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
        <rect x={20} y={262} width={ANCHO - 40} height={36} rx={3} fill="#b7bcc2" />
        <rect x={20} y={270} width={ANCHO - 40} height={20} fill="#a2a8af" />

        {/* Cuerpo: frente escalonado, con la franja central más saliente. */}
        <rect x={cuerpo.x} y={CUERPO.y} width={cuerpo.ancho} height={CUERPO.alto} rx={10} fill="url(#m-cuerpo)" stroke="#c9ccca" filter="url(#m-sombra)" />
        <rect x={cuerpo.x + 6} y={178} width={cuerpo.ancho - 12} height={206} rx={6} fill="#fafbf9" stroke="#dcdfdd" />
        {polos.slice(1).map((polo, i) => {
          const x = (xPolo(i) + xPolo(i + 1)) / 2;
          return (
            <g key={polo} stroke="#d5d8d6" strokeWidth={1.5}>
              <line x1={x} y1={CUERPO.y + 4} x2={x} y2={174} />
              <line x1={x} y1={388} x2={x} y2={CUERPO.y + CUERPO.alto - 4} />
            </g>
          );
        })}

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
            <rect x={cuerpo.x + 16} y={188} width={cuerpo.ancho - 32} height={38} rx={4} fill="url(#m-vidrio)" stroke="#c3ccd4" />
            <rect x={cuerpo.x + 16} y={188} width={cuerpo.ancho - 32} height={10} rx={4} fill="rgba(255,255,255,.6)" />
            <text x={cuerpo.x + (polos.length > 1 ? 18 : 12)} y={258} className={`m-calibre ${polos.length > 1 ? "" : "angosto"}`}>
              {String(componente.parametros.curva ?? "C")}
              {String(componente.parametros.in ?? 16)}
            </text>
            {polos.length > 1 && (
              <>
                <rect x={cuerpo.x + 84} y={240} width={40} height={18} rx={2} fill="none" stroke="#5d6168" />
                <text x={cuerpo.x + 104} y={254} textAnchor="middle" className="m-chico">3000</text>
              </>
            )}
            <text x={cuerpo.x + (polos.length > 1 ? 18 : 12)} y={274} className="m-chico">230/400 V~</text>
          </>
        )}

        {/* Indicador de contactos: rojo cerrado, verde abierto. */}
        <rect x={esDiferencial ? 150 : centro - 8} y={esDiferencial ? 372 : 410} width={16} height={7} rx={1.5} fill={cerrado ? "#d63a2f" : "#2f9e57"} />

        <Palanca x={esDiferencial ? 210 : cuerpo.x + 18} ancho={esDiferencial ? 64 : cuerpo.ancho - 36} cerrado={cerrado} cantidad={esDiferencial ? 1 : polos.length} />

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
            return <CableVertical key={c.clave} cable={c} x={pos.x + desfase} centro={centro} arriba={pos.arriba} quemado={b.quemado} />;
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
