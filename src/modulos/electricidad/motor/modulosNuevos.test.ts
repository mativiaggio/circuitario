import { describe, expect, it } from "vitest";
import { T } from "../../../textos";
import { Armador, Simulacion } from "./constructor.test-utils";

/** Red → TM → caja; los cables de cada caso salen de la salida del TM. */
function base(parametrosCaja: Record<string, string | number | boolean>) {
  const a = new Armador();
  const red = a.agregar("red", {}, "red");
  const tm = a.agregar("termomagnetico", { corriente: 32 }, "tm");
  a.cable(`${red}.L`, `${tm}.L_in`).cable(`${red}.N`, `${tm}.N_in`);
  const caja = a.agregar("caja", { tamano: "10x10", ...parametrosCaja }, "caja");
  return { a, tm, caja };
}

const avisos = (r: { avisos?: string[] } | undefined) => (r?.avisos ?? []).join(" | ");

describe("tomas nuevas", () => {
  it("schuko: alimenta el artefacto y avisa si pasa de 16 A", () => {
    const { a, tm, caja } = base({ m1: "schuko", m1_enchufado: true, m1_potencia: 2000 });
    a.cable(`${tm}.L_out`, `${caja}.m1_L`).cable(`${caja}.m1_N`, `${tm}.N_out`);
    const sim = new Simulacion(a.escena);
    const r = sim.correr(0.1).componentes[caja].modulos!.m1;
    expect(r.potencia).toBeGreaterThan(1900);
    expect(avisos(r)).not.toMatch(/sobrecargada/i);
    a.escena.componentes.find((c) => c.id === caja)!.parametros.m1_potencia = 4000;
    expect(avisos(sim.correr(0.1).componentes[caja].modulos!.m1)).toMatch(/sobrecargada/i);
  });

  it("toma de 20 A: 4000 W no la sobrecargan, pero avisa si el cable que llega es fino", () => {
    const { a, tm, caja } = base({ m1: "toma20", m1_enchufado: true, m1_potencia: 4000 });
    a.cable(`${tm}.L_out`, `${caja}.m1_L`).cable(`${caja}.m1_N`, `${tm}.N_out`);
    a.escena.cables.forEach((c) => (c.seccionMm2 = 4));
    const sim = new Simulacion(a.escena);
    expect(avisos(sim.correr(0.1).componentes[caja].modulos!.m1)).toBe("");
    a.escena.cables[2].seccionMm2 = 1.5;
    expect(avisos(sim.correr(0.1).componentes[caja].modulos!.m1)).toMatch(/2,5 mm²/);
  });

  it("toma USB: con el celular enchufado, la carga sube con el tiempo", () => {
    const { a, tm, caja } = base({ m1: "usb", m1_celular: true });
    a.cable(`${tm}.L_out`, `${caja}.m1_L`).cable(`${caja}.m1_N`, `${tm}.N_out`);
    const sim = new Simulacion(a.escena);
    const antes = sim.correr(0.1).componentes[caja].modulos!.m1.carga!;
    const despues = sim.correr(30).componentes[caja].modulos!.m1;
    expect(despues.carga!).toBeGreaterThan(antes + 5);
    expect(despues.cargando).toBe(true);
  });

  it("toma USB sin tensión: no carga", () => {
    const { a, caja } = base({ m1: "usb", m1_celular: true });
    const sim = new Simulacion(a.escena);
    const antes = sim.correr(0.1).componentes[caja].modulos!.m1.carga!;
    expect(sim.correr(30).componentes[caja].modulos!.m1.carga).toBe(antes);
  });
});

describe("pulsador y timbre", () => {
  it("el timbre suena solo mientras se mantiene apretado el pulsador", () => {
    const { a, tm, caja } = base({ m1: "pulsador" });
    const timbre = a.agregar("timbre", {}, "timbre");
    a.cable(`${tm}.L_out`, `${caja}.m1_A`).cable(`${caja}.m1_B`, `${timbre}.A`).cable(`${timbre}.B`, `${tm}.N_out`);
    const sim = new Simulacion(a.escena);
    expect(sim.correr(0.1).componentes[timbre].sonando).toBe(false);
    sim.accion(caja, "pulsar@m1");
    expect(sim.correr(0.1).componentes[timbre].sonando).toBe(true);
    sim.accion(caja, "liberar@m1");
    expect(sim.correr(0.1).componentes[timbre].sonando).toBe(false);
  });
});

