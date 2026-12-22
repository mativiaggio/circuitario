// Conducto (caño) entre dos componentes: un tubo translúcido, para ver los cables que lleva adentro.
import { memo } from "react";
import { BaseEdge, EdgeLabelRenderer, useInternalNode, type EdgeProps } from "@xyflow/react";
import { useEditor, type ConductoRF } from "./contexto";

/** Parte del recorrido (0 a 1) que tapa un componente de ese tamaño, saliendo desde su centro. */
function tapado(medida: { width?: number; height?: number } | undefined, dx: number, dy: number): number {
  const enX = dx === 0 ? 1 : (medida?.width ?? 0) / 2 / Math.abs(dx);
  const enY = dy === 0 ? 1 : (medida?.height ?? 0) / 2 / Math.abs(dy);
  return Math.min(1, enX, enY);
}

function ConductoEdgeBase({ id, source, target, sourceX, sourceY, targetX, targetY, data, selected }: EdgeProps<ConductoRF>) {
  const ctx = useEditor();
  const ancho = data?.ancho ?? 14;
  const r = ctx.resultado.conductos?.[id];
  const conAviso = !!r?.avisos?.length;
  // El rótulo va en el medio de lo que se ve, no del total: los componentes tapan las puntas.
  const dx = targetX - sourceX;
  const dy = targetY - sourceY;
  const desde = tapado(useInternalNode(source)?.measured, dx, dy);
  const hasta = 1 - tapado(useInternalNode(target)?.measured, dx, dy);
  const medio = (desde + hasta) / 2;
  const path = `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
  return (
    <>
      <path d={path} className={`conducto-borde ${selected ? "elegido" : ""} ${conAviso ? "con-aviso" : ""}`} strokeWidth={ancho + 3} fill="none" />
      <BaseEdge id={id} path={path} interactionWidth={ancho + 8} className="conducto-tubo" style={{ strokeWidth: ancho }} />
      {r && (
        <EdgeLabelRenderer>
          <div
            className={`conducto-rotulo ${selected ? "elegido" : ""} ${conAviso ? "con-aviso" : ""}`}
            style={{ transform: `translate(-50%, -50%) translate(${sourceX + dx * medio}px, ${sourceY + dy * medio}px)` }}
            title={r.avisos?.join("\n")}
          >
            {conAviso && "⚠ "}
            {r.rotulo}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const ConductoEdge = memo(ConductoEdgeBase);
