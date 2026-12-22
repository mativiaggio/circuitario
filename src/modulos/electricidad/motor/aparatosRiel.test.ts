import { describe, expect, it } from "vitest";
import type { ValorParametro } from "../../../escena/tipos";
import { T } from "../../../textos";
import { bornesContenedor } from "./contenedores";
import { Armador, Simulacion } from "./constructor.test-utils";
import { medir } from "./medicion";
import { APARATOS_TABLERO, ANCHO_APARATO, modulosTablero } from "./tablero";
import { fmtTiempo } from "./paso";

type P = Record<string, ValorParametro>;
function pilar(p: P = {}) {
  const a = new Armador();
  a.agregar("pilar", p, "pilar");
  return a;
}

describe("aparatos en el riel", () => {
  it("todos entran, con su ancho y sus bornes, y simulan sin cablear", () => {
    const cantidad = { termomagnetico1p: 2, termomagnetico4p: 8, contactor: 10, automaticoEscalera: 4, medidorRiel: 4, descargador: 3 };
    for (const aparato of APARATOS_TABLERO) {
      const t = { id: "tab", tipo: "tablero", x: 0, y: 0, parametros: { filas: 1, f1c1: aparato, [`f1c${1 + ANCHO_APARATO[aparato]}`]: "barraNeutro" } };
      expect(modulosTablero(t).map((m) => m.lugar), aparato).toHaveLength(2);
      if (aparato in cantidad) expect(bornesContenedor(t), aparato).toHaveLength(cantidad[aparato as keyof typeof cantidad] + 4);
      const a = new Armador();
      a.escena.componentes.push(t);
      const r = new Simulacion(a.escena).correr(1);
      expect(r.error, aparato).toBeNull();
      expect(r.componentes.tab.avisos, aparato).toBeUndefined();
    }
  });
});

describe("termomagnético monopolar", () => {
  it("abierto corta la fase y deja conectado el neutro", () => {
    const a = pilar();
    a.agregar("termomagnetico1p", {}, "tm");
    a.agregar("lampara", {}, "lam");
    a.cable("pilar.L", "tm.L_in").cable("tm.L_out", "lam.A").cable("lam.B", "pilar.N");
    const s = new Simulacion(a.escena);
    expect(s.correr(0.1).componentes.lam.encendida).toBe(true);
    expect(s.resultado.componentes.tm.tension).toBeGreaterThan(215);
    a.parametro("tm", "cerrado", false);
    expect(s.correr(0.1).componentes.lam.encendida).toBe(false);
    a.parametro("pilar", "cerrado", false);
    s.correr(0.1);
    const puntas = [{ componenteId: "lam", borne: "B" }, { componenteId: "pilar", borne: "N" }];
    expect(medir(a.escena, s.estado, "multimetro", "continuidad", puntas).tono).toBe("activo");
  });

  it("salta por cortocircuito y por sobrecarga", () => {
    const a = pilar();
    a.agregar("termomagnetico1p", { in: 10 }, "tm");
    a.agregar("toma", { potencia: 3500 }, "t");
    a.cable("pilar.L", "tm.L_in").cable("tm.L_out", "t.L").cable("t.N", "pilar.N");
    const s = new Simulacion(a.escena);
    expect(s.tiempoHastaDisparo("tm", 200)).not.toBeNull();
    expect(s.estado.protecciones.tm.causa).toBe("sobrecarga");
    a.cable("tm.L_out", "pilar.N");
    s.accion("tm", "rearmar");
    s.correr(0.1);
    expect(s.estado.protecciones.tm.causa).toBe("cortocircuito");
  });
});

