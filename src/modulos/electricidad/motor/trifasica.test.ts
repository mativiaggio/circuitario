import { describe, expect, it } from "vitest";
import type { ValorParametro } from "../../../escena/tipos";
import { T } from "../../../textos";
import { Armador, Simulacion } from "./constructor.test-utils";
import { eficaz, polar, potenciaActiva } from "./fasores";
import { medir } from "./medicion";
import { resolverCircuito } from "./solver";

type P = Record<string, ValorParametro>;
const FASES = ["L", "L2", "L3"];

/** Pilar trifásico con una toma por fase, de la potencia dada (0: nada enchufado). */
function conTomas(potencias: number[], pilar: P = {}) {
  const a = new Armador();
  a.agregar("pilar", { suministro: "tri", fusible: 40, ...pilar }, "pilar");
  potencias.forEach((potencia, i) => {
    a.agregar("toma", { potencia, enchufado: potencia > 0 }, `t${i + 1}`);
    a.cable(`pilar.${FASES[i]}`, `t${i + 1}.L`).cable("pilar.N", `t${i + 1}.N`);
  });
  return { a, s: new Simulacion(a.escena) };
}
const lectura = (s: Simulacion, x: string, y: string) =>
  medir(s.escena, s.estado, "multimetro", "tension", [x, y].map((p) => ({ componenteId: p.split(".")[0], borne: p.split(".")[1] }))).valor!;
const neutro = (s: Simulacion) => Number(s.resultado.componentes.pilar.medidas.find((m) => m.etiqueta === "Corriente N")!.valor.replace(",", ".").split(" ")[0]);

describe("fasores", () => {
  it("dos fuentes a 120° dan √3 veces la tensión entre ellas; sin desfasaje no hay parte imaginaria", () => {
    const l2 = polar(220, -120);
    const base = { cantidadNodos: 3, resistencias: [{ a: 1, b: 2, r: 100 }], gmin: 1e-9 };
    const s = resolverCircuito({ ...base, fuentes: [{ a: 1, b: 0, v: 220 }, { a: 2, b: 0, v: l2.re, vi: l2.im }] });
    expect(Math.hypot(s.tensiones[1] - s.tensiones[2], s.tensionesIm[1] - s.tensionesIm[2])).toBeCloseTo(220 * Math.sqrt(3), 6);
    const mono = resolverCircuito({ ...base, fuentes: [{ a: 1, b: 0, v: 220 }] });
    expect(mono.tensionesIm.every((v) => v === 0)).toBe(true);
  });
  it("el valor eficaz conserva el signo sin parte imaginaria; la potencia activa descuenta el desfasaje", () => {
    expect(eficaz({ re: -5, im: 0 })).toBe(-5);
    expect(eficaz({ re: -3, im: 4 })).toBe(5);
    expect(potenciaActiva(polar(220, 0), polar(10, 60))).toBeCloseTo(1100);
  });
});

