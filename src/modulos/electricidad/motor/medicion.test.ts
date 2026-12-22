import { describe, expect, it } from "vitest";
import { T } from "../../../textos";
import { Armador, Simulacion } from "./constructor.test-utils";
import { medir } from "./medicion";

function circuito() {
  const a = new Armador();
  const red = a.agregar("red", {}, "red");
  const tm = a.agregar("termomagnetico", {}, "tm");
  const llave = a.agregar("llave1", { cerrada: true }, "llave");
  const lamp = a.agregar("lampara", { potencia: 100 }, "lamp");
  a.cable(`${red}.L`, `${tm}.L_in`).cable(`${red}.N`, `${tm}.N_in`);
  a.cable(`${tm}.L_out`, `${llave}.A`).cable(`${llave}.B`, `${lamp}.A`).cable(`${lamp}.B`, `${tm}.N_out`);
  const s = new Simulacion(a.escena);
  s.correr(0.1);
  const b = (x: string) => ({ componenteId: x.split(".")[0], borne: x.split(".")[1] });
  return {
    a,
    s,
    volt: (x: string, y: string) => medir(a.escena, s.estado, "multimetro", "tension", [b(x), b(y)]),
    cont: (x: string, y: string) => medir(a.escena, s.estado, "multimetro", "continuidad", [b(x), b(y)]),
    busca: (x: string) => medir(a.escena, s.estado, "buscapolo", undefined, [b(x)]),
  };
}
const M = T.electricidad.medicion;

describe("multímetro", () => {
  it("mide 220 V entre fase y neutro, y nada entre dos puntos unidos", () => {
    const c = circuito();
    expect(c.volt("tm.L_out", "tm.N_out").valor).toBeCloseTo(220, 0);
    expect(c.volt("llave.A", "llave.B").valor).toBeCloseTo(0, 1);
  });
  it("sobre una llave abierta aparece la tensión completa", () => {
    const c = circuito();
    c.a.parametro("llave", "cerrada", false);
    expect(c.volt("llave.A", "llave.B").valor).toBeCloseTo(220, 0);
  });
  it("la continuidad no mide con tensión", () => {
    const r = circuito().cont("tm.L_out", "tm.N_out");
    expect(r.tono).toBe("peligro");
    expect(r.detalle).toBe(M.conTension);
  });
  it("sin tensión, la continuidad distingue cable, carga y circuito abierto", () => {
    const c = circuito();
    c.a.parametro("tm", "cerrado", false);
    expect(c.cont("tm.L_out", "llave.B").tono).toBe("activo");
    const lampara = c.cont("tm.L_out", "tm.N_out");
    expect(lampara.valor).toBeCloseTo(484, 0);
    expect(lampara.tono).toBe("normal");
    c.a.parametro("llave", "cerrada", false);
    expect(c.cont("tm.L_out", "tm.N_out").texto).toBe(M.abierto);
  });
  it("las dos puntas en el mismo borne: continuidad de 0 Ω", () => {
    const c = circuito();
    c.a.parametro("tm", "cerrado", false);
    expect(c.cont("lamp.A", "lamp.A").valor).toBe(0);
  });
  it("con una punta sin apoyar o en un borne borrado, no hay lectura", () => {
    const c = circuito();
    expect(medir(c.a.escena, c.s.estado, "multimetro", "tension", []).valor).toBeNull();
    expect(c.volt("tm.L_out", "noexiste.A").valor).toBeNull();
    expect(c.volt("tm.L_out", "lamp.Z").valor).toBeNull();
  });
});

describe("pinza y buscapolo", () => {
  it("la pinza lee la corriente del cable", () => {
    const c = circuito();
    const r = medir(c.a.escena, c.s.estado, "pinzaAmperimetrica", undefined, [{ cableId: "cable4" }]);
    expect(r.valor).toBeCloseTo(0.455, 2);
    expect(medir(c.a.escena, c.s.estado, "pinzaAmperimetrica", undefined, [{ cableId: "no" }]).valor).toBeNull();
  });
  it("el buscapolo prende en la fase y no en el neutro", () => {
    const c = circuito();
    expect(c.busca("tm.L_out").tono).toBe("activo");
    expect(c.busca("tm.N_out").tono).toBe("normal");
  });
  it("con el neutro cortado, prende del otro lado de la lámpara", () => {
    const c = circuito();
    c.a.escena.cables = c.a.escena.cables.filter((x) => x.id !== "cable5");
    expect(c.busca("lamp.B").tono).toBe("activo");
  });
});

it("mide en los bornes de adentro de una caja y de un tablero", () => {
  const a = new Armador();
  a.agregar("red", {}, "red");
  a.agregar("caja", { m1: "toma" }, "caja");
  a.agregar("tablero", { f1c1: "termomagnetico" }, "tab");
  a.cable("red.L", "tab.f1c1_L_in").cable("red.N", "tab.f1c1_N_in");
  a.cable("tab.f1c1_L_out", "caja.m1_L").cable("tab.f1c1_N_out", "caja.m1_N");
  const s = new Simulacion(a.escena);
  s.correr(0.1);
  const v = medir(a.escena, s.estado, "multimetro", "tension", [
    { componenteId: "tab", borne: "f1c1_L_out" },
    { componenteId: "caja", borne: "m1_N" },
  ]);
  expect(v.valor).toBeCloseTo(220, 0);
});
