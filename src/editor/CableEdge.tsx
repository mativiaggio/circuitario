import { memo } from "react";
import { BaseEdge, getSmoothStepPath, Position, type EdgeProps } from "@xyflow/react";
import { BORNE_ENTRADA } from "../escena/tipos";
import { COLOR_CABLE_HEX, GROSOR_CABLE, useEditor, type CableRF } from "./contexto";

const DIRECCION: Record<Position, [number, number]> = {
  [Position.Top]: [0, -1],
  [Position.Bottom]: [0, 1],
  [Position.Left]: [-1, 0],
  [Position.Right]: [1, 0],
};

/**
 * Puente: cable entre dos bornes del mismo componente. Un recorrido en ángulo
 * pasaría por debajo del nodo y no se vería, así que se dibuja como un lazo que
 * sale de cada borne hacia afuera y rodea el componente por arriba (bornes a los
 * costados) o por la izquierda (bornes arriba y abajo).
 */
function caminoPuente(sx: number, sy: number, sp: Position, tx: number, ty: number, tp: Position): string {
  const [sdx, sdy] = DIRECCION[sp];
  const [tdx, tdy] = DIRECCION[tp];
  const lateral = sdy === 0 && tdy === 0;
  const [bx, by] = lateral ? [0, -70] : [-110, 0];
  const salida = 45;
  if (sp === tp) {
    // Las dos puntas en el mismo borne (por ejemplo, el de entrada): un rulo chico.
    return `M ${sx} ${sy} C ${sx + sdx * 50 - 30} ${sy + sdy * 50}, ${tx + tdx * 50 + 30} ${ty + tdy * 50}, ${tx} ${ty}`;
  }
  const c1 = [sx + sdx * salida + bx, sy + sdy * salida + by];
  const c2 = [tx + tdx * salida + bx, ty + tdy * salida + by];
  return `M ${sx} ${sy} C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${tx} ${ty}`;
}

function CableEdgeBase(props: EdgeProps<CableRF>) {
  const { id, source, target, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected } = props;
  const ctx = useEditor();
  const path =
    source === target
      ? caminoPuente(sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition)
      : getSmoothStepPath({
          sourceX,
          sourceY,
          targetX,
          targetY,
          sourcePosition,
          targetPosition,
          borderRadius: 8,
          offset: 14,
        })[0];
  const cable = data?.cable;
  const color = COLOR_CABLE_HEX[cable?.color ?? "marron"];
  const grosor = GROSOR_CABLE[cable?.seccionMm2 ?? 2.5] ?? 3;
  const activo = ctx.mostrarCorriente && ctx.resultado.cables[id]?.activo;
  const suelto = cable?.desde.borne === BORNE_ENTRADA || cable?.hasta.borne === BORNE_ENTRADA;
  const trazo = suelto ? { strokeDasharray: "4 4", opacity: 0.7 } : {};

  return (
    <>
      {selected && (
        <path d={path} fill="none" stroke="#3b82f6" strokeOpacity={0.35} strokeWidth={grosor + 8} strokeLinecap="round" />
      )}
      <BaseEdge id={id} path={path} interactionWidth={16} style={{ stroke: color, strokeWidth: grosor, ...trazo }} />
      {cable?.color === "verdeAmarillo" && (
        <path d={path} fill="none" stroke="#facc15" strokeWidth={grosor} strokeDasharray="6 6" pointerEvents="none" />
      )}
      {activo && <path d={path} className="cable-corriente" fill="none" strokeWidth={Math.max(1.5, grosor / 2)} pointerEvents="none" />}
    </>
  );
}

export const CableEdge = memo(CableEdgeBase);
