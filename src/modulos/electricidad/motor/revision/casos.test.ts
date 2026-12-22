// Casos que encontró la revisión independiente: defectos que se callaban y falsos defectos.
import { describe, expect, it } from "vitest";
import type { Escena, SeccionCable } from "../../../../escena/tipos";
import { revisar } from "./index";
import { cable, cambiar, cano, comp, instalacionCorrecta, instalacionTrifasica, poner, quitarCable, tender } from "./referencia.test-utils";

const base = instalacionCorrecta();
const ids = (e: Escena) => revisar(e).hallazgos.map((h) => h.id);
const de = (f: (e: Escena) => void) => ids(cambiar(base, f));

/** Contactor en el tablero que manda una bomba, con la bobina comandada por la tecla. */
const conContactor = (mando: SeccionCable) => (e: Escena) => {
  comp(e, "tab").parametros.filas = 2;
  Object.assign(comp(e, "tab").parametros, { f2c1: "contactor", f2c3: "termomagnetico", f2c3_in: 16 });
  poner(e, "bomba", "bomba");
  cano(e, "tab", "bomba");
  tender(e, "tab.f1c3_L_out", "tab.f2c3_L_in", "marron", 4);
  tender(e, "tab.f1c3_N_out", "tab.f2c3_N_in", "celeste", 4);
  tender(e, "tab.f2c3_L_out", "tab.f2c1_1", "marron", 2.5);
  tender(e, "tab.f2c1_2", "bomba.L", "marron", 2.5);
  tender(e, "tab.f2c3_N_out", "bomba.N", "celeste", 2.5);
  tender(e, "tab.f1c11_4", "bomba.PE", "verdeAmarillo", 2.5);
  poner(e, "mando", "caja", { m1: "punto" });
  cano(e, "tab", "mando");
  tender(e, "tab.f2c3_L_out", "mando.m1_A", "marron", mando);
  tender(e, "mando.m1_B", "tab.f2c1_A1", "negro", mando);
  tender(e, "tab.f2c3_N_out", "tab.f2c1_A2", "celeste", mando);
};

/** Pasa las tomas a un tablero seccional con las térmicas que se pidan. */
const conSeccional = (metros: number, cabecera: boolean) => (e: Escena) => {
  poner(e, "sec", "tablero", { f1c1: "termomagnetico", f1c1_in: 20, f1c3: "termomagnetico", f1c3_in: 16, f1c5: "termomagnetico", f1c5_in: 16, f1c7: "barraTierra" });
  e.conductos = e.conductos!.filter((c) => c.id !== "tab=t1" && c.id !== "t1=t2");
  cano(e, "tab", "sec", "1", metros);
  cano(e, "sec", "t1");
  cano(e, "sec", "t2");
  e.cables = e.cables.filter((c) => !["t1", "t2"].some((t) => [c.desde.componenteId, c.hasta.componenteId].includes(t)));
  comp(e, "tab").parametros.f1c7_in = 25;
  for (const [p, color] of [["L", "marron"], ["N", "celeste"]] as const) {
    if (cabecera) tender(e, `tab.f1c7_${p}_out`, `sec.f1c1_${p}_in`, color, 4);
    ["f1c3", "f1c5"].forEach((t, i) => {
      if (cabecera) tender(e, `sec.f1c1_${p}_out`, `sec.${t}_${p}_in`, color, 4);
      else tender(e, `tab.f1c7_${p}_out`, `sec.${t}_${p}_in`, color, 4);
      tender(e, `sec.${t}_${p}_out`, `t${i + 1}.m1_${p}`, color, 2.5);
    });
  }
  tender(e, "tab.f1c11_3", "sec.f1c7_1", "verdeAmarillo", 4);
  tender(e, "sec.f1c7_2", "t1.m1_PE", "verdeAmarillo", 2.5);
  tender(e, "sec.f1c7_3", "t2.m1_PE", "verdeAmarillo", 2.5);
};

