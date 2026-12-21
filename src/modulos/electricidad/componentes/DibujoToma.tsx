// Dibujo de la parte trasera de un tomacorriente de embutir: marco, módulo blanco y bloque de
// bornes con tres jaulas de bronce y sus tornillos. Los cables entran desde abajo.
import type { DragEvent } from "react";
import type { ColorCable, Componente as ComponenteEscena } from "../../../escena/tipos";
import type { ResultadoComponente } from "../motor/tipos";

export interface CableEnBorne {
  clave: string;
  color: ColorCable;
  flojo: boolean;
  /** Es parte del puente elegido: se dibuja resaltado. */
  resaltado?: boolean;
}

export interface BorneDibujo {
  borne: string;
  /** Texto para lectores de pantalla y ayuda del botón. */
  etiqueta: string;
  cables: CableEnBorne[];
  quemado: boolean;
}

const ANCHO = 400;
const ALTO = 470;

/** Posición de cada borne en el dibujo. El de tierra va un poco más abajo, como en el aparato. */
const GEOMETRIA: Record<string, { x: number; dy: number }> = {
  L: { x: 148, dy: 0 },
  PE: { x: 200, dy: 12 },
  N: { x: 252, dy: 0 },
};

export const AISLACION: Record<ColorCable, string> = {
  marron: "#7a4a22",
  rojo: "#c8322b",
  negro: "#1d1f23",
  celeste: "#3aa6dd",
  verdeAmarillo: "#1f9a4a",
};

const CUERPO_Y = 148;
const JAULA_Y = 170;
const AGUJERO_Y = 216;

export function Marca({ borne, x, y }: { borne: string; x: number; y: number }) {
  if (borne === "PE") {
    // Símbolo de tierra grabado: una línea vertical y tres horizontales que se achican.
    return (
      <g stroke="#8d897f" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
        <line x1={x} y1={y - 9} x2={x} y2={y - 2} />
        <line x1={x - 7} y1={y - 2} x2={x + 7} y2={y - 2} />
        <line x1={x - 4.5} y1={y + 1.5} x2={x + 4.5} y2={y + 1.5} />
        <line x1={x - 2} y1={y + 5} x2={x + 2} y2={y + 5} />
      </g>
    );
  }
  return (
    <text x={x} y={y + 4} textAnchor="middle" className="d-marca" aria-hidden>
      {borne}
    </text>
  );
}

function Cable({
  cable,
  x,
  yAgujero,
  xSalida,
  quemado,
}: {
  cable: CableEnBorne;
  x: number;
  yAgujero: number;
  xSalida: number;
  quemado: boolean;
}) {
  // Firme: la aislación llega al borne y el cobre queda adentro. Flojo: asoma el cobre pelado.
  const inicio = cable.flojo ? yAgujero + 14 : yAgujero + 4;
  const d = `M ${x} ${inicio} C ${x} ${inicio + 90}, ${xSalida} ${ALTO - 120}, ${xSalida} ${ALTO + 10}`;
  return (
    <g aria-hidden className={cable.resaltado ? "d-resaltado" : undefined}>
      {cable.flojo && <rect x={x - 3} y={yAgujero - 2} width={6} height={17} rx={2} fill="url(#d-cobre)" />}
      <path d={d} fill="none" stroke="rgba(0,0,0,.25)" strokeWidth={12} transform="translate(2 3)" />
      <path d={d} fill="none" stroke={AISLACION[cable.color]} strokeWidth={11} />
      {cable.color === "verdeAmarillo" && <path d={d} fill="none" stroke="#f2c919" strokeWidth={11} strokeDasharray="9 9" />}
      <path d={d} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth={2.5} transform="translate(-2.5 0)" />
      {/* Aislación carbonizada cerca del borne quemado. */}
      {quemado && <path d={d} fill="none" stroke="#1b1612" strokeWidth={12} pathLength={100} strokeDasharray="14 86" />}
    </g>
  );
}

export function Tornillo({ x, y, estado }: { x: number; y: number; estado: "libre" | "flojo" | "ajustado" }) {
  // La ranura se ve torcida mientras el tornillo no está apretado.
  const giro = estado === "ajustado" ? 0 : estado === "flojo" ? 38 : -28;
  const r = estado === "ajustado" ? 12 : 13;
  return (
    <g aria-hidden>
      <circle cx={x + 1} cy={y + 2} r={r} fill="rgba(0,0,0,.2)" />
      <circle cx={x} cy={y} r={r} fill="url(#d-acero)" stroke="#5f6166" strokeWidth={1.2} />
      <g transform={`rotate(${giro} ${x} ${y})`}>
        <rect x={x - 9} y={y - 1.8} width={18} height={3.6} rx={1.4} fill="#3d3f44" />
        <rect x={x - 9} y={y - 1.8} width={18} height={1.2} rx={0.6} fill="rgba(255,255,255,.35)" />
      </g>
    </g>
  );
}

export interface PropsDibujo {
  componente: ComponenteEscena;
  resultado?: ResultadoComponente;
  bornes: BorneDibujo[];
  /** Hay un cable elegido: los bornes se resaltan como destino. */
  destino: boolean;
  alClic(borne: string): void;
  alSoltar(borne: string, e: DragEvent): void;
}