describe("pilar trifásico", () => {
  it("CA-17: 220 V entre fase y neutro y 381 V entre fases, también con el multímetro", () => {
    const { s } = conTomas([0, 0, 0]);
    s.correr(0.1);
    for (const f of FASES) expect(lectura(s, `pilar.${f}`, "pilar.N")).toBeCloseTo(220, 1);
    for (const [x, y] of [["L", "L2"], ["L2", "L3"], ["L3", "L"]]) expect(lectura(s, `pilar.${x}`, `pilar.${y}`)).toBeCloseTo(381, 0);
    expect(medir(s.escena, s.estado, "buscapolo", undefined, [{ componenteId: "pilar", borne: "L3" }]).tono).toBe("activo");
  });

  it("CA-18: balanceado no vuelve nada por el neutro; sin una carga vuelve la corriente de una fase", () => {
    const { a, s } = conTomas([2000, 2000, 2000]);
    s.correr(0.1);
    expect(neutro(s)).toBeLessThan(0.1);
    a.parametro("t3", "enchufado", false);
    s.correr(0.1);
    expect(neutro(s)).toBeCloseTo(s.resultado.componentes.t1.corriente, 0);
    expect(neutro(s)).toBeGreaterThan(8);
  });

  it("el medidor suma las tres fases", () => {
    const { s } = conTomas([1000, 2000, 500]);
    const r = s.correr(3600, 10);
    expect(r.componentes.pilar.energia).toBeGreaterThan(3.3);
    expect(r.componentes.pilar.energia).toBeLessThan(3.51);
  });

  it("cada fase tiene su fusible: se saca, se quema y se repone solo", () => {
    const { a, s } = conTomas([100, 100, 100]);
    a.parametro("pilar", "cerradoL3", false);
    let r = s.correr(0.1);
    expect(r.componentes.t3.tension).toBeCloseTo(0, 1);
    expect(r.componentes.t1.tension).toBeGreaterThan(210);
    a.parametro("pilar", "cerradoL3", true).cable("t2.L", "t2.N");
    r = s.correr(0.1);
    expect(r.componentes.pilar.fusibles!.map((f) => f.quemado)).toEqual([false, true, false]);
    expect(r.componentes.t2.tension).toBeCloseTo(0, 1);
    expect(r.componentes.t1.tension).toBeGreaterThan(210);
    a.escena.cables.pop();
    s.accion("pilar", "rearmar@L2");
    expect(s.correr(0.1).componentes.t2.tension).toBeGreaterThan(210);
  });

  it("un cortocircuito entre dos fases quema los dos fusibles", () => {
    const { a, s } = conTomas([100, 100, 100]);
    a.cable("pilar.L", "pilar.L2");
    expect(s.correr(0.1).componentes.pilar.fusibles!.map((f) => f.quemado)).toEqual([true, true, false]);
  });

  it("al volver a monofásico, lo que estaba en L2 y L3 queda suelto y sin tensión, sin error", () => {
    const { a, s } = conTomas([1000, 1000, 1000]);
    s.correr(0.1);
    a.parametro("pilar", "suministro", "mono");
    const r = s.correr(0.1);
    expect(r.error).toBeNull();
    expect(r.componentes.t1.tension).toBeGreaterThan(210);
    expect(r.componentes.t2.tension).toBeCloseTo(0, 1);
    expect(r.componentes.pilar.fusibles).toHaveLength(1);
  });

  it("un diferencial en la fase L2 no salta con carga normal y salta con una fuga", () => {
    const { a, s } = conTomas([0, 0, 0]);
    a.agregar("diferencial", {}, "id");
    a.agregar("jabalina", {}, "jab");
    a.agregar("toma", { potencia: 2000 }, "t");
    a.cable("pilar.L2", "id.L_in").cable("pilar.N", "id.N_in").cable("id.L_out", "t.L").cable("id.N_out", "t.N").cable("t.PE", "jab.PE");
    s.correr(1);
    expect(s.estado.protecciones.id.disparado).toBe(false);
    a.parametro("t", "fugaMa", 60);
    s.correr(0.1);
    expect(s.estado.protecciones.id.causa).toBe("fugaATierra");
  });
});

describe("neutro cortado y sobretensión", () => {
  it("CA-19: la fase menos cargada sube, se quema a los 2 s y vuelve a andar cuando se la cambia", () => {
    const { a, s } = conTomas([3000, 100, 3000]);
    expect(s.correr(10).componentes.t2.quemado).toBeUndefined();
    a.parametro("pilar", "neutroCortado", true);
    const r = s.correr(1);
    expect(r.componentes.t2.tension).toBeGreaterThan(300);
    expect(r.componentes.t1.tension).toBeLessThan(220);
    expect(r.componentes.t2.quemado).toBeUndefined();
    const despues = s.correr(1.5).componentes.t2;
    expect(despues).toMatchObject({ quemado: "sobretension", potencia: 0 });
    expect(despues.avisos).toContain(T.electricidad.quemado.avisos.sobretension);
    a.parametro("pilar", "neutroCortado", false);
    expect(s.correr(1).componentes.t2.corriente).toBe(0);
    s.accion("t2", "reponer");
    expect(s.correr(5).componentes.t2).toMatchObject({ corriente: expect.closeTo(0.45, 1) });
    expect(s.resultado.componentes.t2.quemado).toBeUndefined();
  });

  it("con las tres fases iguales no pasa nada aunque falte el neutro", () => {
    const { s } = conTomas([1000, 1000, 1000], { neutroCortado: true });
    const r = s.correr(10);
    for (const t of ["t1", "t2", "t3"]) expect(r.componentes[t].tension).toBeCloseTo(219, -1);
    expect(r.componentes.pilar.avisos).toContain(T.electricidad.pilar.avisoNeutro);
  });

  it("la tensión más alta de la red monofásica no quema nada", () => {
    const a = new Armador();
    a.agregar("pilar", { tension: 260 }, "pilar");
    a.agregar("lampara", {}, "lam");
    a.cable("pilar.L", "lam.A").cable("lam.B", "pilar.N");
    expect(new Simulacion(a.escena).correr(60).componentes.lam).toMatchObject({ encendida: true });
  });

  it("se queman los artefactos y las luces; quemados no andan", () => {
    for (const [tipo, x, y] of [["bomba", "L", "N"], ["lampara", "A", "B"], ["tuboLed", "L", "N"], ["luzEmergencia", "L", "N"], ["timbre", "A", "B"]]) {
      const a = new Armador();
      a.agregar("pilar", { suministro: "tri" }, "pilar");
      a.agregar(tipo, {}, "x");
      // Entre dos fases: 380 V.
      a.cable("pilar.L", `x.${x}`).cable(`x.${y}`, "pilar.L2");
      const s = new Simulacion(a.escena);
      s.correr(3);
      const r = s.correr(0.1).componentes.x;
      expect(r.quemado, tipo).toBe("sobretension");
      expect([r.encendida, r.funcionando, r.arrancando, r.sonando].some(Boolean), tipo).toBe(false);
      expect(r.corriente, tipo).toBe(0);
    }
  });

  it("el protector de tensión corta antes de que se queme lo que tiene atrás", () => {
    const { a, s } = conTomas([3000, 0, 3000], { neutroCortado: true });
    a.agregar("protectorTension", {}, "pt");
    a.agregar("lampara", {}, "lam");
    a.cable("pilar.L2", "pt.L_in").cable("pilar.N", "pt.N_in").cable("pt.L_out", "lam.A").cable("lam.B", "pt.N_out");
    const r = s.correr(30);
    expect(r.componentes.pt.corte).toBe("alta");
    expect(r.componentes.lam.quemado).toBeUndefined();
  });

  it("otro módulo en el lugar del que se quemó arranca sano", () => {
    const a = new Armador();
    a.agregar("pilar", { suministro: "tri" }, "pilar");
    a.agregar("caja", { m1: "toma", m1_enchufado: true, m1_potencia: 500 }, "caja");
    a.cable("pilar.L", "caja.m1_L").cable("caja.m1_N", "pilar.L2");
    const s = new Simulacion(a.escena);
    s.correr(3);
    expect(s.correr(0.1).componentes.caja.modulos!.m1.quemado).toBe("sobretension");
    a.escena.cables[1].hasta.borne = "N";
    a.parametro("caja", "m1", "usb");
    expect(s.correr(0.1).componentes.caja.modulos!.m1.quemado).toBeUndefined();
    a.parametro("caja", "m1", "toma").parametro("caja", "m1_potencia", 500);
    expect(s.correr(3).componentes.caja.modulos!.m1.quemado).toBeUndefined();
  });
});

