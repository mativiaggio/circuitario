import { describe, expect, it } from "vitest";
import { CATALOGO } from "../modulos/electricidad/catalogo";
import { deserializar, serializar } from "./serializacion";
import { crearEscenaVacia, type Escena } from "./tipos";

function escenaCompleta(): Escena {
  const e = crearEscenaVacia();
  CATALOGO.forEach((d, i) => {
    e.componentes.push({ id: `c${i}`, tipo: d.tipo, x: i * 100, y: i * 10.5, parametros: { ...d.parametrosPorDefecto } });
  });
  e.cables.push({ id: "k1", desde: { componenteId: "c0", borne: "L" }, hasta: { componenteId: "c1", borne: "L_in" }, color: "rojo", seccionMm2: 1.5 });
  e.cables.push({ id: "k2", desde: { componenteId: "c0", borne: "PE" }, hasta: { componenteId: "c6", borne: "PE" }, color: "verdeAmarillo", seccionMm2: 2.5 });
  e.config.escalaMetrosPorPx = 0.05;
  return e;
}

describe("serialización", () => {
  it("CA-11: exportar e importar devuelve la misma escena", () => {
    const original = escenaCompleta();
    const r = deserializar(serializar(original));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.escena).toEqual(original);
  });

  it("JSON roto da error claro", () => {
    const r = deserializar("{no es json");
    expect(r).toEqual({ ok: false, error: expect.stringContaining("JSON") });
  });

  it("otra versión da error claro", () => {
    const r = deserializar(JSON.stringify({ ...escenaCompleta(), version: 2 }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/versión/);
  });

  it("cable a un componente inexistente es inválido", () => {
    const e = escenaCompleta();
    e.cables[0].hasta.componenteId = "no-existe";
    expect(deserializar(serializar(e)).ok).toBe(false);
  });

  it.each([
    ["sin componentes", { version: 1, modulo: "electricidad", config: { escalaMetrosPorPx: 0.02 } }],
    ["módulo equivocado", { version: 1, modulo: "gas", config: { escalaMetrosPorPx: 0.02 }, componentes: [], cables: [] }],
    ["escala negativa", { version: 1, modulo: "electricidad", config: { escalaMetrosPorPx: -1 }, componentes: [], cables: [] }],
    ["componente sin posición", { version: 1, modulo: "electricidad", config: { escalaMetrosPorPx: 0.02 }, componentes: [{ id: "a", tipo: "red", parametros: {} }], cables: [] }],
    ["ids repetidos", { version: 1, modulo: "electricidad", config: { escalaMetrosPorPx: 0.02 }, componentes: [{ id: "a", tipo: "red", x: 0, y: 0, parametros: {} }, { id: "a", tipo: "red", x: 0, y: 0, parametros: {} }], cables: [] }],
    ["no es objeto", [1, 2]],
  ])("rechaza %s", (_, datos) => {
    expect(deserializar(JSON.stringify(datos)).ok).toBe(false);
  });
});
