// Interior del tablero: los aparatos en sus rieles, con los bornes de cada uno. Los cables de los
// bornes de arriba salen hacia arriba y los de abajo hacia abajo, como en un tablero real.
import { aparatosTablero, COLUMNAS_TABLERO, filasDe, modulosTablero, nombreAparato } from "../motor/tablero";
import { SEPARADOR_SUB } from "../motor/contenedores";
import { DibujoModular } from "./DibujoModular";
import { AISLACION, DefsBornes, Marca, Tornillo, type CableEnBorne, type PropsDibujo } from "./DibujoToma";

const MODULO = 100;
const MARGEN = 40;
const FILA = 320;
const ARRIBA = 30;
export const ANCHO_TABLERO = MARGEN * 2 + COLUMNAS_TABLERO * MODULO;

export function altoTablero(filas: number): number {
  return ARRIBA * 2 + filas * FILA;
}

interface Terminal {
  id: string;
  marca: string;
  x: number;
  y: number;
  /** -1: el cable sale hacia arriba; 1: hacia abajo. */
  sale: -1 | 1;
  chico: boolean;
}

/** Marcas impresas junto a cada borne. */
const MARCAS: Record<string, Record<string, string>> = {
  termomagnetico: { L_in: "1", N_in: "3", L_out: "2", N_out: "4" },
  diferencial: { L_in: "1", N_in: "N", L_out: "2", N_out: "N" },
  protectorTension: { L_in: "L", N_in: "N", L_out: "L", N_out: "N" },
};

/** Lo que se lee en el frente de cada aparato. */
function rotuloCorto(aparato: string, p: Record<string, unknown>): string {
  if (aparato === "termomagnetico") return `${String(p.curva ?? "C")}${String(p.in ?? 16)}`;
  if (aparato === "diferencial") return "30 mA";
  if (aparato === "protectorTension") return `${String(p.baja ?? 180)}–${String(p.alta ?? 245)} V`;
  return "";
}

export function marcaBorne(tipo: string, borne: string): string {
  return MARCAS[tipo]?.[borne] ?? borne;
}

function CableSalida({ cable, x, y, sale, quemado, i }: {
  cable: CableEnBorne;
  x: number;
  y: number;
  sale: -1 | 1;
  quemado: boolean;
  i: number;
}) {
  const inicio = y + sale * (cable.flojo ? 12 : 3);
  const fin = y + sale * (56 + i * 6);
  const d = `M ${x} ${inicio} L ${x} ${fin}`;
  return (
    <g aria-hidden className={cable.resaltado ? "d-resaltado" : undefined}>
      {cable.flojo && <rect x={x - 3} y={sale < 0 ? y - 13 : y - 2} width={6} height={15} rx={2} fill="url(#d-cobre)" />}
      <path d={d} fill="none" stroke="rgba(0,0,0,.22)" strokeWidth={10} transform="translate(1.5 2)" />
      <path d={d} fill="none" stroke={AISLACION[cable.color]} strokeWidth={9} strokeLinecap="round" />
      {cable.color === "verdeAmarillo" && <path d={d} fill="none" stroke="#f2c919" strokeWidth={9} strokeDasharray="8 8" />}
      <path d={d} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth={2} transform="translate(-2 0)" />
      {quemado && <path d={d} fill="none" stroke="#1b1612" strokeWidth={10} pathLength={100} strokeDasharray="30 70" />}
    </g>
  );
}

/** Termomagnéticos y diferenciales: se dibujan con su dibujo de siempre, el mismo que sueltos. */
const REALISTAS = new Set(["termomagnetico", "diferencial"]);
/** Alto del dibujo de un aparato de 2 módulos, con la proporción de DibujoModular (400 × 560). */
const ALTO_REALISTA = 2 * MODULO * (560 / 400);

