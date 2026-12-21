import { describe, expect, it } from "vitest";
import { T } from "../../../textos";
import { Armador, Simulacion } from "./constructor.test-utils";
import { accion } from "./paso";
import { bornesCaja } from "./cajas";
import { expandirContenedores as expandirCajas } from "./contenedores";

/** Red → TM, con la salida del TM lista para colgar la caja. */
function base(parametrosCaja: Record<string, string | number | boolean>) {
  const a = new Armador();
  const red = a.agregar("red", {}, "red");
  const tm = a.agregar("termomagnetico", {}, "tm");
  a.cable(`${red}.L`, `${tm}.L_in`).cable(`${red}.N`, `${tm}.N_in`);
  const caja = a.agregar("caja", parametrosCaja, "caja");
  return { a, tm, caja };
}

describe("bornes de la caja", () => {
  it("5x10 con tecla, combinación y toma", () => {
    const { a, caja } = base({ m1: "punto", m2: "combinacion", m3: "toma" });
    const c = a.escena.componentes.find((x) => x.id === caja)!;
    expect(bornesCaja(c).map((b) => b.id)).toEqual(["m1_A", "m1_B", "m2_C", "m2_1", "m2_2", "m3_L", "m3_PE", "m3_N"]);
  });
  it("lugares vacíos y lugares que no entran en 5x10 no tienen bornes", () => {
    const { a, caja } = base({ tamano: "5x10", m1: "vacio", m2: "punto", m4: "toma" });
    const c = a.escena.componentes.find((x) => x.id === caja)!;
    expect(bornesCaja(c).map((b) => b.id)).toEqual(["m2_A", "m2_B"]);
  });
  it("10x10 usa los seis lugares", () => {
    const { a, caja } = base({ tamano: "10x10", m6: "punto" });
    const c = a.escena.componentes.find((x) => x.id === caja)!;
    expect(bornesCaja(c).map((b) => b.id)).toContain("m6_A");
  });
  it("la expansión agrega los módulos de la caja y reescribe las puntas", () => {
    const { a, tm, caja } = base({ m1: "punto" });
    a.cable(`${tm}.L_out`, `${caja}.m1_A`);
    const { escena } = expandirCajas(a.escena);
    expect(escena.componentes.map((c) => c.id)).toContain("caja/m1");
    expect(escena.cables.at(-1)!.hasta).toEqual({ componenteId: "caja/m1", borne: "A" });
  });
});