describe("contactor", () => {
  /** Tecla → bobina; la lámpara por el contacto 1–2. */
  function conTecla(tension = 220) {
    const a = pilar({ tension });
    a.agregar("llave1", {}, "tecla");
    a.agregar("contactor", {}, "k");
    a.agregar("lampara", {}, "lam");
    a.cable("pilar.L", "tecla.A").cable("tecla.B", "k.A1").cable("k.A2", "pilar.N");
    a.cable("pilar.L", "k.1").cable("k.2", "lam.A").cable("lam.B", "pilar.N");
    return { a, s: new Simulacion(a.escena) };
  }

  it("CA-21: los contactos siguen a la bobina en el mismo paso", () => {
    const { a, s } = conTecla();
    expect(s.correr(0.1).componentes.lam.encendida).toBe(false);
    a.parametro("tecla", "cerrada", true);
    expect(s.correr(0.1).componentes).toMatchObject({ lam: { encendida: true }, k: { accionado: true } });
    a.parametro("tecla", "cerrada", false);
    expect(s.correr(0.1).componentes).toMatchObject({ lam: { encendida: false }, k: { accionado: false } });
  });

  it("con poca tensión no cierra, pero ya cerrado aguanta", () => {
    const { a, s } = conTecla(160);
    a.parametro("tecla", "cerrada", true);
    expect(s.correr(0.5).componentes.k.accionado).toBe(false);
    a.parametro("pilar", "tension", 220);
    expect(s.correr(0.1).componentes.k.accionado).toBe(true);
    a.parametro("pilar", "tension", 150);
    expect(s.correr(0.5).componentes.k.accionado).toBe(true);
  });

  it("autorretención: un pulso de marcha lo deja cerrado hasta que se corta la alimentación", () => {
    const { a, s } = conTecla();
    a.cable("k.3", "pilar.L").cable("k.4", "k.A1");
    a.parametro("tecla", "cerrada", true);
    s.correr(0.1);
    a.parametro("tecla", "cerrada", false);
    expect(s.correr(5).componentes.k.accionado).toBe(true);
    a.parametro("pilar", "cerrado", false);
    s.correr(0.1);
    a.parametro("pilar", "cerrado", true);
    expect(s.correr(1).componentes.k.accionado).toBe(false);
  });

  it("maneja las tres fases y el neutro a la vez", () => {
    const a = pilar({ suministro: "tri" });
    a.agregar("contactor", {}, "k");
    a.agregar("calefactorTrifasico", {}, "cal");
    a.cable("pilar.L", "k.A1").cable("k.A2", "pilar.N");
    ["L", "L2", "L3", "N"].forEach((f, i) => a.cable(`pilar.${f}`, `k.${2 * i + 1}`).cable(`k.${2 * i + 2}`, `cal.${f}`));
    expect(new Simulacion(a.escena).correr(0.1).componentes.cal.potencia).toBeGreaterThan(5800);
  });

  it("si corta su propia bobina vibra, sin error", () => {
    const a = pilar();
    a.agregar("contactor", {}, "k");
    a.agregar("lampara", { potencia: 200 }, "serie");
    // La bobina se alimenta a través de la lámpara y el contacto 1–2 la puentea: al cerrar, se queda sin tensión.
    a.cable("pilar.L", "serie.A").cable("serie.B", "k.A1").cable("k.A2", "pilar.N").cable("k.1", "k.A1").cable("k.2", "k.A2");
    const s = new Simulacion(a.escena);
    const vistos = Array.from({ length: 6 }, () => {
      const r = s.correr(0.1);
      expect(r.error).toBeNull();
      return r.componentes.k.accionado;
    });
    expect(vistos).toEqual([true, false, true, false, true, false]);
  });
});

describe("automático de escalera", () => {
  function con(minutos = 2) {
    const a = pilar();
    a.agregar("automaticoEscalera", { minutos }, "e");
    a.agregar("pulsador", {}, "p");
    a.agregar("lampara", {}, "lam");
    a.cable("pilar.L", "e.L").cable("pilar.N", "e.N").cable("pilar.L", "p.A").cable("p.B", "e.P").cable("e.S", "lam.A").cable("lam.B", "pilar.N");
    const s = new Simulacion(a.escena);
    const pulsar = () => {
      s.accion("p", "pulsar");
      s.correr(0.1);
      s.accion("p", "liberar");
    };
    return { a, s, pulsar };
  }

  it("CA-21: queda prendida el tiempo configurado y se apaga sola", () => {
    const { s, pulsar } = con(2);
    expect(s.correr(1).componentes.lam.encendida).toBe(false);
    pulsar();
    expect(s.correr(119).componentes.lam.encendida).toBe(true);
    expect(s.resultado.componentes.e.restante).toBeCloseTo(1, 3);
    expect(s.correr(1.1).componentes.lam.encendida).toBe(false);
  });

  it("volver a pulsar reinicia el tiempo; mantenido apretado no corre", () => {
    const { s, pulsar } = con(1);
    pulsar();
    s.correr(50);
    pulsar();
    expect(s.correr(50).componentes.lam.encendida).toBe(true);
    s.accion("p", "pulsar");
    expect(s.correr(100).componentes.e.restante).toBe(60);
  });

  it("si se corta la luz mientras cuenta, al volver no prende sola", () => {
    const { a, s, pulsar } = con(5);
    pulsar();
    s.correr(10);
    a.parametro("pilar", "cerrado", false);
    s.correr(0.1);
    a.parametro("pilar", "cerrado", true);
    expect(s.correr(1).componentes.lam.encendida).toBe(false);
  });

  it("puede mandar un contactor", () => {
    const { a, s, pulsar } = con(1);
    a.agregar("contactor", {}, "k");
    a.cable("e.S", "k.A1").cable("k.A2", "pilar.N");
    pulsar();
    expect(s.correr(30).componentes.k.accionado).toBe(true);
    expect(s.correr(31).componentes.k.accionado).toBe(false);
  });

  it("muestra el tiempo en minutos y segundos", () => {
    expect([fmtTiempo(180), fmtTiempo(59.95), fmtTiempo(9.5)]).toEqual(["3:00", "1:00", "0:10"]);
  });
});

