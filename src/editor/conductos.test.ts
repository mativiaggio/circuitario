import { describe, expect, it } from "vitest";
import { crearEscenaVacia, type Cable } from "../escena/tipos";
import { dibujoDeRutas, hayConductoEntre } from "./conductos";

function escena(cables: number) {
  const e = crearEscenaVacia();
  e.componentes = ["a", "b"].map((id, i) => ({ id, tipo: "caja", x: i * 100, y: 0, parametros: {} }));
  e.conductos = [{ id: "k", desde: "a", hasta: "b", parametros: {} }];
  e.cables = Array.from({ length: cables }, (_, i): Cable => {
    const [de, a] = i % 2 ? ["b", "a"] : ["a", "b"];
    return { id: `c${i}`, desde: { componenteId: de, borne: "1" }, hasta: { componenteId: a, borne: "1" }, color: "marron", seccionMm2: 2.5 };
  });
  return e;
}

describe("cables dentro de un caño", () => {
  it("no se superponen, aunque lo recorran en sentidos opuestos", () => {
    const d = dibujoDeRutas(escena(3), () => 20);
    // c1 va al revés: su corrimiento se mide desde el otro lado.
    const lados = [d.get("c0")!.corrimientos[0], -d.get("c1")!.corrimientos[0], d.get("c2")!.corrimientos[0]];
    expect(lados).toEqual([-4, 0, 4]);
  });
  it("con muchos cables, se aprietan sin salirse del tubo", () => {
    const d = dibujoDeRutas(escena(21), () => 14);
    for (const r of d.values()) expect(Math.abs(r.corrimientos[0])).toBeLessThanOrEqual(5);
  });
  it("reconoce un caño repetido en cualquier sentido", () => {
    expect(hayConductoEntre(escena(0), "b", "a")).toBe(true);
    expect(hayConductoEntre(escena(0), "a", "z")).toBe(false);
  });
});
