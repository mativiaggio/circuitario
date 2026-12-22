import { describe, expect, it } from "vitest";
import { abreAlSeleccionar, alternar, formaDe, panelesIniciales } from "./disposicion";

describe("forma de la pantalla", () => {
  it.each([
    [1280, 720, "escritorio"],
    [1100, 700, "escritorio"],
    [1099, 768, "tablet"],
    [700, 1024, "tablet"],
    [699, 900, "celular"],
    [375, 812, "celular"],
    [844, 390, "celular"],
    [1280, 400, "escritorio"],
  ] as const)("%i × %i es %s", (ancho, alto, forma) => expect(formaDe(ancho, alto)).toBe(forma));
});

describe("paneles", () => {
  it("en escritorio arrancan los dos a la vista y en el resto ninguno", () => {
    expect(panelesIniciales("escritorio")).toEqual(["componentes", "propiedades"]);
    expect(panelesIniciales("tablet")).toEqual([]);
    expect(panelesIniciales("celular")).toEqual([]);
  });
  it("en escritorio cada panel se oculta por su cuenta", () => {
    expect(alternar(["componentes", "propiedades"], "componentes", "escritorio")).toEqual(["propiedades"]);
    expect(alternar(["propiedades"], "componentes", "escritorio")).toEqual(["propiedades", "componentes"]);
  });
  it("en tablet y celular hay uno abierto por vez, y el mismo botón lo cierra", () => {
    expect(alternar(["componentes"], "propiedades", "tablet")).toEqual(["propiedades"]);
    expect(alternar(["cable"], "herramientas", "celular")).toEqual(["herramientas"]);
    expect(alternar(["cable"], "cable", "celular")).toEqual([]);
  });
  it("solo en tablet la selección abre las propiedades", () => {
    expect(abreAlSeleccionar("tablet")).toBe(true);
    expect(abreAlSeleccionar("celular")).toBe(false);
    expect(abreAlSeleccionar("escritorio")).toBe(false);
  });
});