/** Degradés de bronce, acero, cobre y hollín que usan los dibujos de bornes. */
export function DefsBornes() {
  return (
    <defs>
      <linearGradient id="d-marco" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#34363b" />
        <stop offset="1" stopColor="#141518" />
      </linearGradient>
      <linearGradient id="d-placa" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fbfaf7" />
        <stop offset="1" stopColor="#e9e7e1" />
      </linearGradient>
      <linearGradient id="d-bronce" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#9a7a2c" />
        <stop offset=".45" stopColor="#e2c66f" />
        <stop offset="1" stopColor="#8a6a22" />
      </linearGradient>
      <radialGradient id="d-acero" cx=".35" cy=".3" r=".8">
        <stop offset="0" stopColor="#f4f5f7" />
        <stop offset=".6" stopColor="#b9bcc2" />
        <stop offset="1" stopColor="#7d8087" />
      </radialGradient>
      <linearGradient id="d-cobre" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#a9581f" />
        <stop offset=".5" stopColor="#e99a5c" />
        <stop offset="1" stopColor="#a04f1a" />
      </linearGradient>
      <linearGradient id="d-bronce-quemado" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#3b2a12" />
        <stop offset=".45" stopColor="#6e5426" />
        <stop offset="1" stopColor="#2f210d" />
      </linearGradient>
      <radialGradient id="d-hollin" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#120d09" stopOpacity=".95" />
        <stop offset=".55" stopColor="#2a1d14" stopOpacity=".6" />
        <stop offset="1" stopColor="#2a1d14" stopOpacity="0" />
      </radialGradient>
      <filter id="d-sombra" x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#000" floodOpacity=".22" />
      </filter>
    </defs>
  );
}

export function DibujoToma({ bornes, destino, alClic, alSoltar }: PropsDibujo) {
  const porcentaje = (v: number, total: number) => `${(v / total) * 100}%`;
  return (
    <div className={`dibujo-toma ${destino ? "destino" : ""}`}>
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-hidden>
        <DefsBornes />

        {/* Marco de embutir con sus trabas arriba y abajo. */}
        <rect x={28} y={8} width={344} height={404} rx={22} fill="url(#d-marco)" />
        <rect x={34} y={14} width={332} height={392} rx={18} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth={2} />
        <rect x={176} y={8} width={48} height={12} rx={3} fill="#0d0e10" />
        <rect x={176} y={400} width={48} height={12} rx={3} fill="#0d0e10" />

        {/* Módulo blanco. */}
        <rect x={90} y={46} width={220} height={328} rx={7} fill="url(#d-placa)" stroke="#cfccc3" />
        <rect x={108} y={66} width={184} height={288} rx={5} fill="#efede8" stroke="#dedbd3" />
        <rect x={150} y={78} width={100} height={46} rx={4} fill="#e4e1da" />
        <rect x={150} y={286} width={100} height={46} rx={4} fill="#e4e1da" />

        {/* Bloque de bornes. */}
        <rect x={116} y={CUERPO_Y} width={168} height={98} rx={10} fill="#fbfbf9" stroke="#d3d0c8" filter="url(#d-sombra)" />
        <line x1={174} y1={CUERPO_Y + 8} x2={174} y2={CUERPO_Y + 90} stroke="#e2dfd7" strokeWidth={2} />
        <line x1={226} y1={CUERPO_Y + 8} x2={226} y2={CUERPO_Y + 90} stroke="#e2dfd7" strokeWidth={2} />

        {bornes.map((b) => {
          const g = GEOMETRIA[b.borne];
          if (!g) return null;
          const estado = b.cables.length === 0 ? "libre" : b.cables.some((c) => c.flojo) ? "flojo" : "ajustado";
          return (
            <g key={b.borne}>
              <Marca borne={b.borne} x={g.x} y={CUERPO_Y + 12 + g.dy / 2} />
              <rect x={g.x - 17} y={JAULA_Y + g.dy} width={34} height={52} rx={4} fill={b.quemado ? "url(#d-bronce-quemado)" : "url(#d-bronce)"} stroke="#6f5418" strokeWidth={1} />
              <rect x={g.x - 10} y={AGUJERO_Y + g.dy} width={20} height={10} rx={3} fill="#2a1f12" />
              {b.quemado && <ellipse cx={g.x} cy={AGUJERO_Y + g.dy - 6} rx={34} ry={40} fill="url(#d-hollin)" />}
              <Tornillo x={g.x} y={JAULA_Y + g.dy + 17} estado={estado} />
            </g>
          );
        })}

        {/* Los cables van encima del bloque: salen del agujero de cada borne hacia abajo. */}
        {bornes.map((b) => {
          const g = GEOMETRIA[b.borne];
          if (!g) return null;
          return b.cables.map((c, i) => {
            const desfase = (i - (b.cables.length - 1) / 2) * 7;
            const x = g.x + desfase;
            const xSalida = 200 + (g.x - 200) * 1.5 + desfase * 2;
            return <Cable key={c.clave} cable={c} quemado={b.quemado} x={x} yAgujero={AGUJERO_Y + g.dy + 4} xSalida={xSalida} />;
          });
        })}
        {bornes
          .filter((b) => b.quemado)
          .map((b) => {
            const g = GEOMETRIA[b.borne];
            return g ? <ellipse key={`h-${b.borne}`} cx={g.x} cy={AGUJERO_Y + g.dy + 16} rx={10} ry={14} fill="url(#d-hollin)" /> : null;
          })}
      </svg>

      {/* Zonas de clic y de soltar sobre cada borne: botones reales, con foco de teclado. */}
      {bornes.map((b) => {
        const g = GEOMETRIA[b.borne];
        if (!g) return null;
        return (
          <button
            key={b.borne}
            type="button"
            className="d-zona"
            style={{
              left: porcentaje(g.x - 26, ANCHO),
              top: porcentaje(JAULA_Y + g.dy - 10, ALTO),
              width: porcentaje(52, ANCHO),
              height: porcentaje(74, ALTO),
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
