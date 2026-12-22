import { memo } from "react";
import { BaseEdge, getSmoothStepPath, Position, useNodesStore, type EdgeProps } from "@xyflow/react";
import { BORNE_ENTRADA } from "../escena/tipos";
import { caminoRedondeado, puntosCable, SEPARACION_CABLES, type Reparto } from "./carriles";
import { COLOR_CABLE_HEX, GROSOR_CABLE, useEditor, type CableRF, type RutaDibujo } from "./contexto";

const SIN_REPARTO: Reparto = { abanicoDesde: 0, abanicoHasta: 0, carril: 0 };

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

/** Punto a `largo` px del asa, hacia afuera, corrido `lateral` px en el sentido del borde. */
function salida(x: number, y: number, p: Position, largo: number, lateral: number): [number, number] {
  const [dx, dy] = DIRECCION[p];
  return dy === 0 ? [x + dx * largo, y + lateral] : [x + lateral, y + dy * largo];
}

/**
 * Recorrido en ángulo con carriles: sale del asa, se corre a su lugar del abanico, hace el tramo
 * del medio por su carril y vuelve al asa de destino. Así los cables paralelos no se pisan.
 */
function caminoConCarril(
  sx: number, sy: number, sp: Position, tx: number, ty: number, tp: Position, r: Reparto,
): string {
  const LARGO = 16;
  const [ax, ay] = salida(sx, sy, sp, LARGO, r.abanicoDesde);
  const [bx, by] = salida(tx, ty, tp, LARGO, r.abanicoHasta);
  const puntos = puntosCable([ax, ay], DIRECCION[sp], [bx, by], DIRECCION[tp], r.carril);
  if (puntos) return caminoRedondeado([[sx, sy], ...puntos, [tx, ty]], 8);
  // Un asa vertical y otra al costado: el recorrido en ángulo de React Flow alcanza.
  const vertical = DIRECCION[sp][1] !== 0;
  const corrimiento = r.carril * SEPARACION_CABLES;
  const [medio] = getSmoothStepPath({
    sourceX: ax,
    sourceY: ay,
    targetX: bx,
    targetY: by,
    sourcePosition: sp,
    targetPosition: tp,
    borderRadius: 8,
    offset: 6,
    ...(vertical ? { centerY: (ay + by) / 2 + corrimiento } : { centerX: (ax + bx) / 2 + corrimiento }),
  });
  return `M ${sx} ${sy} L ${ax} ${ay} ${medio.replace(/^M/, "L")} L ${tx} ${ty}`;
}

/** Centros de los componentes por los que pasa la ruta, como "x,y;x,y" (así no redibuja de más). */
function useCentros(ids: string[] | undefined): string {
  return useNodesStore((s) =>
    (ids ?? [])
      .map((id) => {
        const n = s.nodeLookup.get(id);
        const p = n?.internals.positionAbsolute;
        return p ? `${p.x + (n.measured.width ?? 0) / 2},${p.y + (n.measured.height ?? 0) / 2}` : "";
      })
      .join(";"),
  );
}

/** Por adentro de los caños: del borne al centro del componente y de ahí por el eje de cada tramo, corrido. */
function caminoPorConductos(origen: [number, number], destino: [number, number], centros: [number, number][], ruta: RutaDibujo): string {
  const puntos: [number, number][] = [origen];
  for (let i = 0; i + 1 < centros.length; i++) {
    const [ax, ay] = centros[i];
    const [bx, by] = centros[i + 1];
    const largo = Math.hypot(bx - ax, by - ay) || 1;
    const c = ruta.corrimientos[i] ?? 0;
    const nx = (-(by - ay) / largo) * c;
    const ny = ((bx - ax) / largo) * c;
    puntos.push([ax + nx, ay + ny], [bx + nx, by + ny]);
  }
  puntos.push(destino);
  return `M ${puntos.map(([x, y]) => `${x} ${y}`).join(" L ")}`;
}

function CableEdgeBase(props: EdgeProps<CableRF>) {
  const { id, source, target, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected } = props;
  const ctx = useEditor();
  const ruta = data?.ruta;
  const textoCentros = useCentros(ruta?.paradas);
  const centros = textoCentros.split(";").map((t) => t.split(",").map(Number) as [number, number]);
  const porConductos = !!ruta && !textoCentros.split(";").includes("");
  const path = porConductos
    ? caminoPorConductos([sourceX, sourceY], [targetX, targetY], centros, ruta)
    : source === target
      ? caminoPuente(sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition)
      : caminoConCarril(sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, data?.reparto ?? SIN_REPARTO);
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
      <BaseEdge id={id} path={path} interactionWidth={porConductos ? 5 : 16} style={{ stroke: color, strokeWidth: grosor, strokeLinejoin: "round", ...trazo }} />
      {cable?.color === "verdeAmarillo" && (
        <path d={path} fill="none" stroke="#facc15" strokeWidth={grosor} strokeDasharray="6 6" pointerEvents="none" />
      )}
      {activo && <path d={path} className="cable-corriente" fill="none" strokeWidth={Math.max(1.5, grosor / 2)} pointerEvents="none" />}
    </>
  );
}

export const CableEdge = memo(CableEdgeBase);
