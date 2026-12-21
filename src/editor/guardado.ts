// Guardado automático en el navegador (RF-50) y exportar/importar (RF-51/52).
import { deserializar, serializar } from "../escena/serializacion";
import { COLORES_CABLE, crearEscenaVacia, SECCIONES_CABLE, type ColorCable, type Escena, type SeccionCable } from "../escena/tipos";
import { T } from "../textos";

const CLAVE = "circuitario:escena";

export function cargarGuardada(): { escena: Escena; aviso: string | null } {
  try {
    const texto = localStorage.getItem(CLAVE);
    if (!texto) return { escena: crearEscenaVacia(), aviso: null };
    const r = deserializar(texto);
    if (r.ok) return { escena: r.escena, aviso: null };
    return { escena: crearEscenaVacia(), aviso: `${T.errores.guardado} (${r.error})` };
  } catch {
    return { escena: crearEscenaVacia(), aviso: T.errores.guardado };
  }
}

export function guardar(escena: Escena): void {
  try {
    localStorage.setItem(CLAVE, serializar(escena));
  } catch {
    // Sin espacio o almacenamiento deshabilitado: la app sigue funcionando.
  }
}

export function exportarArchivo(escena: Escena): void {
  const blob = new Blob([serializar(escena)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const fecha = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  a.href = url;
  a.download = `circuitario-${fecha}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function leerArchivo(archivo: File) {
  return deserializar(await archivo.text());
}

const CLAVE_CABLE_NUEVO = "circuitario:cableNuevo";
const CABLE_NUEVO_POR_DEFECTO = { color: "marron", seccionMm2: 2.5 } as const;

/** Preferencia de color y sección para los cables que se tiendan. No es parte de la escena. */
export function cargarCableNuevo(): { color: ColorCable; seccionMm2: SeccionCable } {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE_CABLE_NUEVO) ?? "null");
    if (v && COLORES_CABLE.includes(v.color) && SECCIONES_CABLE.includes(v.seccionMm2)) {
      return { color: v.color, seccionMm2: v.seccionMm2 };
    }
  } catch {
    // Preferencia ilegible: se usa la de siempre.
  }
  return { ...CABLE_NUEVO_POR_DEFECTO };
}

export function guardarCableNuevo(c: { color: ColorCable; seccionMm2: SeccionCable }): void {
  try {
    localStorage.setItem(CLAVE_CABLE_NUEVO, JSON.stringify(c));
  } catch {
    // Sin almacenamiento disponible: la preferencia dura hasta recargar.
  }
}
