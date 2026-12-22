// Frente de la caja con bastidor: placa blanca con sus módulos. Las teclas se accionan con un clic.
// La caja se coloca con tapas ciegas; un clic en cada lugar elige qué módulo poner.
import { useRef, useState } from "react";
import { T } from "../../../textos";
import type { VistaProps } from "../../tipos";
import { lugaresDe, moduloEn, type ModuloCaja } from "../motor/cajas";
import { Dimmer, Pulsador, Tecla, TeclaDoble, Toma, TomaUsb } from "./ModulosCaja";
import type { ResultadoComponente } from "../motor/tipos";
import { Selector, type OpcionSelector } from "./Selector";

type Props = VistaProps<ResultadoComponente>;
const E = T.electricidad;

// Primero las teclas, después las tomas, como en el catálogo de un fabricante.
const OPCIONES: ModuloCaja[] = ["punto", "combinacion", "cruce", "doble", "dimmer", "pulsador", "toma", "schuko", "toma20", "usb"];

function opcionesPara(actual: ModuloCaja): OpcionSelector<ModuloCaja>[] {
  const lista = actual === "vacio" ? OPCIONES : [...OPCIONES.filter((m) => m !== actual), "vacio" as const];
  return lista.map((m) => ({
    valor: m,
    etiqueta: m === "vacio" ? E.caja.sacar : E.modulosCaja[m],
    detalle: m === "vacio" ? undefined : E.detallesCaja[m],
    mini: `v-cj-mini-${m}`,
  }));
}

export function VistaCaja(p: Props) {
  const total = lugaresDe(p.componente);
  const [abierto, setAbierto] = useState<number | null>(null);
  const cerrar = useRef(() => setAbierto(null)).current;
  return (
    <div className={`v-cj ${total > 3 ? "cuadrada" : ""}`}>
      {Array.from({ length: total }, (_, i) => {
        const n = i + 1;
        const m = moduloEn(p.componente, n);
        return (
          <div key={n} className={`v-cj-lugar v-cj-${m}`}>
            {m === "vacio" && (
              <button
                type="button"
                className="nodrag v-cj-elegir"
                onClick={() => setAbierto(abierto === n ? null : n)}
                aria-haspopup="menu"
                aria-expanded={abierto === n}
                aria-label={`${E.lugar} ${n}, ${E.modulosCaja.vacio}: ${E.caja.elegirModulo}`}
                title={E.caja.elegirModulo}
              >
                +
              </button>
            )}
            {(m === "punto" || m === "combinacion" || m === "cruce") && <Tecla p={p} n={n} modulo={m} />}
            {m === "doble" && <TeclaDoble p={p} n={n} />}
            {m === "pulsador" && <Pulsador p={p} n={n} />}
            {m === "dimmer" && <Dimmer p={p} n={n} />}
            {(m === "toma" || m === "schuko" || m === "toma20") && <Toma p={p} n={n} modulo={m} />}
            {m === "usb" && <TomaUsb p={p} n={n} />}
            {p.resultado?.modulos?.[`m${n}`]?.quemado && (
              <button
                type="button"
                className="nodrag v-cj-quemado"
                onClick={() => p.accion(`reponer@m${n}`)}
                aria-label={`${E.lugar} ${n}: ${E.quemado.estado}. ${E.quemado.cambiar}`}
                title={E.quemado.cambiar}
              >
                {E.quemado.estado} ↻
              </button>
            )}
            {m !== "vacio" && (
              <button
                type="button"
                className="nodrag v-cj-cambiar"
                onClick={() => setAbierto(abierto === n ? null : n)}
                aria-haspopup="menu"
                aria-expanded={abierto === n}
                aria-label={`${E.lugar} ${n}: ${E.caja.cambiarModulo}`}
                title={E.caja.cambiarModulo}
              >
                ⋯
              </button>
            )}
            {abierto === n && (
              <Selector
                opciones={opcionesPara(m)}
                cerrar={cerrar}
                elegir={(nuevo) => {
                  // Los ajustes del módulo anterior los borra la caja (ajustarCambios).
                  p.cambiarParametros({ [`m${n}`]: nuevo });
                  setAbierto(null);
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
