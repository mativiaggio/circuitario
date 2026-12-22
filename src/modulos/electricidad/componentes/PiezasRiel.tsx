// Piezas que comparten los aparatos de riel DIN: palanca, bornes, indicador y avisos.
import { T } from "../../../textos";
import type { VistaProps } from "../../tipos";
import type { ResultadoComponente } from "../motor/tipos";

type Props = VistaProps<ResultadoComponente>;
const E = T.electricidad;

export function estadoProteccion(p: Props) {
  const cerrado = p.componente.parametros.cerrado !== false;
  const disparado = !!p.resultado?.disparado;
  return { cerrado: cerrado && !disparado, disparado };
}

/** Palanca azul del módulo, con un mango por polo: arriba I·ON, abajo O·OFF. Disparada queda abajo con borde rojo. */
export function Palanca({ p, mangos = 1 }: { p: Props; mangos?: number }) {
  const { cerrado, disparado } = estadoProteccion(p);
  const alClic = () => {
    if (disparado) p.accion("rearmar");
    else p.cambiarParametros({ cerrado: !cerrado });
  };
  const titulo = disparado ? E.rearmar : cerrado ? E.cerrado : E.abierto;
  return (
    <button
      type="button"
      className={`nodrag v-palanca ${cerrado ? "arriba" : "abajo"} ${disparado ? "disparada" : ""}`}
      style={{ width: `calc(var(--polo, 38px) * ${mangos})` }}
      onClick={alClic}
      aria-label={`${E.accionPalanca}: ${titulo}`}
      title={disparado ? E.rearmar : E.accionPalanca}
      aria-pressed={cerrado}
    >
      <span className="v-palanca-mango">
        {Array.from({ length: mangos }, (_, i) => (
          <span key={i}>{cerrado ? "I·ON" : "O·OFF"}</span>
        ))}
      </span>
    </button>
  );
}

export function Disparo({ p }: { p: Props }) {
  if (!p.resultado?.disparado) return null;
  return <div className="v-disparo">⚠ {E.causas[p.resultado.causa ?? ""] ?? E.disparado}</div>;
}

/** Fila de bornes (aro azul con tornillo). Chicos, con la marca abajo, cuando no entran de otra forma. */
export function Bornes({ marcas, chicos }: { marcas: string[]; chicos?: boolean }) {
  return (
    <div className={`v-din-bornes ${chicos ? "chicos" : ""}`} aria-hidden>
      {marcas.map((m, i) => (
        <span key={i} className="v-din-borne">
          <span className="v-din-marca">{m}</span>
        </span>
      ))}
    </div>
  );
}

export function Indicador({ p }: { p: Props }) {
  // Rojo: contactos cerrados. Verde: abiertos.
  return <span className={`v-din-indicador ${estadoProteccion(p).cerrado ? "on" : ""}`} aria-hidden />;
}

/** Avance hacia el disparo térmico, mientras hay sobrecarga. */
export function Progreso({ p }: { p: Props }) {
  const progreso = p.resultado?.progresoTermico ?? 0;
  if (progreso <= 0 || p.resultado?.disparado) return null;
  return (
    <div className="v-progreso" role="progressbar" aria-valuenow={Math.round(progreso * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${Math.min(100, progreso * 100)}%` }} />
    </div>
  );
}
