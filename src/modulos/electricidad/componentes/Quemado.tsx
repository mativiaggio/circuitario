// Artefacto quemado: se ve chamuscado y un botón lo cambia por uno nuevo.
import type { ComponentType } from "react";
import { T } from "../../../textos";
import type { VistaProps } from "../../tipos";
import type { ResultadoComponente } from "../motor/tipos";

type Props = VistaProps<ResultadoComponente>;
const Q = T.electricidad.quemado;

export function conQuemado(Vista: ComponentType<Props>): ComponentType<Props> {
  return function Quemable(p: Props) {
    const quemado = !!p.resultado?.quemado;
    return (
      <div className={`v-quemable ${quemado ? "quemado" : ""}`}>
        <div className="v-quemable-vista">
          <Vista {...p} />
        </div>
        {quemado && (
          <button type="button" className="nodrag v-reponer" onClick={() => p.accion("reponer")}>
            ↻ {Q.cambiar}
          </button>
        )}
      </div>
    );
  };
}
