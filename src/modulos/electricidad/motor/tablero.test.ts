import { describe, expect, it } from "vitest";
import { Armador, Simulacion } from "./constructor.test-utils";

describe("red con tensión variable", () => {
  it("la lámpara recibe la tensión elegida en la red", () => {
    const a = new Armador();
    const red = a.agregar("red", { tension: 170 }, "red");
    const lampara = a.agregar("lampara", { potencia: 60 }, "lampara");
    a.cable(`${red}.L`, `${lampara}.A`).cable(`${lampara}.B`, `${red}.N`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.componentes[lampara].tension).toBeGreaterThan(165);
    expect(r.componentes[lampara].tension).toBeLessThan(171);
  });
});

/** Red → protector de tensión → lámpara. */
function conProtector(tension: number) {
  const a = new Armador();
  const red = a.agregar("red", { tension }, "red");
  const pt = a.agregar("protectorTension", {}, "pt");
  const lampara = a.agregar("lampara", { potencia: 60 }, "lampara");
  a.cable(`${red}.L`, `${pt}.L_in`).cable(`${red}.N`, `${pt}.N_in`);
  a.cable(`${pt}.L_out`, `${lampara}.A`).cable(`${lampara}.B`, `${pt}.N_out`);
  return { a, pt, lampara };
}

describe("protector de tensión", () => {
  it("con 220 V deja pasar y muestra la tensión", () => {
    const { a, pt, lampara } = conProtector(220);
    const r = new Simulacion(a.escena).correr(0.5);
    expect(r.componentes[lampara].encendida).toBe(true);
    expect(r.componentes[pt].tension).toBeGreaterThan(215);
    expect(r.componentes[pt].corte ?? null).toBeNull();
  });

  it("con 255 V corta por alta tensión", () => {
    const { a, pt, lampara } = conProtector(255);
    const r = new Simulacion(a.escena).correr(0.5);
    expect(r.componentes[pt].corte).toBe("alta");
    expect(r.componentes[lampara].encendida).toBe(false);
  });

  it("con 170 V corta por baja tensión", () => {
    const { a, pt } = conProtector(170);
    expect(new Simulacion(a.escena).correr(0.5).componentes[pt].corte).toBe("baja");
  });

  it("cuando la tensión vuelve a lo normal, reconecta recién después de la espera", () => {
    const { a, pt, lampara } = conProtector(255);
    const sim = new Simulacion(a.escena);
    sim.correr(0.5);
    a.parametro("red", "tension", 220);
    let r = sim.correr(5);
    expect(r.componentes[lampara].encendida).toBe(false);
    expect(r.componentes[pt].corte).toBe("reconectando");
    expect(r.componentes[pt].reconexion).toBeGreaterThan(0);
    r = sim.correr(6);
    expect(r.componentes[lampara].encendida).toBe(true);
    expect(r.componentes[pt].corte ?? null).toBeNull();
  });
});
