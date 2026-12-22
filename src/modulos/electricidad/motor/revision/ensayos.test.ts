import { describe, expect, it } from "vitest";
import type { Escena } from "../../../../escena/tipos";
import { ENSAYOS } from "./ensayos";
import { modeloInstalacion } from "./modelo";
import { cable, cambiar, comp, instalacionCorrecta, instalacionTrifasica, poner, quitarCable, tender } from "./referencia.test-utils";

const base = instalacionCorrecta();
const defectos = (e: Escena) => {
  const m = modeloInstalacion(e);
  return ENSAYOS.filter((r) => r.aplica(m) && r.revisar(m).length > 0).map((r) => r.id);
};
const de = (f: (e: Escena) => void) => defectos(cambiar(base, f));
const largo = (e: Escena, id: string, metros: number) => void (e.conductos!.find((c) => c.id === id)!.parametros.largo = metros);

/** Cambia la lámpara por una bomba directa a la térmica de luces. */
const conBomba = (metros: number, arranque = 10) => (e: Escena) => {
  e.componentes = e.componentes.filter((c) => c.id !== "lamp");
  poner(e, "lamp", "bomba", { potencia: 1500, arranque });
  comp(e, "tab").parametros.f1c5_curva = "B";
  comp(e, "tecla").parametros.m1 = "vacio";
  for (const id of ["tab.f1c5_L_out>tecla.m1_A", "tecla.m1_B>lamp.A", "tab.f1c5_N_out>lamp.B"]) quitarCable(e, id);
  tender(e, "tab.f1c5_L_out", "lamp.L", "marron", 2.5);
  tender(e, "tab.f1c5_N_out", "lamp.N", "celeste", 2.5);
  tender(e, "tab.f1c11_4", "lamp.PE", "verdeAmarillo", 2.5);
  largo(e, "tab=tecla", metros);
  largo(e, "tecla=lamp", 0.1);
};

describe("ensayos", () => {
  it("las instalaciones de referencia pasan todos", () => {
    expect(defectos(base)).toEqual([]);
    expect(defectos(instalacionTrifasica(true))).toEqual([]);
  });

  it("ensayo-fuga: sin diferencial o sin tierra no corta", () => {
    expect(de((e) => {
      for (const p of ["L", "N"]) {
        quitarCable(e, `tab.f1c3_${p}_out>tab.f1c7_${p}_in`);
        tender(e, `tab.f1c1_${p}_out`, `tab.f1c7_${p}_in`, "marron", 4);
      }
    })).toEqual(["ensayo-fuga"]);
    expect(de((e) => quitarCable(e, "t1.m1_PE>t2.m1_PE"))).toEqual(["ensayo-fuga"]);
  });

  it("ensayo-fuga: da igual que esté todo apagado, abierto o con una falla cargada", () => {
    expect(de((e) => {
      Object.assign(comp(e, "tab").parametros, { f1c1_cerrado: false, f1c3_cerrado: false });
      comp(e, "pilar").parametros.cerrado = false;
      comp(e, "t1").parametros.m1_falla = true;
    })).toEqual([]);
  });

  it("ensayo-corto: 80 m de 1,5 mm² con 25 A curva C no corta al instante", () => {
    expect(de((e) => {
      comp(e, "tab").parametros.f1c5_in = 25;
      largo(e, "tab=tecla", 80);
    })).toEqual(["ensayo-corto"]);
  });

  it("ensayo-corto: prueba la carga más lejana", () => {
    const m = modeloInstalacion(cambiar(base, (e) => largo(e, "t1=t2", 100)));
    const d = ENSAYOS.find((r) => r.id === "ensayo-corto")!.revisar(m);
    expect(d.flatMap((x) => x.lugares)).toEqual([{ componenteId: "t2" }]);
  });

  it("caida-tension: 40 m de 1,5 mm² pasa el 3 % con 2000 W y también vacío; a 15 m, no", () => {
    const con = (extra: object, metros = 40) => de((e) => {
      const ids = ["tab.f1c7_L_out>t1.m1_L", "tab.f1c7_N_out>t1.m1_N"];
      ids.forEach((id) => (cable(e, id).seccionMm2 = 1.5));
      largo(e, "tab=t1", metros);
      comp(e, "tab").parametros.f1c7_curva = "B"; // con curva C, a esa distancia también falla el cortocircuito
      Object.assign(comp(e, "t1").parametros, { m1_enchufado: true, m1_potencia: 2000 }, extra);
    });
    expect(con({})).toEqual(["caida-tension"]);
    expect(con({ m1_enchufado: false })).toEqual(["caida-tension"]);
    expect(con({}, 15)).toEqual([]);
  });

  it("caidas de un circuito solo de motores: hasta 5 % andando y 15 % al arrancar", () => {
    expect(de(conBomba(80, 3))).toEqual([]); // 3,5 % y 10 %
    expect(de(conBomba(130, 3))).toEqual(["caida-tension"]);
    expect(de(conBomba(80, 10))).toContain("caida-arranque");
  });

  it("ensaya una luz con dos llaves de combinación en cualquier posición", () => {
    const con = (p1: number, p2: number, metros: number) => de((e) => {
      comp(e, "tab").parametros.f1c5_in = 25;
      comp(e, "tecla").parametros = { ...comp(e, "tecla").parametros, m1: "combinacion", m3: "combinacion", m1_posicion: p1, m3_posicion: p2 };
      quitarCable(e, "tab.f1c5_L_out>tecla.m1_A");
      quitarCable(e, "tecla.m1_B>lamp.A");
      tender(e, "tab.f1c5_L_out", "tecla.m1_C", "marron", 1.5);
      tender(e, "tecla.m1_1", "tecla.m3_1", "negro", 1.5);
      tender(e, "tecla.m1_2", "tecla.m3_2", "negro", 1.5);
      tender(e, "tecla.m3_C", "lamp.A", "negro", 1.5);
      largo(e, "tab=tecla", metros);
    });
    for (const [a, b] of [[1, 1], [1, 2], [2, 1], [2, 2]]) {
      expect(con(a, b, 5)).toEqual([]);
      expect(con(a, b, 80)).toEqual(["ensayo-corto"]);
    }
  });
});
