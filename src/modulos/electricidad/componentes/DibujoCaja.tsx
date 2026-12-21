// Parte de atrás de una caja de embutir con su bastidor: cada módulo (teclas, pulsador, dimmer, tomas) con sus
// bornes de bronce y tornillos. Los cables salen hacia los costados, entre fila y fila.
import { T } from "../../../textos";
import { lugaresDe, moduloEn, type ModuloCaja } from "../motor/cajas";
import { AISLACION, DefsBornes, Marca, Tornillo, type CableEnBorne, type PropsDibujo } from "./DibujoToma";

const ALTO = 500;
const FILAS_Y = [118, 250, 382];
const MEDIO_ALTO = 46;
const MEDIO_ANCHO = 92;

/** Bornes de cada módulo, en el orden del aparato. */
const BORNES_MODULO: Record<Exclude<ModuloCaja, "vacio">, string[]> = {
  punto: ["A", "B"],
  combinacion: ["C", "1", "2"],
  cruce: ["A1", "A2", "B1", "B2"],
  doble: ["L", "1", "2"],
  dimmer: ["L", "S"],
  pulsador: ["A", "B"],
  toma: ["L", "PE", "N"],
  schuko: ["L", "PE", "N"],
  toma20: ["L", "PE", "N"],
  usb: ["L", "N"],
};

interface Lugar {
  n: number;
  modulo: ModuloCaja;
  cx: number;
  cy: number;
}

function lugares(componente: PropsDibujo["componente"]): { ancho: number; lista: Lugar[] } {
  const total = lugaresDe(componente);
  const columnas = total > 3 ? [150, 380] : [200];
  const lista: Lugar[] = [];
  for (let n = 1; n <= total; n++) {
    const col = Math.floor((n - 1) / 3);
    lista.push({ n, modulo: moduloEn(componente, n), cx: columnas[col], cy: FILAS_Y[(n - 1) % 3] });
  }
  return { ancho: total > 3 ? 530 : 400, lista };
}

function posicionesX(cx: number, cantidad: number): number[] {
  if (cantidad === 4) return [cx - 66, cx - 22, cx + 22, cx + 66];
  return cantidad === 2 ? [cx - 40, cx + 40] : [cx - 52, cx, cx + 52];
}

function CableSalida({ cable, x, y, lado, ancho, quemado, i }: {
  cable: CableEnBorne;
  x: number;
  y: number;
  lado: -1 | 1;
  ancho: number;
  quemado: boolean;
  i: number;
}) {
  const inicio = y + (cable.flojo ? 12 : 2);
  const yCanal = y + MEDIO_ALTO + 18 + i * 9;
  const xBorde = lado < 0 ? -12 : ancho + 12;
  const d = `M ${x} ${inicio} C ${x} ${yCanal}, ${x} ${yCanal}, ${x + lado * 34} ${yCanal} L ${xBorde} ${yCanal}`;
  return (
    <g aria-hidden className={cable.resaltado ? "d-resaltado" : undefined}>
      {cable.flojo && <rect x={x - 3} y={y - 2} width={6} height={15} rx={2} fill="url(#d-cobre)" />}
      <path d={d} fill="none" stroke="rgba(0,0,0,.22)" strokeWidth={10} transform="translate(1.5 2.5)" />
      <path d={d} fill="none" stroke={AISLACION[cable.color]} strokeWidth={9} />
      {cable.color === "verdeAmarillo" && <path d={d} fill="none" stroke="#f2c919" strokeWidth={9} strokeDasharray="8 8" />}
      <path d={d} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth={2} transform="translate(-2 -1)" />
      {quemado && <path d={d} fill="none" stroke="#1b1612" strokeWidth={10} pathLength={100} strokeDasharray="12 88" />}
    </g>
  );
}

