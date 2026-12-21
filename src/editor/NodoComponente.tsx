import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { DefinicionBorne } from "../modulos/tipos";
import { useEditor, type NodoRF } from "./contexto";

const POSICION: Record<DefinicionBorne["lado"], Position> = {
  arriba: Position.Top,
  abajo: Position.Bottom,
  izquierda: Position.Left,
  derecha: Position.Right,
};

/** Clase de color del borne según su nombre (L, N, PE). */
function claseBorne(b: DefinicionBorne): string {
  if (b.etiqueta === "PE") return "borne-tierra";
  if (b.etiqueta.startsWith("L")) return "borne-fase";
  if (b.etiqueta.startsWith("N")) return "borne-neutro";
  return "";
}

function NodoComponenteBase({ id, data, selected }: NodeProps<NodoRF>) {
  const ctx = useEditor();
  const { componente } = data;
  const def = ctx.definiciones[componente.tipo];
  if (!def) return <div className="nodo nodo-desconocido">?</div>;
  const resultado = ctx.resultado.componentes[id];
  const Vista = def.Vista;

  const porLado = (lado: DefinicionBorne["lado"]) => def.bornes.filter((b) => b.lado === lado);

  return (
    <div
      className={`nodo nodo-${componente.tipo} ${selected ? "seleccionado" : ""} ${porLado("arriba").length ? "con-arriba" : ""} ${porLado("abajo").length ? "con-abajo" : ""}`}
    >
      <div className="nodo-titulo">{def.nombre}</div>
      <div className="nodo-cuerpo">
        <Vista
          componente={componente}
          resultado={resultado}
          cambiarParametros={(c) => ctx.cambiarParametros(id, c)}
          accion={(a) => ctx.accion(id, a)}
        />
      </div>
      {(["arriba", "abajo", "izquierda", "derecha"] as const).map((lado) => {
        const bornes = porLado(lado);
        return bornes.map((b, i) => {
          const pct = `${((i + 1) / (bornes.length + 1)) * 100}%`;
          const vertical = lado === "arriba" || lado === "abajo";
          return (
            <Handle
              key={b.id}
              id={b.id}
              type="source"
              position={POSICION[lado]}
              className={`borne ${claseBorne(b)}`}
              style={vertical ? { left: pct } : { top: pct }}
              title={b.etiqueta}
            >
              <span className={`borne-etiqueta borne-etiqueta-${lado}`}>{b.etiqueta}</span>
            </Handle>
          );
        });
      })}
    </div>
  );
}

export const NodoComponente = memo(NodoComponenteBase);
