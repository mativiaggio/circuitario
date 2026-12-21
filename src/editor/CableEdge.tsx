import { memo } from "react";
import { BaseEdge, getSmoothStepPath, type EdgeProps } from "@xyflow/react";
import { COLOR_CABLE_HEX, GROSOR_CABLE, useEditor, type CableRF } from "./contexto";

function CableEdgeBase(props: EdgeProps<CableRF>) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected } = props;
  const ctx = useEditor();
  const [path] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 8,
    offset: 14,
  });
  const cable = data?.cable;
  const color = COLOR_CABLE_HEX[cable?.color ?? "marron"];
  const grosor = GROSOR_CABLE[cable?.seccionMm2 ?? 2.5] ?? 3;
  const activo = ctx.mostrarCorriente && ctx.resultado.cables[id]?.activo;

  return (
    <>
      {selected && (
        <path d={path} fill="none" stroke="#3b82f6" strokeOpacity={0.35} strokeWidth={grosor + 8} strokeLinecap="round" />
      )}
      <BaseEdge id={id} path={path} interactionWidth={16} style={{ stroke: color, strokeWidth: grosor }} />
      {cable?.color === "verdeAmarillo" && (
        <path d={path} fill="none" stroke="#facc15" strokeWidth={grosor} strokeDasharray="6 6" pointerEvents="none" />
      )}
      {activo && <path d={path} className="cable-corriente" fill="none" strokeWidth={Math.max(1.5, grosor / 2)} pointerEvents="none" />}
    </>
  );
}

export const CableEdge = memo(CableEdgeBase);
