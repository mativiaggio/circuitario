import { describe, expect, it } from "vitest";
import type { PuntaCable } from "../../tipos";
import { BORNE_ENTRADA } from "../../../escena/tipos";
import { claveDePunta, eleccionValida, puentesDe } from "./eleccion";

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

describe("puentesDe", () => {
  const punta = (cableId: string, extremo: "desde" | "hasta", borne: string, puente = true): PuntaCable => ({
    cableId, extremo, borne, puente, color: "rojo", origen: "", flojo: false,
  });

  it("junta las dos puntas de cada puente en una entrada, con sus bornes", () => {
    const puntas = [
      punta("p1", "desde", "f1c1_L_out"),
      punta("p1", "hasta", "f1c3_L_in"),
      punta("c9", "hasta", "f1c1_L_in", false),
      punta("p2", "desde", BORNE_ENTRADA),
      punta("p2", "hasta", BORNE_ENTRADA),
    ];
    expect(puentesDe(puntas)).toEqual([
      { cableId: "p1", color: "rojo", bornes: ["f1c1_L_out", "f1c3_L_in"] },
      { cableId: "p2", color: "rojo", bornes: [BORNE_ENTRADA, BORNE_ENTRADA] },
    ]);
  });

  it("sin puentes, la lista está vacía", () => {
    expect(puentesDe([punta("c1", "desde", "L", false)])).toEqual([]);
  });
});
