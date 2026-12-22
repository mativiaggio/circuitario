import {
  COLORES_CABLE,
  SECCIONES_CABLE,
  type Cable,
  type Componente,
  type Conducto,
  type Escena,
  type ExtremoCable,
} from "./tipos";

export type ResultadoCarga = { ok: true; escena: Escena } | { ok: false; error: string };

export function serializar(escena: Escena): string {
  return JSON.stringify(escena, null, 2);
}

function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function esNumero(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** null si son válidos; si no, el detalle para el mensaje. */
function errorParametros(v: unknown): string | null {
  if (!esObjeto(v)) return " o le faltan";
  const malo = Object.entries(v).find(([, p]) => !["number", "string", "boolean"].includes(typeof p));
  return malo ? ` ("${malo[0]}")` : null;
}

function validarComponente(v: unknown, i: number): Componente | string {
  if (!esObjeto(v)) return `El componente ${i + 1} no es válido.`;
  const { id, tipo, x, y, parametros } = v;
  if (typeof id !== "string" || id === "") return `El componente ${i + 1} no tiene id.`;
  if (typeof tipo !== "string") return `El componente ${id} no tiene tipo.`;
  if (!esNumero(x) || !esNumero(y)) return `El componente ${id} tiene una posición inválida.`;
  const error = errorParametros(parametros);
  if (error) return `El componente ${id} tiene parámetros inválidos${error}.`;
  return { id, tipo, x, y, parametros: parametros as Componente["parametros"] };
}

function validarExtremo(v: unknown): ExtremoCable | null {
  if (!esObjeto(v)) return null;
  if (typeof v.componenteId !== "string" || typeof v.borne !== "string") return null;
  if (v.flojo !== undefined && typeof v.flojo !== "boolean") return null;
  const extremo: ExtremoCable = { componenteId: v.componenteId, borne: v.borne };
  if (v.flojo === true) extremo.flojo = true;
  return extremo;
}

function validarCable(v: unknown, i: number, ids: Set<string>): Cable | string {
  if (!esObjeto(v)) return `El cable ${i + 1} no es válido.`;
  const desde = validarExtremo(v.desde);
  const hasta = validarExtremo(v.hasta);
  if (typeof v.id !== "string" || !desde || !hasta) return `El cable ${i + 1} no es válido.`;
  if (!ids.has(desde.componenteId) || !ids.has(hasta.componenteId)) {
    return `El cable ${v.id} conecta un componente que no existe.`;
  }
  if (!COLORES_CABLE.includes(v.color as never)) return `El cable ${v.id} tiene un color inválido.`;
  if (!SECCIONES_CABLE.includes(v.seccionMm2 as never)) {
    return `El cable ${v.id} tiene una sección inválida.`;
  }
  const cable: Cable = { id: v.id, desde, hasta, color: v.color as Cable["color"], seccionMm2: v.seccionMm2 as Cable["seccionMm2"] };
  if (v.ruta !== undefined) {
    if (!Array.isArray(v.ruta) || !v.ruta.every((x) => typeof x === "string")) return `El cable ${v.id} tiene un recorrido inválido.`;
    cable.ruta = v.ruta;
  }
  return cable;
}

function validarConducto(v: unknown, i: number, ids: Set<string>): Conducto | string {
  if (!esObjeto(v) || typeof v.id !== "string" || v.id === "") return `El caño ${i + 1} no es válido.`;
  const { id, desde, hasta, parametros } = v;
  if (typeof desde !== "string" || typeof hasta !== "string" || desde === hasta || !ids.has(desde) || !ids.has(hasta)) {
    return `El caño ${id} no une dos componentes de la escena.`;
  }
  const error = errorParametros(parametros);
  if (error) return `El caño ${id} tiene parámetros inválidos.`;
  return { id, desde, hasta, parametros: parametros as Conducto["parametros"] };
}

export function validarEscena(datos: unknown): ResultadoCarga {
  if (!esObjeto(datos)) return { ok: false, error: "El archivo no contiene una escena." };
  if (datos.version !== 1) {
    return { ok: false, error: `La versión de la escena (${String(datos.version)}) no es compatible. Se espera la versión 1.` };
  }
  if (datos.modulo !== "electricidad") return { ok: false, error: "La escena no es del módulo de electricidad." };
  if (!esObjeto(datos.config) || !esNumero(datos.config.escalaMetrosPorPx) || datos.config.escalaMetrosPorPx <= 0) {
    return { ok: false, error: "La configuración de la escena es inválida." };
  }
  const detallada = datos.config.conexionDetallada;
  if (detallada !== undefined && typeof detallada !== "boolean") {
    return { ok: false, error: "La configuración de la escena es inválida." };
  }
  if (!Array.isArray(datos.componentes) || !Array.isArray(datos.cables)) {
    return { ok: false, error: "La escena no tiene listas de componentes y cables." };
  }
  const componentes: Componente[] = [];
  const ids = new Set<string>();
  for (const [i, c] of datos.componentes.entries()) {
    const r = validarComponente(c, i);
    if (typeof r === "string") return { ok: false, error: r };
    if (ids.has(r.id)) return { ok: false, error: `Hay dos componentes con el id ${r.id}.` };
    ids.add(r.id);
    componentes.push(r);
  }
  const cables: Cable[] = [];
  for (const [i, c] of datos.cables.entries()) {
    const r = validarCable(c, i, ids);
    if (typeof r === "string") return { ok: false, error: r };
    cables.push(r);
  }
  const conductos: Conducto[] = [];
  if (datos.conductos !== undefined) {
    if (!Array.isArray(datos.conductos)) return { ok: false, error: "La lista de caños de la escena es inválida." };
    const vistos = new Set<string>();
    for (const [i, c] of datos.conductos.entries()) {
      const r = validarConducto(c, i, ids);
      if (typeof r === "string") return { ok: false, error: r };
      if (vistos.has(r.id)) return { ok: false, error: `Hay dos caños con el id ${r.id}.` };
      vistos.add(r.id);
      conductos.push(r);
    }
  }
  return {
    ok: true,
    escena: {
      version: 1,
      modulo: "electricidad",
      config: {
        escalaMetrosPorPx: datos.config.escalaMetrosPorPx,
        ...(typeof detallada === "boolean" ? { conexionDetallada: detallada } : {}),
      },
      componentes,
      cables,
      ...(datos.conductos !== undefined ? { conductos } : {}),
    },
  };
}

export function deserializar(texto: string): ResultadoCarga {
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    return { ok: false, error: "El archivo no es un JSON válido." };
  }
  return validarEscena(datos);
}
