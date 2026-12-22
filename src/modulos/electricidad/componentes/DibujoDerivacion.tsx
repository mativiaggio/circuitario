// Interior de la caja de paso o de derivación: cada conexión en su fila, con capuchón (empalme) o
// con una bornera de cuatro tornillos. Los cables salen hacia el borde de la caja.
import { T } from "../../../textos";
import { conBorneras, modulosDerivacion } from "../motor/derivacion";
import { AISLACION, DefsBornes, Tornillo, type PropsDibujo } from "./DibujoToma";

const ANCHO = 400;
const FILA = 84;
const MARGEN = 46;
const D = T.electricidad.derivacion;
const pct = (v: number, total: number) => `${(v / total) * 100}%`;

export function DibujoDerivacion({ componente, bornes, destino, alClic, alSoltar }: PropsDibujo) {
  const modulos = modulosDerivacion(componente);
  const bornera = conBorneras(componente);
  const alto = MARGEN * 2 + Math.max(2, modulos.length) * FILA;
  const porBorne = new Map(bornes.map((b) => [b.borne, b]));
  const puntos = modulos.flatMap((m, fila) =>
    m.bornes.map((b, i) => ({
      id: `${m.lugar}_${b.id}`,
      x: bornera ? 116 + i * 56 : ANCHO / 2,
      y: MARGEN + fila * FILA + FILA / 2,
    })),
  );
  if (modulos.length === 0) return <p className="suave d-solo-paso">{D.soloPaso}</p>;
  return (
    <div className={`dibujo-toma dibujo-derivacion ${destino ? "destino" : ""}`} style={{ aspectRatio: `${ANCHO} / ${alto}` }}>
      <svg viewBox={`0 0 ${ANCHO} ${alto}`} role="img" aria-hidden>
        <DefsBornes />
        <rect x={14} y={14} width={ANCHO - 28} height={alto - 28} rx={18} fill="#c3c7cb" stroke="#a9aeb3" strokeWidth={2} />
        <rect x={26} y={26} width={ANCHO - 52} height={alto - 52} rx={12} fill="#dcdfe2" />

        {modulos.map((m, fila) => {
          const y = MARGEN + fila * FILA + FILA / 2;
          return (
            <g key={m.lugar}>
              <text x={36} y={y - 26} className="d-rotulo">{m.prefijo}</text>
              {bornera && <rect x={88} y={y - 20} width={224} height={40} rx={5} fill="#f7f6f2" stroke="#cfcdc5" filter="url(#d-sombra)" />}
            </g>
          );
        })}

        {/* Cables: la mitad sale a cada lado, sin pisar las otras conexiones. */}
        {puntos.map((q) => {
          const cables = porBorne.get(q.id)?.cables ?? [];
          return cables.map((c, i) => {
            const lado = bornera ? (q.x < ANCHO / 2 ? -1 : 1) : i % 2 === 0 ? -1 : 1;
            const nivel = bornera ? i + (Math.abs(q.x - ANCHO / 2) < 50 ? 2 : 0) : Math.floor(i / 2);
            const yBorde = q.y + 12 - nivel * 9;
            const xBorde = lado < 0 ? 6 : ANCHO - 6;
            const d = `M ${q.x} ${q.y + (c.flojo ? 12 : 4)} C ${q.x + lado * 30} ${q.y + 34}, ${xBorde - lado * 90} ${yBorde}, ${xBorde} ${yBorde}`;
            return (
              <g key={c.clave} className={c.resaltado ? "d-resaltado" : undefined}>
                <path d={d} fill="none" stroke="rgba(0,0,0,.2)" strokeWidth={9} transform="translate(1 2)" />
                <path d={d} fill="none" stroke={AISLACION[c.color]} strokeWidth={8} />
                {c.color === "verdeAmarillo" && <path d={d} fill="none" stroke="#f2c919" strokeWidth={8} strokeDasharray="8 8" />}
              </g>
            );
          });
        })}

        {puntos.map((q) => {
          const b = porBorne.get(q.id);
          const cables = b?.cables ?? [];
          const estado = cables.length === 0 ? "libre" : cables.some((c) => c.flojo) ? "flojo" : "ajustado";
          return (
            <g key={q.id}>
              {bornera ? (
                <Tornillo x={q.x} y={q.y} estado={estado} />
              ) : (
                // Capuchón: queda levantado, con el cobre a la vista, hasta que se ajusta.
                <g transform={estado === "ajustado" ? undefined : "translate(0 -10)"}>
                  {estado === "flojo" && <rect x={q.x - 5} y={q.y + 8} width={10} height={16} rx={3} fill="url(#d-cobre)" />}
                  <path
                    d={`M ${q.x - 15} ${q.y + 12} L ${q.x - 9} ${q.y - 18} Q ${q.x} ${q.y - 26} ${q.x + 9} ${q.y - 18} L ${q.x + 15} ${q.y + 12} Z`}
                    fill={estado === "libre" ? "#f3d9a4" : "#e8a33a"}
                    stroke="#a86a12"
                    strokeWidth={1.2}
                  />
                  {[-5, 0, 5].map((x) => (
                    <line key={x} x1={q.x + x * 0.7} y1={q.y - 14} x2={q.x + x * 1.6} y2={q.y + 8} stroke="rgba(120,70,10,.4)" strokeWidth={1.4} />
                  ))}
                </g>
              )}
              {b?.quemado && <ellipse cx={q.x} cy={q.y} rx={30} ry={30} fill="url(#d-hollin)" />}
            </g>
          );
        })}
      </svg>
      {puntos.map((q) => {
        const b = porBorne.get(q.id);
        if (!b) return null;
        return (
          <button
            key={q.id}
            type="button"
            className="d-zona"
            style={{ left: pct(q.x - 25, ANCHO), top: pct(q.y - 32, alto), width: pct(50, ANCHO), height: pct(60, alto) }}
            onClick={() => alClic(q.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => alSoltar(q.id, e)}
            aria-label={b.etiqueta}
            title={b.etiqueta}
          />
        );
      })}
    </div>
  );
}
