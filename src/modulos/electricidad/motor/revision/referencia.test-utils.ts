// Una instalación chica y correcta: sobre ella, cada prueba rompe una sola cosa.
import { crearEscenaVacia, type Cable, type ColorCable, type Escena, type SeccionCable, type ValorParametro } from "../../../../escena/tipos";
import { definicion } from "../../catalogo";

export function poner(e: Escena, id: string, tipo: string, parametros: Record<string, ValorParametro> = {}, x = 0, y = 0): void {
  e.componentes.push({ id, tipo, x, y, parametros: { ...definicion(tipo)!.parametrosPorDefecto, ...parametros } });
}

/** Une "componente.borne" con "componente.borne". El id del cable es "desde>hasta". */
export function tender(e: Escena, desde: string, hasta: string, color: ColorCable, seccionMm2: SeccionCable, extra: Partial<Cable> = {}): string {
  const extremo = (s: string) => ({ componenteId: s.split(".")[0], borne: s.split(".")[1] });
  const id = `${desde}>${hasta}`;
  e.cables.push({ id, desde: extremo(desde), hasta: extremo(hasta), color, seccionMm2, ...extra });
  return id;
}

export function cano(e: Escena, desde: string, hasta: string, diametro = "3/4", largo = 5): void {
  (e.conductos ??= []).push({ id: `${desde}=${hasta}`, desde, hasta, parametros: { diametro, largo } });
}

/** Copia profunda con un cambio. */
export function cambiar(e: Escena, f: (copia: Escena) => void): Escena {
  const copia = structuredClone(e);
  f(copia);
  return copia;
}

export const cable = (e: Escena, id: string) => {
  const c = e.cables.find((x) => x.id === id);
  if (!c) throw new Error(`No hay cable ${id}`);
  return c;
};
export const comp = (e: Escena, id: string) => {
  const c = e.componentes.find((x) => x.id === id);
  if (!c) throw new Error(`No hay componente ${id}`);
  return c;
};
export const quitarCable = (e: Escena, id: string) => {
  cable(e, id);
  e.cables = e.cables.filter((x) => x.id !== id);
};

/**
 * Tablero: general (f1c1), diferencial (f1c3), térmica de luces (f1c5) y de tomas (f1c7), descargador
 * (f1c9), barra de tierra (f1c11). Una lámpara con su tecla y dos cajas con una toma cada una.
 */
export function instalacionCorrecta(): Escena {
  const e = crearEscenaVacia();
  poner(e, "pilar", "pilar");
  poner(e, "jab", "jabalina");
  poner(e, "tab", "tablero", {
    f1c1: "termomagnetico", f1c1_in: 25,
    f1c3: "diferencial",
    f1c5: "termomagnetico", f1c5_in: 10,
    f1c7: "termomagnetico", f1c7_in: 16,
    f1c9: "descargador",
    f1c11: "barraTierra",
  });
  poner(e, "tecla", "caja", { m1: "punto" });
  poner(e, "lamp", "lampara");
  poner(e, "t1", "caja", { m1: "toma" });
  poner(e, "t2", "caja", { m1: "toma" });
  cano(e, "pilar", "tab", "7/8");
  cano(e, "tab", "tecla");
  cano(e, "tecla", "lamp");
  cano(e, "tab", "t1");
  cano(e, "t1", "t2");

  tender(e, "pilar.L", "tab.f1c1_L_in", "marron", 6);
  tender(e, "pilar.N", "tab.f1c1_N_in", "celeste", 6);
  tender(e, "jab.PE", "pilar.PE", "verdeAmarillo", 6);
  tender(e, "pilar.PE", "tab.f1c11_1", "verdeAmarillo", 6);
  tender(e, "tab.f1c1_L_out", "tab.f1c3_L_in", "marron", 4);
  tender(e, "tab.f1c1_N_out", "tab.f1c3_N_in", "celeste", 4);
  tender(e, "tab.f1c1_L_out", "tab.f1c9_L", "marron", 4);
  tender(e, "tab.f1c1_N_out", "tab.f1c9_N", "celeste", 4);
  tender(e, "tab.f1c9_PE", "tab.f1c11_2", "verdeAmarillo", 4);
  for (const t of ["f1c5", "f1c7"]) {
    tender(e, "tab.f1c3_L_out", `tab.${t}_L_in`, "marron", 4);
    tender(e, "tab.f1c3_N_out", `tab.${t}_N_in`, "celeste", 4);
  }
  tender(e, "tab.f1c5_L_out", "tecla.m1_A", "marron", 1.5);
  tender(e, "tecla.m1_B", "lamp.A", "negro", 1.5);
  tender(e, "tab.f1c5_N_out", "lamp.B", "celeste", 1.5);
  for (const [de, a] of [["tab.f1c7", "t1"], ["t1.m1", "t2"]]) {
    const salida = de === "tab.f1c7" ? "_out" : "";
    tender(e, `${de}_L${salida}`, `${a}.m1_L`, "marron", 2.5);
    tender(e, `${de}_N${salida}`, `${a}.m1_N`, "celeste", 2.5);
  }
  tender(e, "tab.f1c11_3", "t1.m1_PE", "verdeAmarillo", 2.5);
  tender(e, "t1.m1_PE", "t2.m1_PE", "verdeAmarillo", 2.5);
  return e;
}

