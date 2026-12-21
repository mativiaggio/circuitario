import { describe, expect, it } from "vitest";
import type { PuntaCable } from "../../tipos";
import { claveDePunta, eleccionValida } from "./eleccion";

const punta = (cableId: string, borne: string): PuntaCable => ({
  cableId,
  extremo: "hasta",
  color: "marron",
  origen: "TM · L",
  borne,
  flojo: false,
});

describe("cable elegido en el interior", () => {
  it("sigue elegido mientras exista y esté suelto", () => {
    expect(eleccionValida("c1|hasta", [punta("c1", "entrada")])).toBe("c1|hasta");
  });
  it("se descarta si el cable ya no existe (deshacer o borrar)", () => {
    expect(eleccionValida("c1|hasta", [punta("c2", "entrada")])).toBeNull();
  });
  it("se descarta si la punta ya está en un tornillo", () => {
    expect(eleccionValida("c1|hasta", [punta("c1", "L")])).toBeNull();
  });
  it("clave", () => {
    expect(claveDePunta(punta("c1", "L"))).toBe("c1|hasta");
  });
});
