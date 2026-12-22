import { describe, expect, it } from "vitest";
import type { SeccionCable } from "../../../escena/tipos";
import { T } from "../../../textos";
import { ocupacion } from "./canalizacion";
import { Armador, Simulacion } from "./constructor.test-utils";
import { medir } from "./medicion";

/** Pilar → caja de derivación (empalmes) → pava, con caños de `largo` m cada uno. */
function instalacion(largo: number, seccion: SeccionCable = 2.5, diametro = "3/4") {
  const a = new Armador();
  a.agregar("pilar", {}, "pilar");
  a.agregar("cajaDerivacion", { conexiones: 3, union: "empalme" }, "caja");
  a.agregar("pava", {}, "pava");
  a.cable("pilar.L", "caja.c1_1").cable("pilar.N", "caja.c2_1").cable("caja.c1_1", "pava.L").cable("caja.c2_1", "pava.N");
  for (const c of a.escena.cables) c.seccionMm2 = seccion;
  a.escena.conductos = [
    { id: "x", desde: "pilar", hasta: "caja", parametros: { largo, diametro } },
    { id: "y", desde: "caja", hasta: "pava", parametros: { largo, diametro } },
  ];
  return a;
}

describe("caños", () => {
  it("el largo del cable es el de sus caños y de ahí sale la caída de tensión", () => {
    const r = new Simulacion(instalacion(20).escena).correr(0.1);
    expect(r.cables.cable1.largo).toBe(20);
    expect(r.cables.cable1.caida).toBeCloseTo(r.cables.cable1.corriente * ((0.0175 * 20) / 2.5), 4);
    const corto = new Simulacion(instalacion(1).escena).correr(0.1);
    expect(corto.componentes.pava.tension - r.componentes.pava.tension).toBeGreaterThan(4);
  });

  it("un cable más fino cae más", () => {
    const v = (s: SeccionCable) => new Simulacion(instalacion(20, s).escena).correr(0.1).componentes.pava.tension;
    expect(v(1)).toBeLessThan(v(4));
  });

  it("un cable directo que pasa por la caja suma los dos caños", () => {
    const a = instalacion(5).cable("pilar.PE", "pava.PE");
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.cables.cable5.largo).toBe(10);
    expect(r.conductos!.x.cantidad).toBe(3);
  });

  it("avisa si entran demasiados cables, y sigue andando", () => {
    const a = instalacion(5, 6, "5/8");
    for (let i = 0; i < 4; i++) a.escena.cables.push({ ...a.escena.cables[0], id: `extra${i}` });
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.conductos!.x.avisos).toEqual([T.electricidad.cano.lleno]);
    expect(r.conductos!.y.avisos).toBeUndefined();
    expect(r.componentes.pava.funcionando).toBe(true);
  });

  it("la ocupación crece con la cantidad y la sección, y baja con el diámetro", () => {
    expect(ocupacion("3/4", [2.5, 2.5, 2.5])).toBeLessThan(0.4);
    expect(ocupacion("3/4", [2.5, 2.5])).toBeLessThan(ocupacion("3/4", [2.5, 2.5, 2.5]));
    expect(ocupacion("3/4", [6])).toBeGreaterThan(ocupacion("3/4", [1.5]));
    expect(ocupacion("1", [6])).toBeLessThan(ocupacion("5/8", [6]));
  });

  it("los instrumentos miden con el mismo largo de cable", () => {
    const a = instalacion(20);
    const s = new Simulacion(a.escena);
    const r = s.correr(0.1);
    const v = medir(a.escena, s.estado, "multimetro", "tension", [
      { componenteId: "pava", borne: "L" },
      { componenteId: "pava", borne: "N" },
    ]);
    expect(v.valor).toBeCloseTo(r.componentes.pava.tension, 5);
  });
});

describe("caja de derivación", () => {
  it("cada conexión une sus cables y las conexiones no se tocan entre sí", () => {
    const r = new Simulacion(instalacion(1).escena).correr(0.1);
    expect(r.componentes.pava.funcionando).toBe(true);
    expect(r.componentes.caja.modulos!.c1.tension).toBeGreaterThan(200);
    expect(Math.abs(r.componentes.caja.modulos!.c2.tension)).toBeLessThan(5);
  });

  it("con borneras, cada una tiene cuatro bornes unidos", () => {
    const a = new Armador();
    a.agregar("pilar", {}, "pilar");
    a.agregar("cajaDerivacion", { conexiones: 2, union: "bornera" }, "caja");
    a.agregar("pava", {}, "pava");
    a.cable("pilar.L", "caja.c1_1").cable("caja.c1_4", "pava.L").cable("pilar.N", "caja.c2_2").cable("caja.c2_3", "pava.N");
    expect(new Simulacion(a.escena).correr(0.1).componentes.pava.funcionando).toBe(true);
  });

  it("si se le saca una conexión, sus cables quedan sueltos", () => {
    const a = instalacion(1);
    a.parametro("caja", "conexiones", 1);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.error).toBeNull();
    expect(r.componentes.pava.funcionando).toBe(false);
  });
});
