import { expect, it } from "vitest";
import { coincide } from "./buscar";

it("no distingue acentos ni mayúsculas", () => {
  expect(coincide("Lámpara", "lampara")).toBe(true);
  expect(coincide("Caja de derivación con borneras", "DERIVACIÓN")).toBe(true);
});
it("pide todas las palabras, en cualquier orden", () => {
  expect(coincide("Tablero 24 módulos (2 filas)", "24 tablero")).toBe(true);
  expect(coincide("Tablero 24 módulos (2 filas)", "36 tablero")).toBe(false);
});
it("sin búsqueda entra todo", () => expect(coincide("Bornera", "  ")).toBe(true));