describe("dimmer", () => {
  function conDimmer(nivel: number) {
    const { a, tm, caja } = base({ m1: "dimmer", m1_nivel: nivel });
    const lampara = a.agregar("lampara", { potencia: 60 }, "lampara");
    a.cable(`${tm}.L_out`, `${caja}.m1_L`).cable(`${caja}.m1_S`, `${lampara}.A`).cable(`${lampara}.B`, `${tm}.N_out`);
    return { r: new Simulacion(a.escena).correr(0.1), tm, lampara, caja };
  }

  it("al 100 % la lámpara da toda su potencia", () => {
    const { r, lampara } = conDimmer(100);
    expect(r.componentes[lampara].potencia!).toBeGreaterThan(55);
  });

  it("a la mitad da un cuarto de la potencia, y la línea lleva menos corriente", () => {
    const lleno = conDimmer(100);
    const medio = conDimmer(50);
    expect(medio.r.componentes[medio.lampara].potencia!).toBeGreaterThan(13);
    expect(medio.r.componentes[medio.lampara].potencia!).toBeLessThan(17);
    expect(medio.r.componentes[medio.tm].corriente).toBeLessThan(lleno.r.componentes[lleno.tm].corriente * 0.6);
  });

  it("en el neutro también regula (lámpara entre la fase y el dimmer)", () => {
    const { a, tm, caja } = base({ m1: "dimmer", m1_nivel: 50 });
    const lampara = a.agregar("lampara", { potencia: 60 }, "lampara");
    a.cable(`${tm}.L_out`, `${lampara}.A`).cable(`${lampara}.B`, `${caja}.m1_L`).cable(`${caja}.m1_S`, `${tm}.N_out`);
    const p = new Simulacion(a.escena).correr(0.1).componentes[lampara].potencia!;
    expect(p).toBeGreaterThan(13);
    expect(p).toBeLessThan(17);
  });

  it("en cero la lámpara queda apagada", () => {
    const { r, lampara, caja } = conDimmer(0);
    expect(r.componentes[lampara].encendida).toBe(false);
    expect(r.componentes[caja].modulos!.m1.medidas.length).toBeGreaterThan(0);
  });
});

describe("tecla doble", () => {
  it("cada tecla prende su propia lámpara", () => {
    const { a, tm, caja } = base({ m1: "doble", m1_cerrada1: true, m1_cerrada2: false });
    const l1 = a.agregar("lampara", { potencia: 60 }, "l1");
    const l2 = a.agregar("lampara", { potencia: 60 }, "l2");
    a.cable(`${tm}.L_out`, `${caja}.m1_L`)
      .cable(`${caja}.m1_1`, `${l1}.A`).cable(`${l1}.B`, `${tm}.N_out`)
      .cable(`${caja}.m1_2`, `${l2}.A`).cable(`${l2}.B`, `${tm}.N_out`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.componentes[l1].encendida).toBe(true);
    expect(r.componentes[l2].encendida).toBe(false);
  });
});

describe("llave de cruce", () => {
  it("combinación + cruce + combinación: cualquiera de las tres cambia la luz", () => {
    const { a, tm, caja } = base({ m1: "combinacion", m2: "cruce", m3: "combinacion" });
    const l = a.agregar("lampara", { potencia: 60 }, "l");
    a.cable(`${tm}.L_out`, `${caja}.m1_C`)
      .cable(`${caja}.m1_1`, `${caja}.m2_A1`).cable(`${caja}.m1_2`, `${caja}.m2_A2`)
      .cable(`${caja}.m2_B1`, `${caja}.m3_1`).cable(`${caja}.m2_B2`, `${caja}.m3_2`)
      .cable(`${caja}.m3_C`, `${l}.A`).cable(`${l}.B`, `${tm}.N_out`);
    const c = a.escena.componentes.find((x) => x.id === caja)!;
    const sim = new Simulacion(a.escena);
    const luz = () => sim.correr(0.1).componentes[l].encendida;
    expect(luz()).toBe(true);
    c.parametros.m2_posicion = 2;
    expect(luz()).toBe(false);
    c.parametros.m1_posicion = 2;
    expect(luz()).toBe(true);
    c.parametros.m3_posicion = 2;
    expect(luz()).toBe(false);
  });
});

describe("nombres de los módulos nuevos", () => {
  it("tienen nombre en la interfaz", () => {
    for (const m of ["schuko", "toma20", "usb", "pulsador", "dimmer", "doble", "cruce"] as const) {
      expect(T.electricidad.modulosCaja[m]).toBeTruthy();
    }
  });
});
