import { describe, expect, it } from "vitest";
import { alternativas, largoConducto, rutasDeCables } from "./rutas";
import { deserializar, serializar } from "./serializacion";
import { crearEscenaVacia, type Escena } from "./tipos";

/** a —(3)— b —(4)— c, y un caño directo a —(20)— c. */
function escena(): Escena {
  const e = crearEscenaVacia();
  for (const [i, id] of ["a", "b", "c", "d"].entries()) e.componentes.push({ id, tipo: "caja", x: i * 100, y: 0, parametros: {} });
  const cano = (id: string, desde: string, hasta: string, largo: number) => ({ id, desde, hasta, parametros: { largo } });
  e.conductos = [cano("ab", "a", "b", 3), cano("cb", "c", "b", 4), cano("ac", "a", "c", 20)];
  e.cables = [
    { id: "k", desde: { componenteId: "a", borne: "1" }, hasta: { componenteId: "c", borne: "1" }, color: "marron", seccionMm2: 2.5 },
  ];
  return e;
}

describe("recorrido de los cables por los caños", () => {
  it("toma el camino más corto", () => {
    expect(rutasDeCables(escena()).get("k")).toEqual(["ab", "cb"]);
  });
  it("respeta el recorrido elegido, y [] es por fuera", () => {
    const e = escena();
    e.cables[0].ruta = ["ac"];
    expect(rutasDeCables(e).get("k")).toEqual(["ac"]);
    const f = escena();
    f.cables[0].ruta = [];
    expect(rutasDeCables(f).has("k")).toBe(false);
  });
  it("si el recorrido elegido pierde un caño, vuelve al más corto", () => {
    const e = escena();
    e.cables[0].ruta = ["ac"];
    e.conductos = e.conductos!.filter((c) => c.id !== "ac");
    expect(rutasDeCables(e).get("k")).toEqual(["ab", "cb"]);
  });
  it("sin caños entre los dos, va por fuera; un puente tampoco usa caños", () => {
    const e = escena();
    e.cables[0].hasta.componenteId = "d";
    expect(rutasDeCables(e).size).toBe(0);
    const f = escena();
    f.cables[0].hasta.componenteId = "a";
    expect(rutasDeCables(f).size).toBe(0);
    expect(rutasDeCables(crearEscenaVacia()).size).toBe(0);
  });
  it("lista los recorridos posibles, del más corto al más largo", () => {
    expect(alternativas(escena(), escena().cables[0]).map((x) => x.ruta)).toEqual([["ab", "cb"], ["ac"]]);
    expect(alternativas(escena(), escena().cables[0])[0].largo).toBe(7);
  });
  it("con largo 0 usa la distancia del dibujo", () => {
    const e = escena();
    e.conductos![0].parametros.largo = 0;
    expect(largoConducto(e, e.conductos![0])).toBeCloseTo(2, 5);
  });
});

describe("caños en el archivo", () => {
  it("se guardan y se recuperan, con el recorrido elegido", () => {
    const e = escena();
    e.cables[0].ruta = ["ac"];
    const r = deserializar(serializar(e));
    expect(r.ok && r.escena).toEqual(e);
  });
  it("una escena vieja, sin caños, se abre igual", () => {
    const e = crearEscenaVacia();
    const r = deserializar(serializar(e));
    expect(r.ok && r.escena).toEqual(e);
  });
  it.each([
    ["caño a un componente que no existe", (e: Escena) => (e.conductos![0].hasta = "zzz")],
    ["caño de un componente a sí mismo", (e: Escena) => (e.conductos![0].hasta = "a")],
    ["caños repetidos", (e: Escena) => (e.conductos![1].id = "ab")],
    ["lista de caños rota", (e: Escena) => ((e as unknown as { conductos: unknown }).conductos = "no")],
    ["recorrido roto", (e: Escena) => ((e.cables[0] as unknown as { ruta: unknown }).ruta = [1])],
  ])("rechaza: %s", (_n, romper) => {
    const e = escena();
    romper(e);
    expect(deserializar(serializar(e)).ok).toBe(false);
  });
});
