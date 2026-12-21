// Frente del tablero: gabinete con rieles DIN de 12 módulos. Cada aparato se dibuja con su propia
// vista (palanca, botón de prueba, display) y ocupa su ancho real; los lugares libres tienen un "+".
import { useRef, useState } from "react";
import { T } from "../../../textos";
import type { ValorParametro } from "../../../escena/tipos";
import type { VistaProps } from "../../tipos";
import type { ModuloPuesto } from "../motor/contenedores";
import { SEPARADOR_SUB } from "../motor/contenedores";
import {
  ANCHO_APARATO,
  APARATOS_TABLERO,
  aparatosTablero,
  COLUMNAS_TABLERO,
  filasDe,
  lugarLibre,
  lugarTablero,
  modulosTablero,
  nombreAparato,
  type AparatoTablero,
  type AparatoUbicado,
} from "../motor/tablero";
import type { ResultadoComponente } from "../motor/tipos";
import { Selector, type OpcionSelector } from "./Selector";
import { VISTAS } from "./vistas";

type Props = VistaProps<ResultadoComponente>;
const E = T.electricidad;
const TB = E.tablero;

type Eleccion = AparatoTablero | "sacar";

/** Lo que entra a partir de un lugar; si ya hay un aparato, también se puede sacar. */
function opciones(libres: number, actual: AparatoTablero | null): OpcionSelector<Eleccion>[] {
  const lista: OpcionSelector<Eleccion>[] = APARATOS_TABLERO.filter((a) => a !== actual && ANCHO_APARATO[a] <= libres).map((a) => ({
    valor: a,
    etiqueta: nombreAparato(a),
    mini: `v-tb-mini-${a}`,
    detalle: TB.modulos(ANCHO_APARATO[a]),
  }));
  if (actual) lista.push({ valor: "sacar", etiqueta: TB.sacar, mini: "v-cj-mini-vacio" });
  return lista;
}

/** Las props de la vista de un aparato, traducidas a parámetros y acciones del tablero. */
function propsAparato(p: Props, m: ModuloPuesto): Props {
  return {
    componente: { id: `${p.componente.id}${SEPARADOR_SUB}${m.lugar}`, tipo: m.tipo, x: 0, y: 0, parametros: m.parametros },
    resultado: p.resultado?.modulos?.[m.lugar] as Props["resultado"],
    cambiarParametros: (cambios: Record<string, ValorParametro>) =>
      p.cambiarParametros(Object.fromEntries(Object.entries(cambios).map(([k, v]) => [`${m.lugar}_${k}`, v]))),
    accion: (nombre: string) => p.accion(`${nombre}@${m.lugar}`),
  };
}

function Barra({ tierra }: { tierra: boolean }) {
  return (
    <div className={`v-tb-barra ${tierra ? "tierra" : "neutro"}`} aria-hidden>
      <span className="v-tb-barra-rotulo">{tierra ? "⏚" : "N"}</span>
      <div className="v-tb-barra-tornillos">
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
    </div>
  );
}

function Aparato({ p, u, m, n }: { p: Props; u: AparatoUbicado; m: ModuloPuesto; n: number }) {
  if (u.aparato === "barraNeutro" || u.aparato === "barraTierra") return <Barra tierra={u.aparato === "barraTierra"} />;
  const Vista = VISTAS[m.tipo as keyof typeof VISTAS];
  return (
    <div className="v-tb-vista" title={`${TB.aparato} ${n} · ${nombreAparato(u.aparato)}`}>
      <Vista {...propsAparato(p, m)} />
    </div>
  );
}

export function VistaTablero(p: Props) {
  const filas = filasDe(p.componente);
  const ubicados = aparatosTablero(p.componente);
  const modulos = modulosTablero(p.componente);
  const [abierto, setAbierto] = useState<string | null>(null);
  const cerrar = useRef(() => setAbierto(null)).current;

  const poner = (fila: number, columna: number, eleccion: Eleccion) => {
    const lugar = lugarTablero(fila, columna);
    if (eleccion === "sacar") {
      // Saca el aparato y sus ajustes.
      const cambios: Record<string, ValorParametro> = { [lugar]: "" };
      for (const k of Object.keys(p.componente.parametros)) if (k.startsWith(`${lugar}_`)) cambios[k] = "";
      p.cambiarParametros(cambios);
    } else {
      p.cambiarParametros({ [lugar]: eleccion });
    }
    setAbierto(null);
  };

  const menu = (fila: number, columna: number, actual: AparatoTablero | null, libres: number) =>
    abierto === lugarTablero(fila, columna) && (
      <Selector opciones={opciones(libres, actual)} cerrar={cerrar} elegir={(e) => poner(fila, columna, e)} />
    );

  return (
    <div className="v-tb" style={{ ["--columnas" as string]: COLUMNAS_TABLERO }}>
      <div className="v-tb-tornillo arriba" aria-hidden />
      {Array.from({ length: filas }, (_, f) => {
        const fila = f + 1;
        const enFila = ubicados.map((u, i) => ({ u, m: modulos[i], n: i + 1 })).filter((x) => x.u.fila === fila);
        const ocupadas = new Set(enFila.flatMap(({ u }) => Array.from({ length: u.ancho }, (_, k) => u.columna + k)));
        return (
          <div key={fila} className="v-tb-fila" role="group" aria-label={`${TB.fila} ${fila}`}>
            <div className="v-tb-riel" aria-hidden />
            {Array.from({ length: COLUMNAS_TABLERO }, (_, c) => c + 1)
              .filter((columna) => !ocupadas.has(columna))
              .map((columna) => {
                const lugar = lugarTablero(fila, columna);
                const libres = lugarLibre(p.componente, fila, columna);
                const entra = APARATOS_TABLERO.some((a) => ANCHO_APARATO[a] <= libres);
                return (
                  <div key={lugar} className="v-tb-lugar" style={{ gridColumn: `${columna} / span 1` }}>
                    <button
                      type="button"
                      className="nodrag v-tb-elegir"
                      disabled={!entra}
                      onClick={() => setAbierto(abierto === lugar ? null : lugar)}
                      aria-haspopup="menu"
                      aria-expanded={abierto === lugar}
                      aria-label={TB.elegir(fila, columna)}
                      title={entra ? TB.elegir(fila, columna) : TB.noEntra}
                    >
                      +
                    </button>
                    {menu(fila, columna, null, libres)}
                  </div>
                );
              })}
            {enFila.map(({ u, m, n }) => (
              <div
                key={m.lugar}
                className={`v-tb-aparato v-tb-${u.aparato}`}
                style={{ gridColumn: `${u.columna} / span ${u.ancho}` }}
              >
                <Aparato p={p} u={u} m={m} n={n} />
                <span className="v-tb-numero" aria-hidden>{n}</span>
                <button
                  type="button"
                  className="nodrag v-cj-cambiar v-tb-cambiar"
                  onClick={() => setAbierto(abierto === m.lugar ? null : m.lugar)}
                  aria-haspopup="menu"
                  aria-expanded={abierto === m.lugar}
                  aria-label={`${TB.aparato} ${n}, ${nombreAparato(u.aparato)}: ${TB.cambiar}`}
                  title={TB.cambiar}
                >
                  ⋯
                </button>
                {menu(fila, u.columna, u.aparato, lugarLibre({ ...p.componente, parametros: { ...p.componente.parametros, [m.lugar]: "" } }, fila, u.columna))}
              </div>
            ))}
          </div>
        );
      })}
      <div className="v-tb-tornillo abajo" aria-hidden />
    </div>
  );
}
