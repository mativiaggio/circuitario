import { describe, expect, it } from "vitest";
import { T } from "../../../textos";
import { Armador, Simulacion } from "./constructor.test-utils";

function base() {
  const a = new Armador();
  a.agregar("pilar", {}, "pilar");
  a.agregar("termomagnetico", { in: 16, curva: "C" }, "tm");
  a.cable("pilar.L", "tm.L_in").cable("pilar.N", "tm.N_in");
  return a;
}

describe("pilar", () => {
  it("el medidor suma cerca de 1 kWh con 1000 W durante una hora", () => {
    const a = base();
    a.agregar("toma", { potencia: 1000 }, "toma");
    a.cable("tm.L_out", "toma.L").cable("tm.N_out", "toma.N");
    const r = new Simulacion(a.escena).correr(3600, 1);
    expect(r.componentes.pilar.energia).toBeGreaterThan(0.97);
    expect(r.componentes.pilar.energia).toBeLessThan(1.03);
  });

  it("un cortocircuito aguas abajo abre el termomagnético y no quema el fusible", () => {
    const a = base().cable("tm.L_out", "tm.N_out");
    const s = new Simulacion(a.escena);
    s.correr(0.1);
    expect(s.estado.protecciones.tm.causa).toBe("cortocircuito");
    expect(s.estado.protecciones.pilar.disparado).toBe(false);
  });

  it("un cortocircuito en la salida del pilar quema el fusible; al reponerlo se vuelve a quemar", () => {
    const a = base().cable("pilar.L", "pilar.N");
    const s = new Simulacion(a.escena);
    const r = s.correr(0.1);
    expect(s.estado.protecciones.pilar.causa).toBe("cortocircuito");
    expect(r.componentes.pilar.tension).toBeCloseTo(0, 1);
    s.accion("pilar", "rearmar");
    s.correr(0.1);
    expect(s.estado.protecciones.pilar.disparado).toBe(true);
  });

  it("con el fusible afuera no hay tensión", () => {
    const a = base().parametro("pilar", "cerrado", false);
    expect(new Simulacion(a.escena).correr(0.1).componentes.pilar.tension).toBeCloseTo(0, 1);
  });

  it("sin jabalina, el borne de tierra no deriva nada; con jabalina, sí", () => {
    const armar = (conJabalina: boolean) => {
      const a = base();
      a.agregar("toma", { potencia: 0, falla: true }, "toma");
      a.cable("tm.L_out", "toma.L").cable("tm.N_out", "toma.N").cable("pilar.PE", "toma.PE");
      a.agregar("jabalina", { resistencia: 10 }, "jab");
      if (conJabalina) a.cable("jab.PE", "pilar.PE");
      return new Simulacion(a.escena).correr(0.1);
    };
    expect(armar(false).componentes.toma.tensionContacto).toBeGreaterThan(215);
    expect(armar(false).componentes.pilar.medidas).toContainEqual({ etiqueta: T.electricidad.pilar.tierra, valor: T.electricidad.pilar.sinTierra });
    expect(armar(true).componentes.jab.corriente).toBeGreaterThan(15);
  });
});
