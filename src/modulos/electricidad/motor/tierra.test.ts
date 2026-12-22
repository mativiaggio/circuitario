// Puesta a tierra: jabalina, falla franca y tensión de contacto.
import { describe, expect, it } from "vitest";
import { T } from "../../../textos";
import { Armador, Simulacion } from "./constructor.test-utils";

/** Red (solo L y N), TM C16, ID opcional y una toma con falla franca, con su jabalina. */
function conFalla(o: { ohm: number; diferencial?: boolean; conectada?: boolean }) {
  const a = new Armador();
  const red = a.agregar("red");
  const tm = a.agregar("termomagnetico", { in: 16, curva: "C" }, "tm");
  const jab = a.agregar("jabalina", { resistencia: o.ohm }, "jab");
  const toma = a.agregar("toma", { potencia: 0, falla: true }, "toma");
  let previo = red;
  if (o.diferencial) {
    const id = a.agregar("diferencial", {}, "id");
    a.cable(`${red}.L`, `${id}.L_in`).cable(`${red}.N`, `${id}.N_in`);
    a.cable(`${id}.L_out`, `${tm}.L_in`).cable(`${id}.N_out`, `${tm}.N_in`);
    previo = id;
  } else {
    a.cable(`${previo}.L`, `${tm}.L_in`).cable(`${previo}.N`, `${tm}.N_in`);
  }
  a.cable(`${tm}.L_out`, `${toma}.L`).cable(`${tm}.N_out`, `${toma}.N`);
  if (o.conectada !== false) a.cable(`${jab}.PE`, `${toma}.PE`);
  return new Simulacion(a.escena);
}

describe("jabalina y falla franca", () => {
  it("una carcasa sana y sin conectar no marca tensión, aunque otra falla levante la tierra lejana", () => {
    const a = new Armador();
    for (const [tipo, p, id] of [
      ["pilar", {}, "p"], ["jabalina", { resistencia: 40 }, "j"], ["heladera", { falla: true }, "mala"], ["ventilador", {}, "sana"],
    ] as const) a.agregar(tipo, p, id);
    a.cable("j.PE", "p.PE").cable("p.L", "mala.L").cable("p.N", "mala.N").cable("p.PE", "mala.PE");
    a.cable("p.L", "sana.L").cable("p.N", "sana.N");
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.componentes.mala.tensionContacto).toBeGreaterThan(150);
    expect(r.componentes.sana.tensionContacto).toBeLessThan(1);
  });

  it.each([5, 10, 40])("con %i Ω, la tensión de contacto es 220·Rj/(Rj+2) y sigue siendo peligrosa", (ohm) => {
    const s = conFalla({ ohm });
    const r = s.correr(0.1);
    const esperada = (220 * ohm) / (ohm + 2);
    const v = r.componentes.toma.tensionContacto!;
    expect(v).toBeGreaterThan(esperada * 0.94);
    expect(v).toBeLessThan(esperada * 1.01);
    expect(r.componentes.toma.avisos).toContain(T.electricidad.avisos.carcasaConTension);
    expect(r.componentes.jab.corriente).toBeCloseTo(v / ohm, 1);
    // El termomagnético solo no salta al instante: por eso hace falta el diferencial.
    expect(s.estado.protecciones.tm.disparado).toBe(false);
  });

  it("con 40 Ω el termomagnético no salta nunca", () => {
    expect(conFalla({ ohm: 40 }).tiempoHastaDisparo("tm", 3600, 1)).toBeNull();
  });

  it.each([5, 10, 40])("con diferencial y %i Ω, salta en el primer paso y la carcasa queda sin tensión", (ohm) => {
    const s = conFalla({ ohm, diferencial: true });
    const r = s.correr(0.1);
    expect(s.estado.protecciones.id.causa).toBe("fugaATierra");
    expect(r.componentes.toma.tensionContacto).toBeLessThan(1);
  });

  it("sin jabalina conectada, el diferencial recién salta cuando alguien toca la carcasa", () => {
    const s = conFalla({ ohm: 10, diferencial: true, conectada: false });
    const r = s.correr(0.1);
    expect(s.estado.protecciones.id.disparado).toBe(false);
    expect(r.componentes.toma.tensionContacto).toBeGreaterThan(200);
    s.accion("toma", "tocar");
    s.correr(0.1);
    expect(s.estado.protecciones.id.disparado).toBe(true);
  });

  it("una resistencia inválida no rompe el motor", () => {
    expect(conFalla({ ohm: 0 }).correr(0.1).error).toBeNull();
  });
});
