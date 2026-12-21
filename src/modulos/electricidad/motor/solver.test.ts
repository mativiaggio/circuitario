import { describe, expect, it } from "vitest";
import { ErrorSolver, resolverCircuito, resolverSistema } from "./solver";

describe("solver MNA", () => {
  it("ley de Ohm: 10 V sobre 5 Ω da 2 A", () => {
    const s = resolverCircuito({
      cantidadNodos: 2,
      resistencias: [{ a: 1, b: 0, r: 5 }],
      fuentes: [{ a: 1, b: 0, v: 10 }],
      gmin: 0,
    });
    expect(s.tensiones[1]).toBeCloseTo(10);
    expect(s.corrientesFuentes[0]).toBeCloseTo(2);
  });

  it("divisor de tensión", () => {
    const s = resolverCircuito({
      cantidadNodos: 3,
      resistencias: [
        { a: 1, b: 2, r: 100 },
        { a: 2, b: 0, r: 300 },
      ],
      fuentes: [{ a: 1, b: 0, v: 220 }],
      gmin: 1e-9,
    });
    expect(s.tensiones[2]).toBeCloseTo(165, 3);
  });

  it("un nodo flotante queda en ≈ 0 V gracias a gmin", () => {
    const s = resolverCircuito({
      cantidadNodos: 3,
      resistencias: [{ a: 1, b: 0, r: 10 }],
      fuentes: [{ a: 1, b: 0, v: 5 }],
      gmin: 1e-9,
    });
    expect(Math.abs(s.tensiones[2])).toBeLessThan(1e-9);
  });

  it("circuito vacío", () => {
    const s = resolverCircuito({ cantidadNodos: 1, resistencias: [], fuentes: [], gmin: 1e-9 });
    expect(s.tensiones).toEqual([0]);
  });

  it("sistema singular tira ErrorSolver", () => {
    expect(() => resolverSistema([[0, 0], [0, 0]], [1, 1])).toThrow(ErrorSolver);
  });

  it("resistencia inválida tira ErrorSolver", () => {
    expect(() =>
      resolverCircuito({ cantidadNodos: 2, resistencias: [{ a: 1, b: 0, r: 0 }], fuentes: [], gmin: 1e-9 }),
    ).toThrow(ErrorSolver);
  });
});
