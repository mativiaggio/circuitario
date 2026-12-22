// Revisión de la instalación contra la AEA 90364-7-770: junta los controles y los ensayos en un informe.
import type { Escena } from "../../../../escena/tipos";
import { T } from "../../../../textos";
import type { Hallazgo, InformeRevision, LugarRevision, NivelHallazgo } from "../../../tipos";
import { ENSAYOS, sinNeutro } from "./ensayos";
import { modeloInstalacion } from "./modelo";
import { REGLAS } from "./reglas";

const R = T.electricidad.revision;
const ORDEN: NivelHallazgo[] = ["grave", "corregir", "recomendacion"];

function sinRepetir(lugares: LugarRevision[]): LugarRevision[] {
  return [...new Map(lugares.map((l) => [JSON.stringify(l), l])).values()];
}

export function revisar(escena: Escena): InformeRevision {
  const m = modeloInstalacion(escena);
  const vacio: InformeRevision = { hallazgos: [], correctos: [], sinRevisar: [], aclaracion: R.aclaracion };
  if (!m.hayRed) return { ...vacio, impedimento: R.sinRed };
  if (m.cargas.length === 0 && m.cortos.length === 0) return { ...vacio, impedimento: R.sinCircuitos };

  const hallazgos: Hallazgo[] = [];
  const correctos: string[] = [];
  for (const regla of [...REGLAS, ...ENSAYOS]) {
    if (!regla.aplica(m)) continue;
    const textos = R.reglas[regla.id];
    const defectos = regla.revisar(m);
    if (defectos.length === 0) {
      correctos.push(textos.bien);
      continue;
    }
    hallazgos.push({
      id: regla.id,
      nivel: regla.nivel,
      titulo: textos.titulo,
      detalles: defectos.map((d) => d.detalle),
      arreglo: textos.arreglo,
      ...(regla.clausula ? { referencia: `${R.norma}, ${regla.clausula}` } : {}),
      lugares: sinRepetir(defectos.flatMap((d) => d.lugares)),
    });
  }
  hallazgos.sort((a, b) => ORDEN.indexOf(a.nivel) - ORDEN.indexOf(b.nivel));

  const S = R.sinRevisar;
  const conFalla = m.escena.componentes.filter((c) => c.parametros.falla === true || Number(c.parametros.fugaMa ?? 0) > 0).length;
  const incompletas = sinNeutro(m).length;
  const sinRevisar = [
    ...(m.cargas.some((c) => c.tipo === "calefactorTrifasico") ? [S.trifasicas] : []),
    ...(m.sinConectar.length > 0 ? [S.desconectados(m.sinConectar.length)] : []),
    ...(incompletas > 0 ? [S.ensayo(incompletas)] : []),
    ...(conFalla > 0 ? [S.falla(conFalla)] : []),
    ...(m.escena.componentes.some((c) => c.tipo === "descargador") ? [S.descargador] : []),
    S.minimos, S.ubicacion, S.materiales, S.cortocircuito, S.retornos, S.motores,
  ];
  return { ...vacio, hallazgos, correctos, sinRevisar };
}

/** Parámetros que se tocan al usar la instalación: no cambian lo que dice el informe. */
const DE_USO = /(^|_)(cerrado|cerradoL2|cerradoL3|cerrada|cerrada1|cerrada2|posicion|nivel|abierta|sonido|celular|encendido)$/;

export function firma(escena: Escena): string {
  return JSON.stringify([
    escena.config.escalaMetrosPorPx,
    escena.componentes.map((c) => [c.id, c.tipo, c.x, c.y, Object.entries(c.parametros).filter(([k]) => !DE_USO.test(k)).sort(([a], [b]) => (a < b ? -1 : 1))]),
    escena.cables,
    escena.conductos ?? [],
  ]);
}