describe("medidor de riel", () => {
  it("cuenta solo su circuito y vuelve a cero", () => {
    const a = pilar();
    a.agregar("tablero", { filas: 1, f1c1: "medidorRiel" }, "tab");
    a.agregar("toma", { potencia: 1000 }, "t1");
    a.agregar("toma", { potencia: 2000 }, "t2");
    a.cable("pilar.L", "tab.f1c1_L_in").cable("pilar.N", "tab.f1c1_N_in").cable("tab.f1c1_L_out", "t1.L").cable("tab.f1c1_N_out", "t1.N");
    a.cable("pilar.L", "t2.L").cable("pilar.N", "t2.N");
    const s = new Simulacion(a.escena);
    const medidor = () => s.correr(0.1).componentes.tab.modulos!.f1c1.energia!;
    s.correr(3600, 10);
    expect(medidor()).toBeGreaterThan(0.95);
    expect(medidor()).toBeLessThan(1.01);
    s.accion("tab", "cero@f1c1");
    expect(medidor()).toBeLessThan(0.001);
    expect(s.resultado.componentes.pilar.energia).toBeGreaterThan(2.8);
  });
});

describe("descargador y rayo", () => {
  /** Lámparas en cada fase; descargadores en las fases pedidas, con o sin jabalina. */
  function con(fases: string[], opciones: { tri?: boolean; tierra?: boolean; rayos?: number } = {}) {
    const a = pilar(opciones.tri ? { suministro: "tri" } : {});
    for (const f of opciones.tri ? ["L", "L2", "L3"] : ["L"]) {
      a.agregar("lampara", {}, `lam${f}`);
      a.cable(`pilar.${f}`, `lam${f}.A`).cable(`lam${f}.B`, "pilar.N");
    }
    a.agregar("jabalina", {}, "jab");
    for (const f of fases) {
      a.agregar("descargador", { rayos: opciones.rayos ?? 3 }, `d${f}`);
      a.cable(`pilar.${f}`, `d${f}.L`).cable("pilar.N", `d${f}.N`);
      if (opciones.tierra !== false) a.cable(`d${f}.PE`, "jab.PE");
    }
    const s = new Simulacion(a.escena);
    s.correr(1);
    const rayo = () => {
      s.accion("pilar", "rayo");
      return s.correr(0.1).componentes;
    };
    return { a, s, rayo };
  }

  it("CA-22: sin descargador se quema lo prendido, y lo apagado se salva", () => {
    const { a, s, rayo } = con([]);
    a.agregar("pava", { encendido: false }, "pava");
    a.agregar("heladera", {}, "hel");
    a.agregar("heladera", {}, "suelta");
    for (const x of ["pava", "hel"]) a.cable("pilar.L", `${x}.L`).cable("pilar.N", `${x}.N`);
    s.correr(1);
    const r = rayo();
    expect([r.lamL.quemado, r.hel.quemado, r.pava.quemado, r.suelta.quemado]).toEqual(["rayo", "rayo", undefined, undefined]);
    expect(r.lamL.encendida).toBe(false);
    expect(r.pilar.rayos).toBe(1);
    // Un solo rayo por clic: al cambiarla, anda.
    s.accion("lamL", "reponer");
    expect(s.correr(3).componentes.lamL.encendida).toBe(true);
  });

  it("CA-22: con descargador a tierra no se quema nada; sin jabalina, sí", () => {
    expect(con(["L"]).rayo()).toMatchObject({ lamL: { encendida: true }, dL: { descargas: 1, agotado: false } });
    const sinTierra = con(["L"], { tierra: false }).rayo();
    expect(sinTierra).toMatchObject({ lamL: { quemado: "rayo" }, dL: { descargas: 0 } });
    expect(sinTierra.dL.avisos).toContain(T.electricidad.descargador.avisoSinTierra);
  });

  it("el cartucho se agota, deja de proteger y se cambia", () => {
    const { s, rayo } = con(["L"], { rayos: 2 });
    rayo();
    const segundo = rayo();
    expect(segundo).toMatchObject({ lamL: { encendida: true }, dL: { agotado: true } });
    expect(rayo().lamL.quemado).toBe("rayo");
    s.accion("lamL", "reponer");
    s.accion("dL", "cambiarCartucho");
    expect(rayo()).toMatchObject({ lamL: { encendida: true }, dL: { descargas: 1, agotado: false } });
  });

  it("en trifásica protege solo su fase; con uno por fase, todas", () => {
    const r = con(["L2"], { tri: true }).rayo();
    expect([r.lamL.quemado, r.lamL2.quemado, r.lamL3.quemado]).toEqual(["rayo", undefined, "rayo"]);
    const todas = con(["L", "L2", "L3"], { tri: true }).rayo();
    expect([todas.lamL.quemado, todas.lamL2.quemado, todas.lamL3.quemado]).toEqual([undefined, undefined, undefined]);
  });

  it("con el fusible afuera, el rayo no llega", () => {
    const { a, s, rayo } = con([]);
    a.parametro("pilar", "cerrado", false);
    s.correr(0.1);
    expect(rayo().lamL.quemado).toBeUndefined();
  });
});
