import { describe, expect, it } from "vitest";
import { actualizarContacto, claveContacto, firmaContacto, type EstadoContacto } from "./contactos";

function correrHastaQuemar(corriente: number, maximo: number): number | null {
  let c: EstadoContacto | undefined;
  for (let t = 0; t < maximo; t += 0.1) {
    c = actualizarContacto(c, "L|1", corriente, true, 0.1);
    if (c.quemado) return t;
  }
  return null;
}

describe("contactos", () => {
  it("clave y firma", () => {
    expect(claveContacto("c1", "hasta")).toBe("c1:hasta");
    expect(firmaContacto({ componenteId: "x", borne: "L", flojo: true })).toBe("x.L|1");
    expect(firmaContacto({ componenteId: "x", borne: "N" })).toBe("x.N|0");
  });

  it("firme: no se calienta", () => {
    expect(actualizarContacto(undefined, "L|0", 10, false, 1).temperatura).toBe(0);
  });

  it("flojo con 4,5 A se quema entre 25 y 45 s", () => {
    const t = correrHastaQuemar(4.5, 120);
    expect(t).not.toBeNull();
    expect(t!).toBeGreaterThan(25);
    expect(t!).toBeLessThan(45);
  });

  it("flojo con 0,27 A no se quema en 10 min", () => {
    expect(correrHastaQuemar(0.27, 600)).toBeNull();
  });

  it("quemado sigue quemado aunque no circule corriente", () => {
    const quemado = { temperatura: 60, quemado: true, firma: "L|1" };
    expect(actualizarContacto(quemado, "L|1", 0, true, 0.1).quemado).toBe(true);
  });

  it("cambiar la firma lo deja como nuevo", () => {
    const quemado = { temperatura: 60, quemado: true, firma: "L|1" };
    expect(actualizarContacto(quemado, "L|0", 0, false, 0.1)).toEqual({ temperatura: 0, quemado: false, firma: "L|0" });
  });
});