export function DibujoTablero({ componente, resultado, bornes, destino, alClic, alSoltar }: PropsDibujo) {
  const filas = filasDe(componente);
  const alto = altoTablero(filas);
  const porBorne = new Map(bornes.map((b) => [b.borne, b]));
  const ubicados = aparatosTablero(componente);
  const modulos = modulosTablero(componente);
  const pct = (v: number, total: number) => `${(v / total) * 100}%`;

  const aparatos = ubicados.map((u, i) => {
    const m = modulos[i];
    const x = MARGEN + (u.columna - 1) * MODULO;
    const y = ARRIBA + (u.fila - 1) * FILA;
    return { u, m, n: i + 1, x, y, ancho: u.ancho * MODULO };
  });

  const realistas = aparatos.filter((a) => REALISTAS.has(a.u.aparato));
  const otros = aparatos.filter((a) => !REALISTAS.has(a.u.aparato));

  const terminales: Terminal[] = otros.flatMap(({ u, m, x, y, ancho }) => {
    const barra = u.aparato === "barraNeutro" || u.aparato === "barraTierra";
    if (barra) {
      // Una fila de tornillos sobre la barra: los dos primeros cables salen hacia arriba.
      return m.bornes.map((b, i) => ({
        id: `${m.lugar}_${b.id}`, marca: b.id, x: x + (ancho * (i + 0.5)) / m.bornes.length, y: y + FILA / 2, sale: i < 2 ? -1 : 1, chico: true,
      }));
    }
    const lado = (l: "arriba" | "abajo") => m.bornes.filter((b) => b.lado === l);
    return (["arriba", "abajo"] as const).flatMap((l) => {
      const lista = lado(l);
      return lista.map((b, i) => ({
        id: `${m.lugar}_${b.id}`,
        marca: marcaBorne(m.tipo, b.id),
        x: x + (ancho * (i + 1)) / (lista.length + 1),
        y: l === "arriba" ? y + 70 : y + FILA - 70,
        sale: l === "arriba" ? -1 : 1,
        chico: false,
      })) as Terminal[];
    });
  });

  return (
    <div className={`dibujo-toma dibujo-tablero ${destino ? "destino" : ""}`} style={{ aspectRatio: `${ANCHO_TABLERO} / ${alto}` }}>
      <svg viewBox={`0 0 ${ANCHO_TABLERO} ${alto}`} role="img" aria-hidden>
        <DefsBornes />
        <rect x={8} y={8} width={ANCHO_TABLERO - 16} height={alto - 16} rx={16} fill="#eceeeb" stroke="#c7cac5" strokeWidth={2} />
        {Array.from({ length: filas }, (_, f) => {
          const y = ARRIBA + f * FILA;
          return (
            <g key={f}>
              <rect x={MARGEN - 14} y={y + 8} width={COLUMNAS_TABLERO * MODULO + 28} height={FILA - 16} rx={8} fill="#e1e3df" />
              <rect x={MARGEN - 20} y={y + FILA / 2 - 16} width={COLUMNAS_TABLERO * MODULO + 40} height={32} rx={2} fill="url(#d-acero)" stroke="#9aa0a6" />
              {Array.from({ length: COLUMNAS_TABLERO }, (_, c) => (
                <rect key={c} x={MARGEN + c * MODULO + 22} y={y + FILA / 2 - 5} width={16} height={10} rx={3} fill="#8c9299" opacity={0.5} />
              ))}
            </g>
          );
        })}

        {otros.map(({ u, m, n, x, y, ancho }) => {
          const barra = u.aparato === "barraNeutro" || u.aparato === "barraTierra";
          if (barra) {
            const color = u.aparato === "barraNeutro" ? "#2563eb" : "#16a34a";
            return (
              <g key={m.lugar}>
                <rect x={x + 4} y={y + FILA / 2 - 30} width={ancho - 8} height={60} rx={6} fill={color} filter="url(#d-sombra)" />
                <rect x={x + 10} y={y + FILA / 2 - 16} width={ancho - 20} height={32} rx={3} fill="url(#d-bronce)" stroke="#6f5418" />
                <text x={x + 8} y={y + FILA / 2 - 36} className="d-rotulo">{n} · {nombreAparato(u.aparato)}</text>
              </g>
            );
          }
          return (
            <g key={m.lugar}>
              <title>{`${n} · ${nombreAparato(u.aparato)}`}</title>
              <rect x={x + 3} y={y + 24} width={ancho - 6} height={FILA - 48} rx={7} fill="#f8f8f6" stroke="#cfd1cc" filter="url(#d-sombra)" />
              <rect x={x + 14} y={y + FILA / 2 - 20} width={ancho - 28} height={40} rx={4} fill="#eef0ee" stroke="#dadcd8" />
              <text x={x + ancho / 2} y={y + FILA / 2 + 6} textAnchor="middle" className="d-corto">{rotuloCorto(u.aparato, m.parametros)}</text>
              <circle cx={x + 16} cy={y + 38} r={9} fill="#334155" />
              <text x={x + 16} y={y + 41.5} textAnchor="middle" className="d-numero">{n}</text>
            </g>
          );
        })}

        {terminales.map((t) => {
          const b = porBorne.get(t.id);
          const cables = b?.cables ?? [];
          const estado = cables.length === 0 ? "libre" : cables.some((c) => c.flojo) ? "flojo" : "ajustado";
          const quemado = !!b?.quemado;
          const escala = t.chico ? 0.78 : 0.85;
          return (
            <g key={t.id} transform={`translate(${t.x} ${t.y}) scale(${escala}) translate(${-t.x} ${-t.y})`}>
              {!t.chico && (
                <circle cx={t.x} cy={t.y} r={17} fill={quemado ? "url(#d-bronce-quemado)" : "#2a56a8"} stroke="#1d3f82" />
              )}
              {quemado && <ellipse cx={t.x} cy={t.y} rx={30} ry={34} fill="url(#d-hollin)" />}
              <Tornillo x={t.x} y={t.y} estado={estado} />
              {!t.chico && <Marca borne={t.marca} x={t.x} y={t.y + (t.sale < 0 ? 30 : -30)} />}
            </g>
          );
        })}

        {terminales.map((t) => {
          const b = porBorne.get(t.id);
          const n = b?.cables.length ?? 0;
          return (b?.cables ?? []).map((c, i) => (
            <CableSalida key={c.clave} cable={c} x={t.x + (i - (n - 1) / 2) * 8} y={t.y} sale={t.sale} quemado={!!b?.quemado} i={i} />
          ));
        })}
      </svg>

      {realistas.map(({ m, n, x, y, ancho }) => {
        const prefijo = `${m.lugar}_`;
        const top = y + (FILA - ALTO_REALISTA) / 2;
        return (
          <div
            key={m.lugar}
            className="dibujo-tablero-aparato"
            style={{ left: pct(x, ANCHO_TABLERO), top: pct(top, alto), width: pct(ancho, ANCHO_TABLERO) }}
          >
            <DibujoModular
              componente={{ id: `${componente.id}${SEPARADOR_SUB}${m.lugar}`, tipo: m.tipo, x: 0, y: 0, parametros: m.parametros }}
              resultado={resultado?.modulos?.[m.lugar]}
              bornes={bornes.filter((b) => b.borne.startsWith(prefijo)).map((b) => ({ ...b, borne: b.borne.slice(prefijo.length) }))}
              destino={destino}
              alClic={(b) => alClic(prefijo + b)}
              alSoltar={(b, e) => alSoltar(prefijo + b, e)}
            />
            <span className="dibujo-tablero-numero" aria-hidden>{n}</span>
          </div>
        );
      })}

      {terminales.map((t) => {
        const b = porBorne.get(t.id);
        if (!b) return null;
        const r = t.chico ? 15 : 22;
        return (
          <button
            key={t.id}
            type="button"
            className="d-zona"
            style={{ left: pct(t.x - r, ANCHO_TABLERO), top: pct(t.y - r, alto), width: pct(r * 2, ANCHO_TABLERO), height: pct(r * 2, alto) }}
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