describe("calefactor trifásico", () => {
  function con(p: P = {}, sinNeutro = false) {
    const a = new Armador();
    a.agregar("pilar", { suministro: "tri" }, "pilar");
    a.agregar("termomagnetico4p", { in: 16 }, "tm");
    a.agregar("calefactorTrifasico", p, "cal");
    for (const f of FASES) a.cable(`pilar.${f}`, `tm.${f}_in`).cable(`tm.${f}_out`, `cal.${f}`);
    if (!sinNeutro) a.cable("pilar.N", "tm.N_in").cable("tm.N_out", "cal.N");
    return { a, s: new Simulacion(a.escena) };
  }

  it("reparte 6000 W entre las tres fases, con o sin neutro", () => {
    for (const sinNeutro of [false, true]) {
      const r = con({}, sinNeutro).s.correr(1).componentes;
      expect(r.cal.potencia).toBeGreaterThan(5800);
      expect(r.cal.potencia).toBeLessThan(6001);
      expect(r.pilar.potencia! / r.cal.potencia!).toBeCloseTo(1, 1);
    }
  });

  it("apagado no consume; con una fase menos lo dice", () => {
    const { a, s } = con();
    a.parametro("pilar", "cerradoL2", false);
    expect(s.correr(0.1).componentes.cal.medidas[0].valor).toBe(T.electricidad.cargas.conFases(2));
    a.parametro("cal", "encendido", false);
    expect(s.correr(0.1).componentes.cal).toMatchObject({ corriente: 0, funcionando: false });
  });

  it("CA-20: un corto en una fase abre los cuatro polos del tetrapolar", () => {
    for (const f of FASES) {
      const { a, s } = con();
      a.cable(`cal.${f}`, "cal.N");
      const r = s.correr(0.1);
      expect(s.estado.protecciones.tm.causa).toBe("cortocircuito");
      expect(r.componentes.cal.corriente).toBe(0);
      expect(r.componentes.pilar.fusibles!.some((x) => x.quemado)).toBe(false);
    }
  });

  it("la sobrecarga de una sola fase también lo dispara", () => {
    const { a, s } = con({ encendido: false });
    a.agregar("toma", { potencia: 5000 }, "t");
    a.cable("tm.L3_out", "t.L").cable("tm.N_out", "t.N");
    expect(s.tiempoHastaDisparo("tm", 200, 0.5)).not.toBeNull();
    expect(s.estado.protecciones.tm.causa).toBe("sobrecarga");
  });
});
