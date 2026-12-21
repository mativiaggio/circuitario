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
