import { describe, expect, it } from "vitest";
import type { Escena } from "../../../../escena/tipos";
import { modeloInstalacion } from "./modelo";
import { cable, cambiar, cano, comp, instalacionCorrecta, instalacionTrifasica, poner, quitarCable, tender } from "./referencia.test-utils";
import { REGLAS } from "./reglas";

const base = instalacionCorrecta();
const defectos = (e: Escena) => {
  const m = modeloInstalacion(e);
  return REGLAS.filter((r) => r.aplica(m) && r.revisar(m).length > 0).map((r) => r.id);
};
const de = (f: (e: Escena) => void) => defectos(cambiar(base, f));
const seccion = (e: Escena, ids: string[], mm: 1 | 1.5 | 2.5 | 4 | 6) => ids.forEach((id) => (cable(e, id).seccionMm2 = mm));

describe("controles por inspección", () => {
  it("las instalaciones de referencia no tienen defectos", () => {
    expect(defectos(base)).toEqual([]);
    expect(defectos(instalacionTrifasica())).toEqual([]);
    expect(defectos(instalacionTrifasica(true))).toEqual([]);
  });

  it("cortocircuito", () => {
    expect(de((e) => void tender(e, "t2.m1_L", "t2.m1_N", "marron", 2.5))).toEqual(["cortocircuito"]);
    expect(de((e) => void tender(e, "t2.m1_N", "t2.m1_PE", "celeste", 2.5))).toEqual(["cortocircuito"]);
  });

  it("proteccion-circuito: una carga directa al pilar", () => {
    const r = de((e) => {
      poner(e, "suelta", "toma");
      cano(e, "pilar", "suelta");
      tender(e, "pilar.L", "suelta.L", "marron", 6);
      tender(e, "pilar.N", "suelta.N", "celeste", 6);
      tender(e, "pilar.PE", "suelta.PE", "verdeAmarillo", 4);
    });
    expect(r).toContain("proteccion-circuito");
    expect(r).toContain("diferencial");
  });

  it("cable-termica: 1,5 mm² con 16 A no, con 10 A sí; 2,5 mm² con 20 A sí", () => {
    expect(de((e) => void (comp(e, "tab").parametros.f1c5_in = 16))).toEqual(["cable-termica"]);
    expect(de((e) => void (comp(e, "tab").parametros.f1c7_in = 20))).toEqual([]);
  });

  it("cable-termica: compartir el caño baja lo que admite el cable", () => {
    const juntos = (inA: number) => de((e) => {
      comp(e, "tab").parametros.f1c7_in = inA;
      e.conductos = e.conductos!.filter((c) => c.id !== "tab=t1");
      cano(e, "tecla", "t1", "1");
      e.conductos!.find((c) => c.id === "tab=tecla")!.parametros.diametro = "1";
      seccion(e, ["tab.f1c5_L_out>tecla.m1_A", "tab.f1c5_N_out>lamp.B"], 2.5);
    });
    expect(juntos(16)).toEqual([]); // 21 × 0,8 = 16,8 A
    expect(juntos(20)).toEqual(["cable-termica"]);
  });

  it("cable-termica: un retorno de 1 mm² se compara con el consumo", () => {
    expect(de((e) => seccion(e, ["tecla.m1_B>lamp.A", "tab.f1c5_L_out>tecla.m1_A"], 1))).toEqual([]);
  });

  it("cable-termica: la línea principal se mira con la general", () => {
    expect(de((e) => seccion(e, ["pilar.L>tab.f1c1_L_in", "pilar.N>tab.f1c1_N_in"], 4))).toEqual([]);
  });

  it("consumo-termica", () => {
    expect(de((e) => void Object.assign(comp(e, "t1").parametros, { m1_enchufado: true, m1_potencia: 4500 }))).toEqual(["consumo-termica"]);
    // Sin nada enchufado no hay consumo.
    expect(de((e) => void (comp(e, "t1").parametros.m1_potencia = 4500))).toEqual([]);
  });

  it("seccion-minima", () => {
    const tomas = ["tab.f1c7_L_out>t1.m1_L", "tab.f1c7_N_out>t1.m1_N"];
    expect(de((e) => { seccion(e, tomas, 1.5); comp(e, "tab").parametros.f1c7_in = 10; })).toEqual(["seccion-minima"]);
    expect(de((e) => seccion(e, ["t1.m1_PE>t2.m1_PE"], 1.5))).toEqual(["seccion-minima"]);
    expect(de((e) => { seccion(e, ["pilar.L>tab.f1c1_L_in"], 2.5); comp(e, "tab").parametros.f1c1_in = 20; })).toEqual(["seccion-minima"]);
  });

  it("calibre-circuito: tomas comunes con más de 20 A", () => {
    const r = de((e) => {
      comp(e, "tab").parametros.f1c7_in = 25;
      seccion(e, e.cables.filter((c) => /f1c7_._out|t1\.m1_|f1c11_3/.test(c.id)).map((c) => c.id), 4);
    });
    expect(r).toEqual(["calibre-circuito"]);
  });

  it("bocas: 15 sí, 16 no", () => {
    const con = (n: number) => de((e) => {
      for (let i = 3; i <= n; i++) {
        poner(e, `t${i}`, "caja", { m1: "toma" });
        cano(e, `t${i - 1}`, `t${i}`);
        for (const [b, color] of [["L", "marron"], ["N", "celeste"], ["PE", "verdeAmarillo"]] as const) tender(e, `t${i - 1}.m1_${b}`, `t${i}.m1_${b}`, color, 2.5);
      }
    });
    expect(con(15)).toEqual([]);
    expect(con(16)).toEqual(["bocas"]);
  });

  it("diferencial: un circuito que sale antes", () => {
    const r = de((e) => {
      for (const p of ["L", "N"]) {
        quitarCable(e, `tab.f1c3_${p}_out>tab.f1c7_${p}_in`);
        tender(e, `tab.f1c1_${p}_out`, `tab.f1c7_${p}_in`, p === "L" ? "marron" : "celeste", 4);
      }
    });
    expect(r).toEqual(["diferencial"]);
  });

  it("diferencial: el neutro por afuera también es un defecto", () => {
    expect(de((e) => {
      quitarCable(e, "tab.f1c3_N_out>tab.f1c7_N_in");
      tender(e, "tab.f1c1_N_out", "tab.f1c7_N_in", "celeste", 4);
    })).toEqual(["diferencial"]);
  });

  it("corte-bipolar: monopolar", () => {
    expect(de((e) => {
      comp(e, "tab").parametros.f1c5 = "termomagnetico1p";
      quitarCable(e, "tab.f1c3_N_out>tab.f1c5_N_in");
      quitarCable(e, "tab.f1c5_N_out>lamp.B");
      tender(e, "tab.f1c3_N_out", "lamp.B", "celeste", 1.5);
    })).toEqual(["corte-bipolar"]);
  });

  it("cabecera: sin general, y general bipolar en trifásica", () => {
    const sinGeneral = de((e) => {
      for (const p of ["L", "N"]) {
        const c = p === "L" ? "marron" : "celeste";
        quitarCable(e, `pilar.${p}>tab.f1c1_${p}_in`);
        for (const x of [`tab.f1c1_${p}_out>tab.f1c3_${p}_in`, `tab.f1c1_${p}_out>tab.f1c9_${p}`]) quitarCable(e, x);
        tender(e, `pilar.${p}`, `tab.f1c3_${p}_in`, c, 6);
        tender(e, `tab.f1c3_${p}_in`, `tab.f1c9_${p}`, c, 6);
      }
      comp(e, "pilar").parametros.fusible = 25;
    });
    expect(sinGeneral).toEqual(["cabecera"]);
    expect(de((e) => void (comp(e, "pilar").parametros.suministro = "tri"))).toContain("cabecera");
  });

  it("jabalina: 40 Ω sí, 41 no, ausente tampoco", () => {
    const con = (r: number) => de((e) => void (comp(e, "jab").parametros.resistencia = r));
    expect(con(40)).toEqual([]);
    expect(con(41)).toEqual(["jabalina"]);
    const sin = de((e) => {
      e.componentes = e.componentes.filter((c) => c.id !== "jab");
      e.cables = e.cables.filter((c) => !c.id.startsWith("jab."));
    });
    expect(sin).toContain("jabalina");
    expect(sin).toContain("masas");
  });

  it("cable-tierra", () => {
    expect(de((e) => seccion(e, ["jab.PE>pilar.PE"], 2.5))).toEqual(["cable-tierra"]);
  });

  it("masas", () => {
    expect(de((e) => quitarCable(e, "t1.m1_PE>t2.m1_PE"))).toEqual(["masas"]);
  });

  it("colores", () => {
    const color = (id: string, c: "marron" | "celeste" | "verdeAmarillo" | "rojo") => de((e) => void (cable(e, id).color = c));
    expect(color("tab.f1c7_N_out>t1.m1_N", "marron")).toEqual(["colores"]);
    expect(color("tab.f1c7_L_out>t1.m1_L", "celeste")).toEqual(["colores"]);
    expect(color("tecla.m1_B>lamp.A", "verdeAmarillo")).toEqual(["colores"]);
    expect(color("t1.m1_PE>t2.m1_PE", "marron")).toEqual(["colores"]);
    expect(color("tab.f1c7_L_out>t1.m1_L", "rojo")).toEqual([]);
    const tri = cambiar(instalacionTrifasica(), (e) => void (cable(e, "tab.f2c9_L_out>t2.m1_L").color = "marron"));
    expect(defectos(tri)).toEqual(["colores"]);
  });

  it("polaridad: fase y neutro cruzados en una toma", () => {
    expect(de((e) => {
      cable(e, "t1.m1_L>t2.m1_L").hasta.borne = "m1_N";
      cable(e, "t1.m1_N>t2.m1_N").hasta.borne = "m1_L";
    })).toEqual(["polaridad"]);
  });

  it("cable-pelado", () => {
    const con = (aislado: boolean) => de((e) => {
      const c = cable(e, "t1.m1_L>t2.m1_L");
      quitarCable(e, c.id);
      poner(e, "pel", "puntoPelado", { aislado });
      tender(e, "t1.m1_L", "pel.1", "marron", 2.5);
      tender(e, "pel.1", "t2.m1_L", "marron", 2.5);
    });
    expect(con(false)).toEqual(["cable-pelado", "sin-canalizar"]);
    expect(con(true)).toEqual(["sin-canalizar"]);
  });

  it("sin-canalizar", () => {
    expect(de((e) => void (cable(e, "tab.f1c5_N_out>lamp.B").ruta = []))).toEqual(["sin-canalizar"]);
  });

  it("cano-lleno", () => {
    const con = (diametro: string) => de((e) => void (e.conductos!.find((c) => c.id === "pilar=tab")!.parametros.diametro = diametro));
    expect(con("7/8")).toEqual([]); // tres de 6 mm²: 33 %
    expect(con("3/4")).toEqual(["cano-lleno"]);
  });

  it("cano-compartido: un circuito especial con otro", () => {
    const r = de((e) => {
      comp(e, "t1").parametros.m1 = "toma20";
      e.conductos = e.conductos!.filter((c) => c.id !== "tab=t1");
      cano(e, "tecla", "t1", "1");
      e.conductos!.find((c) => c.id === "tab=tecla")!.parametros.diametro = "1";
    });
    expect(r).toEqual(["cano-compartido"]);
  });

  it("uniones", () => {
    // Una caja de derivación a mitad del neutro de tomas, con cables de más que salen hacia una bornera.
    const con = (n: number, mm: 2.5 | 4 | 6, union: "empalme" | "bornera") => de((e) => {
      poner(e, "der", "cajaDerivacion", { conexiones: 1, union });
      cano(e, "t1", "der", "1 1/4");
      for (let i = 0; i < n; i++) {
        poner(e, `b${i}`, "bornera");
        cano(e, "der", `b${i}`);
        tender(e, "der.c1_1", `b${i}.1`, "celeste", mm);
      }
    }).filter((x) => x === "uniones");
    expect(con(4, 2.5, "empalme")).toEqual([]);
    expect(con(5, 2.5, "empalme")).toEqual(["uniones"]);
    expect(con(3, 4, "empalme")).toEqual([]);
    expect(con(4, 4, "empalme")).toEqual(["uniones"]);
    expect(con(2, 6, "empalme")).toEqual(["uniones"]);
    expect(con(5, 6, "bornera")).toEqual([]);
  });

  it("llave-neutro", () => {
    expect(de((e) => {
      cable(e, "tab.f1c5_L_out>tecla.m1_A").hasta = { componenteId: "lamp", borne: "B" };
      cable(e, "tab.f1c5_N_out>lamp.B").hasta = { componenteId: "tecla", borne: "m1_A" };
    })).toEqual(["llave-neutro"]);
  });

  it("conexion-floja: tornillo flojo o punta suelta", () => {
    expect(de((e) => void (cable(e, "t1.m1_L>t2.m1_L").hasta.flojo = true))).toEqual(["conexion-floja"]);
    expect(de((e) => void (cable(e, "t1.m1_L>t2.m1_L").hasta.borne = "entrada"))).toContain("conexion-floja");
  });

  it("descargador: ausente o sin tierra", () => {
    expect(de((e) => quitarCable(e, "tab.f1c9_PE>tab.f1c11_2"))).toEqual(["descargador"]);
    expect(de((e) => {
      comp(e, "tab").parametros.f1c9 = "";
      e.cables = e.cables.filter((c) => !c.id.includes("f1c9"));
    })).toEqual(["descargador"]);
    const tri = cambiar(instalacionTrifasica(), (e) => quitarCable(e, "tab.f3c3_PE>tab.f1c5_2"));
    expect(defectos(tri)).toEqual(["descargador"]);
  });
});
