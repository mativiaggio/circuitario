import { describe, expect, it } from "vitest";
import { distribuirCables, type CableDibujado } from "./carriles";

const cable = (id: string, desde: string, asaDesde: string, hasta: string, asaHasta: string, xOtro = 0): CableDibujado => ({
  id, desde, asaDesde, hasta, asaHasta, xDesde: 0, xHasta: xOtro,
});

describe("distribuirCables", () => {
  it("un cable solo va por el medio", () => {
    const d = distribuirCables([cable("a", "red", "L", "tm", "entrada")]);
    expect(d.get("a")).toEqual({ abanicoDesde: 0, abanicoHasta: 0, carril: 0 });
  });

  it("los cables que llegan a la misma asa se abren en abanico, ordenados por de dónde vienen", () => {
    const cables: CableDibujado[] = [
      { id: "der", desde: "red", asaDesde: "N", xDesde: 200, hasta: "tm", asaHasta: "entrada", xHasta: 100 },
      { id: "izq", desde: "red", asaDesde: "L", xDesde: 50, hasta: "tm", asaHasta: "entrada", xHasta: 100 },
    ];
    const d = distribuirCables(cables);
    expect(d.get("izq")!.abanicoHasta).toBeLessThan(0);
    expect(d.get("der")!.abanicoHasta).toBeGreaterThan(0);
    expect(d.get("izq")!.abanicoHasta).toBe(-d.get("der")!.abanicoHasta);
    // Salen de bornes distintos: no hace falta abrirlos en el origen.
    expect(d.get("izq")!.abanicoDesde).toBe(0);
  });

  it("los cables entre los mismos dos componentes van por carriles distintos", () => {
    const d = distribuirCables([
      cable("a", "red", "L", "tm", "entrada"),
      cable("b", "red", "N", "tm", "entrada"),
      cable("c", "red", "PE", "lampara", "A"),
    ]);
    expect(d.get("a")!.carril).not.toBe(d.get("b")!.carril);
    expect(d.get("c")!.carril).toBe(0);
  });
});

import { puntosCable } from "./carriles";

describe("puntosCable", () => {
  const ARRIBA: [number, number] = [0, -1];
  const ABAJO: [number, number] = [0, 1];
  /** Alturas de los tramos horizontales. */
  const horizontales = (p: [number, number][]) => p.slice(1).filter((q, i) => q[1] === p[i][1] && q[0] !== p[i][0]).map((q) => q[1]);

  it("dos cables que entran por arriba a la misma altura van por carriles distintos", () => {
    const a = puntosCable([0, 100], ARRIBA, [200, 100], ARRIBA, -0.5)!;
    const b = puntosCable([20, 100], ARRIBA, [200, 100], ARRIBA, 0.5)!;
    expect(horizontales(a)).toHaveLength(1);
    expect(horizontales(a)[0]).toBeLessThan(100);
    expect(horizontales(a)[0]).not.toBe(horizontales(b)[0]);
  });

  it("de abajo hacia arriba, el carril corre el tramo del medio", () => {
    const a = puntosCable([0, 0], ABAJO, [100, 200], ARRIBA, 0)!;
    const b = puntosCable([0, 0], ABAJO, [100, 200], ARRIBA, 1)!;
    expect(horizontales(a)).toEqual([100]);
    expect(horizontales(b)).toEqual([110]);
  });

  it("si el destino queda para atrás, da la vuelta sin pasar por encima de las puntas", () => {
    const p = puntosCable([0, 200], ABAJO, [300, 0], ARRIBA, 0)!;
    expect(p[0]).toEqual([0, 200]);
    expect(p.at(-1)).toEqual([300, 0]);
    expect(p[1][1]).toBeGreaterThan(200);
    expect(p.at(-2)![1]).toBeLessThan(0);
  });

  it("bornes a los costados: lo mismo, girado", () => {
    const p = puntosCable([0, 0], [1, 0], [200, 50], [-1, 0], 1)!;
    expect(p.map((q) => q[0])).toContain(110);
  });

  it("un borne arriba y otro al costado: no se encarga", () => {
    expect(puntosCable([0, 0], ARRIBA, [100, 100], [1, 0], 0)).toBeNull();
  });
});

describe("puentes y abanico", () => {
  it("un puente dentro del componente no corre a los demás cables de esa asa", () => {
    const d = distribuirCables([
      cable("a", "red", "L", "tm", "entrada"),
      cable("p", "tm", "entrada", "tm", "entrada"),
    ]);
    expect(d.get("a")!.abanicoHasta).toBe(0);
  });
});
