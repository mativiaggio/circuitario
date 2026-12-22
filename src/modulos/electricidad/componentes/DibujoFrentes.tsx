// Frentes de los aparatos de riel en el interior del tablero: lo que se ve entre los bornes de
// arriba y los de abajo, en una franja de 90 unidades de alto.
import type { ValorParametro } from "../../../escena/tipos";
import { fmtTiempo } from "../motor/paso";
import type { ResultadoComponente } from "../motor/tipos";

interface Props {
  tipo: string;
  parametros: Record<string, ValorParametro>;
  resultado?: ResultadoComponente;
  x: number;
  /** Centro vertical de la franja. */
  cy: number;
  ancho: number;
}

/** Los cuatro contactos del contactor: el puente baja y une los dos extremos al cerrar. */
function FrenteContactor({ resultado, x, cy, ancho }: Props) {
  const cerrado = !!resultado?.accionado;
  const paso = ancho / 6;
  return (
    <g>
      <rect x={x + 12} y={cy - 44} width={ancho - 24} height={88} rx={5} fill="#dfe5ec" stroke="#b9c2cc" />
      <rect x={x + paso - 12} y={cy - 20} width={24} height={40} rx={3} fill={cerrado ? "#d97706" : "#9a6a3a"} stroke="#6b4a26" />
      {[-12, -4, 4, 12].map((d) => (
        <line key={d} x1={x + paso - 12} x2={x + paso + 12} y1={cy + d} y2={cy + d} stroke="#6b4a26" />
      ))}
      <line x1={x + paso + 12} x2={x + ancho - 20} y1={cy} y2={cy} stroke="#64748b" strokeDasharray="4 3" />
      {[2, 3, 4, 5].map((k) => {
        const cx = x + paso * k;
        return (
          <g key={k} stroke="#334155" strokeWidth={3} strokeLinecap="round">
            <line x1={cx} x2={cx} y1={cy - 40} y2={cy - 14} />
            <line x1={cx} x2={cx} y1={cy + 14} y2={cy + 40} />
            <line x1={cx} y1={cy + 14} x2={cerrado ? cx : cx - 11} y2={cy - 14} stroke={cerrado ? "#d63a2f" : "#334155"} />
          </g>
        );
      })}
    </g>
  );
}

function FrenteEscalera({ parametros, resultado, x, cy, ancho }: Props) {
  const minutos = Math.min(10, Math.max(1, Number(parametros.minutos) || 3));
  const cx = x + ancho / 2;
  return (
    <g>
      <circle cx={cx} cy={cy - 12} r={22} fill="#eef0ee" stroke="#b9bcb8" strokeWidth={2} />
      <line x1={cx} y1={cy - 12} x2={cx} y2={cy - 30} stroke="#2a56a8" strokeWidth={4} strokeLinecap="round" transform={`rotate(${-135 + ((minutos - 1) / 9) * 270} ${cx} ${cy - 12})`} />
      <circle cx={cx - 28} cy={cy + 27} r={5} fill={resultado?.accionado ? "#22c55e" : "#94a3b8"} />
      <text x={cx + 6} y={cy + 32} textAnchor="middle" className="d-corto">
        {resultado?.accionado ? fmtTiempo(resultado.restante ?? 0) : `${minutos} min`}
      </text>
    </g>
  );
}

function FrenteMedidor({ resultado, x, cy, ancho }: Props) {
  return (
    <g>
      <rect x={x + 20} y={cy - 28} width={ancho - 40} height={38} rx={4} fill="#c9d8bf" stroke="#7d8b74" />
      <text x={x + ancho - 28} y={cy - 2} textAnchor="end" className="d-visor">
        {(resultado?.energia ?? 0).toFixed(3).replace(".", ",").padStart(7, "0")}
      </text>
      <text x={x + ancho / 2} y={cy + 32} textAnchor="middle" className="d-corto">kWh</text>
    </g>
  );
}

function FrenteDescargador({ resultado, x, cy, ancho }: Props) {
  const mitad = ancho / 2;
  return (
    <g>
      {[0, 1].map((k) => (
        <g key={k}>
          <rect x={x + 14 + k * (mitad - 6)} y={cy - 42} width={mitad - 22} height={84} rx={5} fill="#8f98a3" stroke="#5f6873" />
          <rect x={x + mitad / 2 - 9 + k * (mitad - 6)} y={cy - 28} width={24} height={16} rx={2} fill={resultado?.agotado ? "#dc2626" : "#22c55e"} stroke="#334155" />
          <text x={x + mitad / 2 + 3 + k * (mitad - 6)} y={cy + 20} textAnchor="middle" className="d-numero">{k === 0 ? "L" : "N"}</text>
        </g>
      ))}
    </g>
  );
}

export function FrenteInterior(p: Props) {
  switch (p.tipo) {
    case "contactor":
      return <FrenteContactor {...p} />;
    case "automaticoEscalera":
      return <FrenteEscalera {...p} />;
    case "medidorRiel":
      return <FrenteMedidor {...p} />;
    case "descargador":
      return <FrenteDescargador {...p} />;
  }
  // Protector de tensión: el rango en el que deja pasar.
  return (
    <g>
      <rect x={p.x + 14} y={p.cy - 20} width={p.ancho - 28} height={40} rx={4} fill="#eef0ee" stroke="#dadcd8" />
      <text x={p.x + p.ancho / 2} y={p.cy + 6} textAnchor="middle" className="d-corto">
        {`${String(p.parametros.baja ?? 180)}–${String(p.parametros.alta ?? 245)} V`}
      </text>
    </g>
  );
}
