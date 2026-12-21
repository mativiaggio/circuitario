import { describe, expect, it } from "vitest";
import { Armador, Simulacion } from "./constructor.test-utils";

/** Red → punto pelado → lámpara, con la fase pasando por el punto. */
function conPelado(parametros: Record<string, string | number | boolean> = {}) {
  const a = new Armador();
  const red = a.agregar("red", {}, "red");
  const p = a.agregar("puntoPelado", parametros, "p");
  const lampara = a.agregar("lampara", { potencia: 60 }, "lampara");
  a.cable(`${red}.L`, `${p}.1`).cable(`${p}.1`, `${lampara}.A`).cable(`${lampara}.B`, `${red}.N`);
  return { a, red, p, lampara };
}

describe("punto pelado", () => {
  it("une los tramos del cable: la lámpara enciende", () => {
    const { a, lampara } = conPelado();
    expect(new Simulacion(a.escena).correr(0.1).componentes[lampara].encendida).toBe(true);
  });

  it("otro cable empalmado en el punto pelado también recibe la fase", () => {
    const { a, red, p } = conPelado();
    const otra = a.agregar("lampara", { potencia: 60 }, "otra");
    a.cable(`${p}.1`, `${otra}.A`).cable(`${otra}.B`, `${red}.N`);
    expect(new Simulacion(a.escena).correr(0.1).componentes[otra].encendida).toBe(true);
  });

  it("sin cinta y con fase, avisa que está sin aislar", () => {
    const { a, p } = conPelado();
    const r = new Simulacion(a.escena).correr(0.1).componentes[p];
    expect(r.tension).toBeGreaterThan(200);
    expect(r.avisos?.join(" ")).toMatch(/sin aislar/i);
  });

  it("con cinta no hay aviso", () => {
    const { a, p } = conPelado({ aislado: true });
    expect(new Simulacion(a.escena).correr(0.1).componentes[p].avisos ?? []).toEqual([]);
  });

  it("tocarlo sin cinta hace pasar corriente por la persona", () => {
    const { a, p } = conPelado();
    const sim = new Simulacion(a.escena);
    sim.accion(p, "tocar");
    const r = sim.correr(0.1).componentes[p];
    expect(r.tocando).toBe(true);
    expect(r.corrientePersona).toBeGreaterThan(0.1);
    expect(r.avisos?.length).toBeGreaterThan(1);
  });

  it("tocarlo con la cinta puesta no hace nada", () => {
    const { a, p } = conPelado({ aislado: true });
    const sim = new Simulacion(a.escena);
    sim.accion(p, "tocar");
    expect(sim.correr(0.1).componentes[p].corrientePersona ?? 0).toBe(0);
  });
});

describe("pelar un cable con un borne quemado", () => {
  it("el borne quemado del otro tramo sigue quemado (el contacto es el mismo)", async () => {
    const { pelarCable } = await import("../../../editor/pelar");
    const a = new Armador();
    const red = a.agregar("red", {}, "red");
    const tm = a.agregar("termomagnetico", { corriente: 32 }, "tm");
    const toma = a.agregar("toma", { enchufado: true, potencia: 2000 }, "toma");
    a.cable(`${red}.L`, `${tm}.L_in`).cable(`${red}.N`, `${tm}.N_in`);
    a.cable(`${tm}.L_out`, `${toma}.L`).cable(`${toma}.N`, `${tm}.N_out`);
    const fase = a.escena.cables[2];
    fase.hasta.flojo = true;
    const sim = new Simulacion(a.escena);
    expect(sim.correr(60).componentes[toma].bornesQuemados).toEqual(["L"]);
    const pelada = pelarCable(a.escena, fase.id, { x: 0, y: 0 }, { tipo: "puntoPelado", borne: "1", ancho: 24, alto: 24 }, { punto: "p", cable: "c-nuevo" });
    a.escena.componentes = pelada.componentes;
    a.escena.cables = pelada.cables;
    const r = sim.correr(0.1);
    expect(r.componentes[toma].bornesQuemados).toEqual(["L"]);
    expect(r.componentes[toma].potencia ?? 0).toBeLessThan(1);
  });
});