describe("defectos que no se tienen que callar", () => {
  it("una toma comandada por una llave no puede ir con 1 mm²", () => {
    const r = de((e) => {
      comp(e, "t1").parametros.m2 = "punto";
      cable(e, "tab.f1c7_L_out>t1.m1_L").seccionMm2 = 1;
      cable(e, "tab.f1c7_L_out>t1.m1_L").hasta.borne = "m2_A";
      tender(e, "t1.m2_B", "t1.m1_L", "negro", 1);
    });
    expect(r).toContain("cable-termica");
    expect(r).toContain("seccion-minima");
  });

  it("la tierra usada como neutro, en una lámpara y en un artefacto", () => {
    expect(de((e) => { quitarCable(e, "tab.f1c5_N_out>lamp.B"); tender(e, "tab.f1c11_4", "lamp.B", "verdeAmarillo", 2.5); })).toContain("polaridad");
    expect(de((e) => { conContactor(1)(e); cable(e, "tab.f2c3_N_out>bomba.N").desde.borne = "f1c11_4"; })).toContain("polaridad");
  });

  it("fase y neutro cruzados en un artefacto nombra la causa", () => {
    expect(de((e) => {
      conContactor(1)(e);
      cable(e, "tab.f2c1_2>bomba.L").hasta.borne = "N";
      cable(e, "tab.f2c3_N_out>bomba.N").hasta.borne = "L";
    })).toContain("polaridad");
  });

  it("una lámpara entre dos fases", () => {
    const e = cambiar(instalacionTrifasica(), (x) => {
      poner(x, "l", "lampara");
      cano(x, "tab", "l");
      tender(x, "tab.f2c7_L_out", "l.A", "marron", 2.5);
      tender(x, "tab.f2c9_L_out", "l.B", "negro", 2.5);
    });
    expect(ids(e)).toContain("polaridad");
  });

  it("circuitos unidos después de sus térmicas, por la fase o por el neutro", () => {
    expect(de((e) => void tender(e, "tab.f1c5_L_out", "tab.f1c7_L_out", "marron", 4))).toContain("paralelo");
    expect(de((e) => void tender(e, "tab.f1c5_N_out", "tab.f1c7_N_out", "celeste", 4))).toContain("paralelo");
  });

  it("un cable que saltea el diferencial", () => {
    expect(de((e) => void tender(e, "tab.f1c1_N_out", "tab.f1c3_N_out", "celeste", 4))).toContain("paralelo");
  });

  it("una térmica conectada al revés no es un paralelo", () => {
    const r = de((e) => {
      for (const c of e.cables) for (const x of [c.desde, c.hasta]) {
        if (x.borne.startsWith("f1c5_")) x.borne = x.borne.endsWith("_in") ? x.borne.replace("_in", "_out") : x.borne.replace("_out", "_in");
      }
    });
    expect(r).toEqual([]);
  });

  it("caída de tensión con las tomas vacías: cuenta la demanda del circuito", () => {
    expect(de((e) => {
      comp(e, "tab").parametros.f1c7_curva = "B";
      e.conductos!.find((c) => c.id === "tab=t1")!.parametros.largo = 70;
    })).toEqual(["caida-tension"]);
  });

  it("la línea a un tablero seccional también se ensaya en cortocircuito", () => {
    expect(de(conSeccional(10, true))).toEqual([]);
    const r = revisar(cambiar(base, (e) => { conSeccional(70, true)(e); comp(e, "sec").parametros.f1c3_curva = comp(e, "sec").parametros.f1c5_curva = "B"; }));
    const corto = r.hallazgos.find((h) => h.id === "ensayo-corto")!;
    expect(corto.detalles).toHaveLength(1);
    expect(corto.lugares).toEqual([{ componenteId: "sec" }]);
  });

  it("un tablero seccional sin interruptor de cabecera", () => {
    expect(de(conSeccional(10, false))).toEqual(["cabecera-seccional"]);
  });

  it("el neutro que saltea el general", () => {
    expect(de((e) => {
      cable(e, "pilar.N>tab.f1c1_N_in").hasta.borne = "f1c3_N_in";
      quitarCable(e, "tab.f1c1_N_out>tab.f1c3_N_in");
      quitarCable(e, "tab.f1c1_N_out>tab.f1c9_N");
      tender(e, "tab.f1c3_N_in", "tab.f1c9_N", "celeste", 4);
    })).toContain("cabecera");
  });

  it("la tierra acompaña a la sección de la fase", () => {
    expect(de((e) => {
      for (const id of ["tab.f1c7_L_out>t1.m1_L", "tab.f1c7_N_out>t1.m1_N"]) cable(e, id).seccionMm2 = 4;
    })).toEqual(["seccion-minima"]);
    expect(de((e) => void (cable(e, "jab.PE>pilar.PE").seccionMm2 = 4))).toEqual(["cable-tierra"]);
  });

  it("caño de menos de 15 mm para la línea principal", () => {
    expect(de((e) => {
      e.conductos!.find((c) => c.id === "pilar=tab")!.parametros.diametro = "5/8";
    })).toEqual(["cano-lleno"]);
  });

  it("luces y tomas juntas: hasta 16 A, con 2,5 mm²", () => {
    const con = (inA: number, mm: SeccionCable) => de((e) => {
      comp(e, "tab").parametros.f1c5_in = inA;
      for (const id of ["tab.f1c5_L_out>tecla.m1_A", "tecla.m1_B>lamp.A", "tab.f1c5_N_out>lamp.B"]) cable(e, id).seccionMm2 = mm;
      poner(e, "t3", "toma");
      cano(e, "tab", "t3");
      tender(e, "tab.f1c5_L_out", "t3.L", "marron", mm);
      tender(e, "tab.f1c5_N_out", "t3.N", "celeste", mm);
      tender(e, "tab.f1c11_4", "t3.PE", "verdeAmarillo", 2.5);
    });
    expect(con(16, 2.5)).toEqual([]);
    expect(con(20, 2.5)).toEqual(["calibre-circuito"]);
    expect(con(10, 1.5)).toEqual(["seccion-minima"]);
  });
});