const FASES = ["L", "L2", "L3"] as const;
const COLOR = { L: "marron", L2: "negro", L3: "rojo" } as const;

/** Pilar trifásico, general tetrapolar, y por fase un diferencial, una térmica y una toma. Con calefactor si se pide. */
export function instalacionTrifasica(conCalefactor = false): Escena {
  const e = crearEscenaVacia();
  poner(e, "pilar", "pilar", { suministro: "tri", fusible: 40 });
  poner(e, "jab", "jabalina");
  poner(e, "tab", "tablero", {
    filas: 3, f1c1: "termomagnetico4p", f1c1_in: 25, f1c5: "barraTierra", f1c7: "barraNeutro", f1c9: "termomagnetico4p", f1c9_in: 16,
    f2c1: "diferencial", f2c3: "diferencial", f2c5: "diferencial", f2c7: "termomagnetico", f2c9: "termomagnetico", f2c11: "termomagnetico",
    f3c1: "descargador", f3c3: "descargador", f3c5: "descargador",
  });
  cano(e, "pilar", "tab", "1");
  tender(e, "jab.PE", "tab.f1c5_1", "verdeAmarillo", 6);
  for (const f of FASES) tender(e, `pilar.${f}`, `tab.f1c1_${f}_in`, COLOR[f], 6);
  tender(e, "pilar.N", "tab.f1c1_N_in", "celeste", 6);
  tender(e, "tab.f1c1_N_out", "tab.f1c7_1", "celeste", 4);
  FASES.forEach((f, i) => {
    const [id, tm, dps] = [`f2c${1 + 2 * i}`, `f2c${7 + 2 * i}`, `f3c${1 + 2 * i}`];
    tender(e, `tab.f1c1_${f}_out`, `tab.${id}_L_in`, COLOR[f], 4);
    tender(e, "tab.f1c7_2", `tab.${id}_N_in`, "celeste", 4);
    tender(e, `tab.${id}_L_out`, `tab.${tm}_L_in`, COLOR[f], 4);
    tender(e, `tab.${id}_N_out`, `tab.${tm}_N_in`, "celeste", 4);
    tender(e, `tab.f1c1_${f}_out`, `tab.${dps}_L`, COLOR[f], 4);
    tender(e, "tab.f1c7_3", `tab.${dps}_N`, "celeste", 4);
    tender(e, `tab.${dps}_PE`, "tab.f1c5_2", "verdeAmarillo", 4);
    poner(e, `t${i + 1}`, "caja", { m1: "toma" });
    cano(e, "tab", `t${i + 1}`);
    tender(e, `tab.${tm}_L_out`, `t${i + 1}.m1_L`, COLOR[f], 2.5);
    tender(e, `tab.${tm}_N_out`, `t${i + 1}.m1_N`, "celeste", 2.5);
    tender(e, "tab.f1c5_3", `t${i + 1}.m1_PE`, "verdeAmarillo", 2.5);
  });
  if (conCalefactor) {
    poner(e, "cal", "calefactorTrifasico");
    cano(e, "tab", "cal", "1");
    for (const f of FASES) {
      tender(e, `tab.f1c1_${f}_out`, `tab.f1c9_${f}_in`, COLOR[f], 4);
      tender(e, `tab.f1c9_${f}_out`, `cal.${f}`, COLOR[f], 4);
    }
    tender(e, "tab.f1c7_4", "tab.f1c9_N_in", "celeste", 4);
    tender(e, "tab.f1c9_N_out", "cal.N", "celeste", 4);
    tender(e, "tab.f1c5_4", "cal.PE", "verdeAmarillo", 4);
  }
  return e;
}
