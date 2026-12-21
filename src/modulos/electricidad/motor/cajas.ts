// Caja de embutir con bastidor: 3 o 6 lugares con módulos a elección. Para simular, cada módulo
// se expande en un componente conocido (tecla de un punto, de combinación, toma); ver contenedores.ts.
import type { Componente, ValorParametro } from "../../../escena/tipos";
import { T } from "../../../textos";
import type { DefinicionBorne } from "../../tipos";
import type { ModuloPuesto } from "./contenedores";

export type ModuloCaja = "vacio" | "punto" | "combinacion" | "toma";
export const MODULOS_CAJA: ModuloCaja[] = ["vacio", "punto", "combinacion", "toma"];

/** Por cada módulo: tipo de componente equivalente, bornes en el orden del aparato y sus parámetros. */
const MODULOS: Record<Exclude<ModuloCaja, "vacio">, {
  tipo: string;
  bornes: { id: string; etiqueta: string }[];
  parametros: Record<string, ValorParametro>;
}> = {
  punto: { tipo: "llave1", bornes: [{ id: "A", etiqueta: "A" }, { id: "B", etiqueta: "B" }], parametros: { cerrada: false } },
  combinacion: {
    tipo: "llaveCombinacion",
    bornes: [{ id: "C", etiqueta: "C" }, { id: "1", etiqueta: "1" }, { id: "2", etiqueta: "2" }],
    parametros: { posicion: 1 },
  },
  toma: {
    tipo: "toma",
    bornes: [{ id: "L", etiqueta: "L" }, { id: "PE", etiqueta: "PE" }, { id: "N", etiqueta: "N" }],
    // Una toma recién puesta no tiene nada enchufado; al enchufar, el artefacto es de 1000 W.
    parametros: { enchufado: false, potencia: 1000, fugaMa: 0 },
  },
};

export function lugaresDe(c: Componente): number {
  return c.parametros.tamano === "10x10" ? 6 : 3;
}

export function moduloEn(c: Componente, lugar: number): ModuloCaja {
  const m = c.parametros[`m${lugar}`];
  return MODULOS_CAJA.includes(m as ModuloCaja) ? (m as ModuloCaja) : "vacio";
}

/** Bornes de la caja según los módulos que tiene puestos: "m<n>_<borne>". */
export function bornesCaja(c: Componente): DefinicionBorne[] {
  return modulosCaja(c).flatMap((m) => m.bornes.map((b) => ({ id: `${m.lugar}_${b.id}`, etiqueta: `${m.rotulo}${b.etiqueta}`, lado: "abajo" as const })));
}

/** Parámetros del módulo n, tomados de los que tienen prefijo "m<n>_". */
export function parametrosModulo(c: Componente, lugar: number): Record<string, ValorParametro> {
  const m = moduloEn(c, lugar);
  if (m === "vacio") return {};
  const p: Record<string, ValorParametro> = { ...MODULOS[m].parametros };
  for (const k of Object.keys(p)) {
    const v = c.parametros[`m${lugar}_${k}`];
    if (v !== undefined) p[k] = v;
  }
  return p;
}

/** Módulos puestos en la caja, para expandirlos al simular. */
export function modulosCaja(c: Componente): ModuloPuesto[] {
  const lista: ModuloPuesto[] = [];
  for (let n = 1; n <= lugaresDe(c); n++) {
    const m = moduloEn(c, n);
    if (m === "vacio") continue;
    lista.push({
      lugar: `m${n}`,
      tipo: MODULOS[m].tipo,
      rotulo: String(n),
      prefijo: `${T.electricidad.lugar} ${n} · ${T.electricidad.modulosCaja[m]}`,
      bornes: MODULOS[m].bornes.map((b) => ({ ...b, lado: "abajo" as const })),
      parametros: parametrosModulo(c, n),
    });
  }
  return lista;
}
