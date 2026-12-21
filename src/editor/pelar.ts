// Pinza pelacable: saca la aislación de un cable en un punto. El cable queda en dos tramos
// unidos en un componente "punto en cable" (lo define el módulo), donde se pueden empalmar otros.
import type { Escena } from "../escena/tipos";
import type { PuntoEnCable } from "../modulos/tipos";

export function pelarCable(
  escena: Escena,
  cableId: string,
  donde: { x: number; y: number },
  punto: PuntoEnCable,
  ids: { punto: string; cable: string },
): Escena {
  const cable = escena.cables.find((c) => c.id === cableId);
  if (!cable) return escena;
  const borne = { componenteId: ids.punto, borne: punto.borne };
  const componente = {
    id: ids.punto,
    tipo: punto.tipo,
    x: Math.round(donde.x - punto.ancho / 2),
    y: Math.round(donde.y - punto.alto / 2),
    parametros: {},
  };
  const cables = escena.cables.flatMap((c) =>
    c.id !== cableId
      ? [c]
      : [
          { ...c, hasta: { ...borne } },
          { ...c, id: ids.cable, desde: { ...borne }, hasta: c.hasta },
        ],
  );
  return { ...escena, componentes: [...escena.componentes, componente], cables };
}