export function DibujoCaja({ componente, bornes, destino, alClic, alSoltar }: PropsDibujo) {
  const { ancho, lista } = lugares(componente);
  const porBorne = new Map(bornes.map((b) => [b.borne, b]));
  const porcentaje = (v: number, total: number) => `${(v / total) * 100}%`;

  const terminales = lista.flatMap((l) => {
    if (l.modulo === "vacio") return [];
    const ids = BORNES_MODULO[l.modulo];
    const xs = posicionesX(l.cx, ids.length);
    return ids.map((b, i) => ({ id: `m${l.n}_${b}`, marca: b, x: xs[i], cy: l.cy, cx: l.cx }));
  });

  return (
    <div className={`dibujo-toma dibujo-caja ${ancho > 400 ? "cuadrada" : ""} ${destino ? "destino" : ""}`} style={{ aspectRatio: `${ancho} / ${ALTO}` }}>
      <svg viewBox={`0 0 ${ancho} ${ALTO}`} role="img" aria-hidden>
        <DefsBornes />
        {/* Caja metálica de embutir y bastidor. */}
        <rect x={18} y={18} width={ancho - 36} height={ALTO - 36} rx={14} fill="#c3c7cb" stroke="#a9aeb3" strokeWidth={2} />
        <rect x={30} y={30} width={ancho - 60} height={ALTO - 60} rx={10} fill="#d3d6d9" />
        <rect x={44} y={46} width={ancho - 88} height={ALTO - 92} rx={8} fill="none" stroke="#8d9196" strokeWidth={7} />
        <circle cx={ancho / 2} cy={34} r={7} fill="url(#d-acero)" stroke="#6c6f75" />
        <circle cx={ancho / 2} cy={ALTO - 34} r={7} fill="url(#d-acero)" stroke="#6c6f75" />

        {lista.map((l) => (
          <g key={l.n}>
            <rect
              x={l.cx - MEDIO_ANCHO}
              y={l.cy - MEDIO_ALTO}
              width={MEDIO_ANCHO * 2}
              height={MEDIO_ALTO * 2}
              rx={6}
              fill={l.modulo === "vacio" ? "#e4e3de" : "#f7f6f2"}
              stroke="#cfcdc5"
              filter="url(#d-sombra)"
            />
            <text x={l.cx - MEDIO_ANCHO + 8} y={l.cy - MEDIO_ALTO + 14} className="d-rotulo">
              {l.n} · {T.electricidad.modulosCaja[l.modulo]}
            </text>
          </g>
        ))}

        {terminales.map((t) => {
          const b = porBorne.get(t.id);
          const cables = b?.cables ?? [];
          const estado = cables.length === 0 ? "libre" : cables.some((c) => c.flojo) ? "flojo" : "ajustado";
          const quemado = !!b?.quemado;
          return (
            <g key={t.id}>
              <rect
                x={t.x - 15}
                y={t.cy - 26}
                width={30}
                height={44}
                rx={4}
                fill={quemado ? "url(#d-bronce-quemado)" : "url(#d-bronce)"}
                stroke="#6f5418"
              />
              <rect x={t.x - 9} y={t.cy + 8} width={18} height={9} rx={3} fill="#2a1f12" />
              {quemado && <ellipse cx={t.x} cy={t.cy} rx={30} ry={36} fill="url(#d-hollin)" />}
              <Tornillo x={t.x} y={t.cy - 10} estado={estado} />
              <Marca borne={t.marca} x={t.x} y={t.cy + 34} />
            </g>
          );
        })}

        {terminales.map((t) => {
          const b = porBorne.get(t.id);
          const lado: -1 | 1 = t.x <= t.cx ? -1 : 1;
          return (b?.cables ?? []).map((c, i) => (
            <CableSalida key={c.clave} cable={c} x={t.x + (i - ((b?.cables.length ?? 1) - 1) / 2) * 7} y={t.cy + 12} lado={lado} ancho={ancho} quemado={!!b?.quemado} i={i} />
          ));
        })}
      </svg>

      {terminales.map((t) => {
        const b = porBorne.get(t.id);
        if (!b) return null;
        return (
          <button
            key={t.id}
            type="button"
            className="d-zona"
            style={{
              left: porcentaje(t.x - 21, ancho),
              top: porcentaje(t.cy - 36, ALTO),
              width: porcentaje(42, ancho),
              height: porcentaje(62, ALTO),
            }}
            onClick={() => alClic(t.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => alSoltar(t.id, e)}
            aria-label={b.etiqueta}
            title={b.etiqueta}
          />
        );
      })}
    </div>
  );
}
