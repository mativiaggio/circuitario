import { describe, expect, it } from "vitest";
import { crearEscenaVacia, type Escena } from "../escena/tipos";
import { pelarCable } from "./pelar";

function escena(): Escena {
  return {
    ...crearEscenaVacia(),
    componentes: [
      { id: "red", tipo: "red", x: 0, y: 0, parametros: {} },
      { id: "lamp", tipo: "lampara", x: 400, y: 0, parametros: {} },
    ],
    cables: [
      {
        id: "c1",
        desde: { componenteId: "red", borne: "L" },
        hasta: { componenteId: "lamp", borne: "A", flojo: true },
        color: "marron",
        seccionMm2: 2.5,
      },
    ],
  };
}

const punto = { tipo: "puntoPelado", borne: "1", ancho: 20, alto: 20 };

describe("pelarCable", () => {
  it("parte el cable en dos tramos unidos en un punto pelado ubicado donde se hizo clic", () => {
    const e = pelarCable(escena(), "c1", { x: 200, y: 50 }, punto, { punto: "p1", cable: "c2" });
    expect(e.componentes.at(-1)).toEqual({ id: "p1", tipo: "puntoPelado", x: 190, y: 40, parametros: {} });
    expect(e.cables).toEqual([
      { id: "c1", desde: { componenteId: "red", borne: "L" }, hasta: { componenteId: "p1", borne: "1" }, color: "marron", seccionMm2: 2.5 },
      { id: "c2", desde: { componenteId: "p1", borne: "1" }, hasta: { componenteId: "lamp", borne: "A", flojo: true }, color: "marron", seccionMm2: 2.5 },
    ]);
  });

  it("no cambia la escena original", () => {
    const original = escena();
    pelarCable(original, "c1", { x: 200, y: 50 }, punto, { punto: "p1", cable: "c2" });
    expect(original.cables).toHaveLength(1);
    expect(original.componentes).toHaveLength(2);
  });

  it("con un cable que no existe, no hace nada", () => {
    const e = escena();
    expect(pelarCable(e, "nada", { x: 0, y: 0 }, punto, { punto: "p1", cable: "c2" })).toBe(e);
  });
});
