import { describe, expect, it } from "vitest";
import { crearEscenaVacia, type Escena } from "../../../../escena/tipos";
import { modeloInstalacion } from "./modelo";
import { cable, cambiar, comp, instalacionCorrecta, instalacionTrifasica, poner, quitarCable, tender } from "./referencia.test-utils";

const base = instalacionCorrecta();
const resumen = (e: Escena) => modeloInstalacion(e).circuitos.map((c) => [c.tipo, c.bocas.length, c.inA]);

describe("modelo de la instalación", () => {
  it("la referencia tiene un circuito de luces y uno de tomas", () => {
    const m = modeloInstalacion(base);
    expect(resumen(base)).toEqual([["iluminacion", 1, 10], ["tomas", 2, 16]]);
    expect(m.cargasSinTermica).toEqual([]);
    expect(m.tableroPrincipal).toBe("tab");
    expect(m.lineaPrincipal.map((c) => c.id).sort()).toEqual(["pilar.L>tab.f1c1_L_in", "pilar.N>tab.f1c1_N_in"]);
    expect(m.proteccionesDe("lamp").map((c) => c.id)).toEqual(["tab/f1c5", "tab/f1c3", "tab/f1c1"]);
  });

  it("después de la tecla la fase es un retorno, y el neutro sigue siendo neutro", () => {
    const m = modeloInstalacion(base);
    expect(m.funcion("tecla/m1", "A")).toEqual({ tipo: "fase", fase: "L" });
    expect(m.funcion("lamp", "A")).toEqual({ tipo: "retorno", fase: "L" });
    expect(m.funcion("lamp", "B")).toEqual({ tipo: "neutro" });
    expect(m.funcion("t2/m1", "PE")).toEqual({ tipo: "tierra" });
  });

  it("no depende de la posición de llaves y palancas", () => {
    const usada = cambiar(base, (e) => {
      comp(e, "tecla").parametros.m1_cerrada = true;
      comp(e, "tab").parametros.f1c5_cerrado = false;
      comp(e, "pilar").parametros.cerrado = false;
    });
    expect(resumen(usada)).toEqual(resumen(base));
    expect(modeloInstalacion(usada).funcion("lamp", "A")).toEqual({ tipo: "retorno", fase: "L" });
  });

  it("con llaves de combinación y cruce, las vías son retornos y la lámpara está en el circuito", () => {
    const e = cambiar(base, (x) => {
      comp(x, "tecla").parametros = { ...comp(x, "tecla").parametros, m1: "combinacion", m2: "cruce", m3: "combinacion" };
      quitarCable(x, "tab.f1c5_L_out>tecla.m1_A");
      quitarCable(x, "tecla.m1_B>lamp.A");
      tender(x, "tab.f1c5_L_out", "tecla.m1_C", "marron", 1.5);
      for (const [a, b] of [["m1_1", "m2_A1"], ["m1_2", "m2_A2"], ["m2_B1", "m3_1"], ["m2_B2", "m3_2"]]) tender(x, `tecla.${a}`, `tecla.${b}`, "negro", 1.5);
      tender(x, "tecla.m3_C", "lamp.A", "negro", 1.5);
    });
    const m = modeloInstalacion(e);
    expect(m.funcion("tecla/m2", "A1").tipo).toBe("retorno");
    expect(m.funcion("tecla/m2", "B2").tipo).toBe("retorno");
    expect(m.circuitos[0].cargas.map((c) => c.id)).toEqual(["lamp"]);
    expect(m.cortos).toEqual([]);
  });

  it("una toma directa al pilar queda sin térmica", () => {
    const e = cambiar(base, (x) => {
      poner(x, "suelta", "toma");
      tender(x, "pilar.L", "suelta.L", "marron", 2.5);
      tender(x, "pilar.N", "suelta.N", "celeste", 2.5);
    });
    expect(modeloInstalacion(e).cargasSinTermica.map((c) => c.id)).toEqual(["suelta"]);
  });

  it("una caja con dos tomas es una boca; un artefacto sin conectar no entra en ningún circuito", () => {
    const e = cambiar(base, (x) => {
      comp(x, "t1").parametros.m2 = "toma";
      tender(x, "t1.m1_L", "t1.m2_L", "marron", 2.5);
      tender(x, "t1.m1_N", "t1.m2_N", "celeste", 2.5);
      poner(x, "nada", "pava");
    });
    const m = modeloInstalacion(e);
    expect(m.circuitos[1].bocas).toHaveLength(2);
    expect(m.circuitos[1].cargas).toHaveLength(3);
    expect(m.sinConectar.map((c) => c.id)).toEqual(["nada"]);
  });

  it("una carga con contactor es del circuito de sus contactos, no del de la bobina", () => {
    const e = cambiar(base, (x) => {
      comp(x, "tab").parametros = { ...comp(x, "tab").parametros, filas: 2, f2c1: "contactor" };
      poner(x, "bomba", "bomba");
      tender(x, "lamp.A", "tab.f2c1_A1", "negro", 1.5);
      tender(x, "tab.f1c5_N_out", "tab.f2c1_A2", "celeste", 1.5);
      tender(x, "tab.f1c7_L_out", "tab.f2c1_1", "marron", 2.5);
      tender(x, "tab.f1c7_N_out", "tab.f2c1_3", "celeste", 2.5);
      tender(x, "tab.f2c1_2", "bomba.L", "marron", 2.5);
      tender(x, "tab.f2c1_4", "bomba.N", "celeste", 2.5);
    });
    const m = modeloInstalacion(e);
    expect(m.circuitos.map((c) => c.cargas.some((x) => x.id === "bomba"))).toEqual([false, true]);
    expect(m.funcion("bomba", "N")).toEqual({ tipo: "neutro" });
  });

  it("reconoce el tipo por lo que alimenta", () => {
    const con = (modulo: string) => cambiar(base, (x) => void (comp(x, "t2").parametros.m1 = modulo));
    expect(resumen(con("toma20"))[1][0]).toBe("especial");
    const fijo = cambiar(base, (x) => {
      x.componentes = x.componentes.filter((c) => c.id !== "lamp");
      poner(x, "lamp", "heladera");
      cable(x, "tecla.m1_B>lamp.A").hasta.borne = "L";
      cable(x, "tab.f1c5_N_out>lamp.B").hasta.borne = "N";
    });
    expect(resumen(fijo)[0][0]).toBe("especifico");
  });

  it("trifásica: cada circuito con su fase, y el calefactor en uno trifásico", () => {
    const m = modeloInstalacion(instalacionTrifasica(true));
    expect(m.circuitos.filter((c) => !c.trifasico).map((c) => c.fase)).toEqual(["L", "L2", "L3"]);
    expect(m.circuitos.filter((c) => c.trifasico).map((c) => c.cargas[0].id)).toEqual(["cal"]);
    expect(m.funcion("t3/m1", "L")).toEqual({ tipo: "fase", fase: "L3" });
  });

  it("con cables en anillo o dos pilares termina y no repite circuitos", () => {
    const anillo = cambiar(base, (x) => void tender(x, "t2.m1_L", "tab.f1c7_L_out", "marron", 2.5));
    expect(resumen(anillo)).toEqual(resumen(base));
    const dos = cambiar(base, (x) => {
      poner(x, "pilar2", "pilar");
      tender(x, "pilar2.L", "pilar.L", "marron", 6);
      tender(x, "pilar2.N", "pilar.N", "celeste", 6);
    });
    expect(resumen(dos)).toEqual(resumen(base));
  });

  it("encuentra el cable que une fase y neutro y sigue con el resto", () => {
    const e = cambiar(base, (x) => void tender(x, "t2.m1_L", "t2.m1_N", "marron", 2.5));
    const m = modeloInstalacion(e);
    expect(m.cortos.map((c) => c.cableId)).toEqual(["t2.m1_L>t2.m1_N"]);
    expect(resumen(e)).toEqual(resumen(base));
    expect(m.funcion("t1/m1", "N")).toEqual({ tipo: "neutro" });
  });

  it("encuentra la tecla que une fase y neutro al cerrarse", () => {
    const e = cambiar(base, (x) => void tender(x, "tecla.m1_B", "lamp.B", "negro", 1.5));
    expect(modeloInstalacion(e).cortos).toHaveLength(1);
  });

  it("acepta escenas viejas, con red y piezas sueltas, y una escena vacía", () => {
    const e = crearEscenaVacia();
    poner(e, "red", "red");
    poner(e, "tm", "termomagnetico");
    poner(e, "toma", "toma");
    for (const p of ["L", "N"]) {
      tender(e, `red.${p}`, `tm.${p}_in`, "marron", 4);
      tender(e, `tm.${p}_out`, `toma.${p}`, "marron", 2.5);
    }
    tender(e, "red.PE", "toma.PE", "verdeAmarillo", 2.5);
    expect(resumen(e)).toEqual([["tomas", 1, 16]]);
    expect(modeloInstalacion(e).funcion("toma", "PE")).toEqual({ tipo: "tierra" });
    expect(modeloInstalacion(crearEscenaVacia()).circuitos).toEqual([]);
  });
});
