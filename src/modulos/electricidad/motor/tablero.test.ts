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

import { bornesContenedor, modulosTablero } from "./contenedores";

describe("tablero a medida", () => {
  const tablero = (parametros: Record<string, string | number | boolean>) => ({
    id: "tab", tipo: "tablero", x: 0, y: 0, parametros: { filas: 1, ...parametros },
  });

  it("ubica los aparatos por fila y columna; ignora los que se superponen o no entran", () => {
    const t = tablero({ f1c1: "termomagnetico", f1c2: "diferencial", f1c3: "diferencial", f1c12: "protectorTension", f2c1: "termomagnetico" });
    expect(modulosTablero(t).map((m) => m.lugar)).toEqual(["f1c1", "f1c3"]);
    const ids = bornesContenedor(t).map((b) => b.id);
    expect(ids).toContain("f1c1_L_in");
    expect(ids).toContain("f1c3_N_out");
    expect(ids).toHaveLength(8);
  });

  it("protector, termomagnético y lámpara cableados dentro del tablero", () => {
    const a = new Armador();
    const red = a.agregar("red", { tension: 220 }, "red");
    const tab = a.agregar("tablero", { filas: 1, f1c1: "protectorTension", f1c3: "termomagnetico", f1c5: "barraNeutro" }, "tab");
    const lampara = a.agregar("lampara", { potencia: 60 }, "lampara");
    a.cable(`${red}.L`, `${tab}.f1c1_L_in`).cable(`${red}.N`, `${tab}.f1c1_N_in`);
    a.cable(`${tab}.f1c1_L_out`, `${tab}.f1c3_L_in`).cable(`${tab}.f1c1_N_out`, `${tab}.f1c3_N_in`);
    a.cable(`${tab}.f1c3_N_out`, `${tab}.f1c5_1`);
    a.cable(`${tab}.f1c3_L_out`, `${lampara}.A`).cable(`${lampara}.B`, `${tab}.f1c5_4`);
    const sim = new Simulacion(a.escena);
    let r = sim.correr(0.5);
    expect(r.componentes[lampara].encendida).toBe(true);
    expect(r.componentes[tab].modulos?.f1c1?.tension).toBeGreaterThan(215);

    a.parametro(tab, "f1c3_cerrado", false);
    r = sim.correr(0.5);
    expect(r.componentes[lampara].encendida).toBe(false);

    a.parametro(tab, "f1c3_cerrado", true);
    a.parametro(red, "tension", 255);
    r = sim.correr(0.5);
    expect(r.componentes[tab].modulos?.f1c1?.corte).toBe("alta");
    expect(r.componentes[lampara].encendida).toBe(false);
  });

  it("el botón de prueba de un diferencial del tablero lo dispara", () => {
    const a = new Armador();
    const red = a.agregar("red", {}, "red");
    const tab = a.agregar("tablero", { filas: 2, f2c7: "diferencial" }, "tab");
    a.cable(`${red}.L`, `${tab}.f2c7_L_in`).cable(`${red}.N`, `${tab}.f2c7_N_in`);
    const sim = new Simulacion(a.escena);
    sim.correr(0.1);
    sim.accion(tab, "test@f2c7");
    expect(sim.correr(0.1).componentes[tab].modulos?.f2c7?.disparado).toBe(true);
  });
});

import { cambiosAlPoner } from "./tablero";

describe("sacar, volver a poner y reemplazar aparatos", () => {
  it("un protector vuelto a poner, con los valores vacíos que dejó el anterior, funciona con sus valores de fábrica", () => {
    const a = new Armador();
    const red = a.agregar("red", { tension: 220 }, "red");
    const tab = a.agregar("tablero", { filas: 1, f1c1: "protectorTension", f1c1_alta: "", f1c1_baja: "", f1c1_espera: "" }, "tab");
    a.cable(`${red}.L`, `${tab}.f1c1_L_in`).cable(`${red}.N`, `${tab}.f1c1_N_in`);
    expect(new Simulacion(a.escena).correr(0.5).componentes[tab].modulos?.f1c1?.corte ?? null).toBeNull();
  });

  it("un termomagnético con calibre vacío usa el de fábrica y no dispara", () => {
    const a = new Armador();
    const red = a.agregar("red", { tension: 220 }, "red");
    const tab = a.agregar("tablero", { filas: 1, f1c1: "termomagnetico", f1c1_in: "", f1c1_curva: "" }, "tab");
    const lampara = a.agregar("lampara", { potencia: 60 }, "lampara");
    a.cable(`${red}.L`, `${tab}.f1c1_L_in`).cable(`${red}.N`, `${tab}.f1c1_N_in`);
    a.cable(`${tab}.f1c1_L_out`, `${lampara}.A`).cable(`${lampara}.B`, `${tab}.f1c1_N_out`);
    expect(new Simulacion(a.escena).correr(1).componentes[lampara].encendida).toBe(true);
  });

  it("un aparato nuevo en el lugar de otro arranca como nuevo, sin heredar el disparo", () => {
    const a = new Armador();
    const red = a.agregar("red", {}, "red");
    const tab = a.agregar("tablero", { filas: 1, f1c3: "diferencial" }, "tab");
    a.cable(`${red}.L`, `${tab}.f1c3_L_in`).cable(`${red}.N`, `${tab}.f1c3_N_in`);
    const sim = new Simulacion(a.escena);
    sim.correr(0.1);
    sim.accion(tab, "test@f1c3");
    expect(sim.correr(0.1).componentes[tab].modulos?.f1c3?.disparado).toBe(true);
    a.parametro(tab, "f1c3", "termomagnetico");
    expect(sim.correr(0.1).componentes[tab].modulos?.f1c3?.disparado).toBe(false);
  });

  it("al poner o sacar un aparato se borran los ajustes del que estaba", () => {
    const c = { id: "tab", tipo: "tablero", x: 0, y: 0, parametros: { filas: 1, f1c3: "termomagnetico", f1c3_in: 25, f1c3_cerrado: false, f1c5: "diferencial", f1c5_cerrado: false } };
    expect(cambiosAlPoner(c, "f1c3", "diferencial")).toEqual({ f1c3: "diferencial", f1c3_in: "", f1c3_cerrado: "" });
    expect(cambiosAlPoner(c, "f1c3", null)).toEqual({ f1c3: "", f1c3_in: "", f1c3_cerrado: "" });
  });
});