describe("falsos defectos", () => {
  it("el mando de un contactor y el de un automático de escalera van con 1 mm²", () => {
    expect(de(conContactor(1))).toEqual([]);
    expect(de((e) => {
      Object.assign(comp(e, "tab").parametros, { filas: 2, f2c1: "automaticoEscalera" });
      comp(e, "tecla").parametros.m1 = "pulsador";
      cable(e, "tab.f1c5_L_out>tecla.m1_A").seccionMm2 = 1;
      cable(e, "tecla.m1_B>lamp.A").seccionMm2 = 1;
      cable(e, "tecla.m1_B>lamp.A").hasta = { componenteId: "tab", borne: "f2c1_P" };
      tender(e, "tab.f1c5_L_out", "tab.f2c1_L", "marron", 1.5);
      tender(e, "tab.f1c5_N_out", "tab.f2c1_N", "celeste", 1.5);
      tender(e, "tab.f2c1_S", "lamp.A", "negro", 1.5);
      cano(e, "tecla", "tab");
    })).toEqual([]);
  });

  it("un descargador antes del general no se compara con el fusible", () => {
    expect(de((e) => {
      cable(e, "tab.f1c1_L_out>tab.f1c9_L").desde.borne = "f1c1_L_in";
      cable(e, "tab.f1c1_N_out>tab.f1c9_N").desde.borne = "f1c1_N_in";
    })).toEqual([]);
  });

  it("un artefacto fijo de hasta 10 A puede ir con las luces", () => {
    expect(de((e) => {
      poner(e, "hel", "heladera");
      cano(e, "tab", "hel");
      tender(e, "tab.f1c5_L_out", "hel.L", "marron", 1.5);
      tender(e, "tab.f1c5_N_out", "hel.N", "celeste", 1.5);
      tender(e, "tab.f1c11_4", "hel.PE", "verdeAmarillo", 2.5);
    })).toEqual([]);
  });

  it("los ensayos no dependen de la tensión elegida en el pilar", () => {
    for (const tension of [150, 260]) expect(de((e) => void (comp(e, "pilar").parametros.tension = tension))).toEqual([]);
  });
});