describe("caja con bastidor en la simulación", () => {
  it("una toma recién puesta no tiene nada enchufado", () => {
    const { a, tm, caja } = base({ m1: "toma" });
    a.cable(`${tm}.L_out`, `${caja}.m1_L`).cable(`${caja}.m1_N`, `${tm}.N_out`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.componentes[caja].modulos?.m1?.potencia ?? 0).toBeLessThan(1);
    a.parametro(caja, "m1_enchufado", true);
    expect(new Simulacion(a.escena).correr(0.1).componentes[caja].modulos?.m1?.potencia).toBeGreaterThan(900);
  });

  it("tecla de un punto enciende la lámpara", () => {
    const { a, tm, caja } = base({ m1: "punto", m1_cerrada: true });
    const lampara = a.agregar("lampara", { potencia: 60 }, "lampara");
    a.cable(`${tm}.L_out`, `${caja}.m1_A`).cable(`${caja}.m1_B`, `${lampara}.A`).cable(`${lampara}.B`, `${tm}.N_out`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.error).toBeNull();
    expect(r.componentes[lampara].encendida).toBe(true);
    expect(r.componentes[caja].modulos?.m1).toBeDefined();
    a.parametro(caja, "m1_cerrada", false);
    expect(new Simulacion(a.escena).correr(0.1).componentes[lampara].encendida).toBe(false);
  });

  it("puente de fase entre teclas: la segunda tecla también comanda su lámpara", () => {
    const { a, tm, caja } = base({ m1: "punto", m2: "punto", m2_cerrada: true });
    const lampara = a.agregar("lampara", { potencia: 60 }, "lampara");
    a.cable(`${tm}.L_out`, `${caja}.m1_A`).cable(`${caja}.m1_A`, `${caja}.m2_A`);
    a.cable(`${caja}.m2_B`, `${lampara}.A`).cable(`${lampara}.B`, `${tm}.N_out`);
    expect(new Simulacion(a.escena).correr(0.1).componentes[lampara].encendida).toBe(true);
  });

  it("punta en un borne que ya no existe: queda sin conectar", () => {
    const { a, tm, caja } = base({ m1: "vacio" });
    a.cable(`${tm}.L_out`, `${caja}.m1_A`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.error).toBeNull();
    const cable = a.escena.cables.at(-1)!;
    expect(r.cables[cable.id].medidas.map((m) => m.valor)).toContain(T.electricidad.sinConectar);
  });

  it("toma de la caja con fase en ⏚: tocar la carcasa de ese módulo da corriente por la persona", () => {
    const { a, tm, caja } = base({ m3: "toma" });
    a.cable(`${tm}.L_out`, `${caja}.m3_PE`);
    const sim = new Simulacion(a.escena);
    sim.estado = accion(sim.estado, caja, "tocar@m3");
    const r = sim.correr(0.1);
    expect(r.componentes[caja].modulos?.m3?.tocando).toBe(true);
    expect(r.componentes[caja].modulos?.m3?.corrientePersona ?? 0).toBeGreaterThan(0.1);
    expect(r.componentes[caja].avisos?.some((x) => x.includes(T.electricidad.avisos.carcasaConTension))).toBe(true);
  });

  it("borne flojo de una tecla: se quema y se informa con el id de la caja", () => {
    const { a, tm, caja } = base({ m1: "toma", m1_potencia: 2000, m1_enchufado: true });
    a.cable(`${tm}.L_out`, `${caja}.m1_L`).cable(`${caja}.m1_N`, `${tm}.N_out`);
    a.escena.cables[a.escena.cables.length - 2].hasta.flojo = true;
    const r = new Simulacion(a.escena).correr(60);
    expect(r.componentes[caja].bornesQuemados).toEqual(["m1_L"]);
  });
});

describe("contactos de la caja", () => {
  it("un cable quemado en 1·A que se pasa a 2·A queda como nuevo (otro borne, otro contacto)", () => {
    const { a, tm, caja } = base({ m1: "toma", m2: "toma", m1_enchufado: true, m2_enchufado: true, m1_potencia: 2000, m2_potencia: 2000 });
    a.cable(`${tm}.L_out`, `${caja}.m1_L`).cable(`${caja}.m1_N`, `${tm}.N_out`).cable(`${caja}.m1_N`, `${caja}.m2_N`);
    const fase = a.escena.cables[a.escena.cables.length - 3];
    fase.hasta.flojo = true;
    const sim = new Simulacion(a.escena);
    expect(sim.correr(60).componentes[caja].bornesQuemados).toEqual(["m1_L"]);
    fase.hasta = { componenteId: caja, borne: "m2_L", flojo: true };
    const r = sim.correr(0.1);
    expect(r.componentes[caja].bornesQuemados ?? []).toEqual([]);
    expect(r.componentes[caja].modulos?.m2?.potencia).toBeGreaterThan(1500);
  });
});

describe("campos de la caja", () => {
  it("los campos de una toma traen el valor por defecto del módulo", async () => {
    const { definicion } = await import("../catalogo");
    const c = { id: "c", tipo: "caja", x: 0, y: 0, parametros: { tamano: "5x10", m2: "toma" } };
    const campos = definicion("caja")!.camposDe!(c);
    expect(campos.find((x) => x.id === "m2_potencia")?.porDefecto).toBe(1000);
    expect(campos.find((x) => x.id === "tamano")?.porDefecto).toBe("5x10");
  });
});
