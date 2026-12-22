import { describe, expect, it } from "vitest";
import type { ValorParametro } from "../../../escena/tipos";
import { T } from "../../../textos";
import { CARGAS } from "./cargas";
import { Armador, Simulacion } from "./constructor.test-utils";

function con(tm: Record<string, ValorParametro>, cargas: [string, Record<string, ValorParametro>?][], tension = 220) {
  const a = new Armador();
  a.agregar("pilar", { tension }, "pilar");
  a.agregar("termomagnetico", tm, "tm");
  a.cable("pilar.L", "tm.L_in").cable("pilar.N", "tm.N_in");
  for (const [tipo, p] of cargas) {
    a.agregar(tipo, p ?? {}, tipo);
    a.cable("tm.L_out", `${tipo}.L`).cable("tm.N_out", `${tipo}.N`);
  }
  return { a, s: new Simulacion(a.escena) };
}

describe("motores", () => {
  it("la bomba hace saltar un B10 al arrancar", () => {
    const { s } = con({ in: 10, curva: "B" }, [["bomba"]]);
    s.correr(0.1);
    expect(s.estado.protecciones.tm.causa).toBe("cortocircuito");
  });

  it("con un C10 arranca y queda en marcha", () => {
    const { s } = con({ in: 10, curva: "C" }, [["bomba"]]);
    const inicio = s.correr(0.1);
    expect(inicio.componentes.bomba.arrancando).toBe(true);
    expect(inicio.componentes.bomba.corriente).toBeGreaterThan(50);
    const r = s.correr(600, 0.1);
    expect(s.estado.protecciones.tm.disparado).toBe(false);
    expect(r.componentes.bomba.arrancando).toBe(false);
    expect(r.componentes.bomba.corriente).toBeGreaterThan(6);
    expect(r.componentes.bomba.corriente).toBeLessThan(7);
  });

  it("apagada y vuelta a prender, arranca de nuevo", () => {
    const { a, s } = con({ in: 16, curva: "C" }, [["bomba"]]);
    s.correr(2);
    a.parametro("bomba", "encendido", false);
    expect(s.correr(0.1).componentes.bomba.corriente).toBe(0);
    a.parametro("bomba", "encendido", true);
    expect(s.correr(0.1).componentes.bomba.arrancando).toBe(true);
  });

  it("después de un corte de luz también arranca de nuevo", () => {
    const { a, s } = con({ in: 16, curva: "C" }, [["bomba"]]);
    s.correr(2);
    a.parametro("tm", "cerrado", false);
    s.correr(0.2);
    a.parametro("tm", "cerrado", true);
    expect(s.correr(0.1).componentes.bomba.arrancando).toBe(true);
  });

  it("si la tensión se cae al arrancar, no arranca: avisa y termina saltando el termomagnético", () => {
    const { a, s } = con({ in: 16, curva: "C" }, [["bomba"]]);
    // Cables larguísimos: 100 m por tramo.
    a.escena.config.escalaMetrosPorPx = 1;
    a.escena.componentes.forEach((c, i) => (c.x = i * 100));
    const r = s.correr(1);
    expect(r.componentes.bomba.arrancando).toBe(true);
    expect(r.componentes.bomba.avisos).toContain(T.electricidad.cargas.noArranca);
    expect(s.tiempoHastaDisparo("tm", 600)).not.toBeNull();
  });
});

describe("artefactos", () => {
  it("cada uno anda con su potencia y sin avisos en un circuito sano", () => {
    for (const tipo of Object.keys(CARGAS)) {
      const { s } = con({ in: 25, curva: "C" }, [[tipo]]);
      const c = s.correr(2).componentes[tipo];
      const nominal = CARGAS[tipo as keyof typeof CARGAS].potencia;
      expect(c.funcionando, tipo).toBe(true);
      expect(c.potencia! / nominal, tipo).toBeGreaterThan(0.93);
      expect(c.potencia! / nominal, tipo).toBeLessThan(1.01);
      expect(c.avisos, tipo).toBeUndefined();
    }
  });

  it("pava, termotanque y aire juntos sobrecargan un C16; de a uno, no", () => {
    const juntos = con({ in: 16, curva: "C" }, [["pava"], ["termotanque"], ["aire"]]);
    expect(juntos.s.tiempoHastaDisparo("tm", 1800)).not.toBeNull();
    expect(juntos.s.estado.protecciones.tm.causa).toBe("sobrecarga");
    expect(con({ in: 16, curva: "C" }, [["pava"]]).s.tiempoHastaDisparo("tm", 1800, 1)).toBeNull();
  });

  it("falla franca: carcasa con tensión y descarga al tocarla", () => {
    const { s } = con({ in: 16, curva: "C" }, [["heladera", { falla: true }]]);
    s.accion("heladera", "tocar");
    const r = s.correr(0.1).componentes.heladera;
    expect(r.avisos).toEqual([T.electricidad.avisos.carcasaConTension, T.electricidad.avisos.descarga]);
  });
});

describe("tubo LED y luz de emergencia", () => {
  it("el driver mantiene el brillo con 170 V y no enciende sin tensión", () => {
    expect(con({}, [["tuboLed"]], 170).s.correr(0.1).componentes.tuboLed).toMatchObject({ encendida: true, brillo: 1 });
    expect(con({ cerrado: false }, [["tuboLed"]]).s.correr(0.1).componentes.tuboLed).toMatchObject({ encendida: false, brillo: 0 });
  });

  it("la emergencia prende al cortarse la luz, se descarga y se vuelve a cargar", () => {
    const { a, s } = con({}, [["luzEmergencia", { autonomia: 1 }]]);
    expect(s.correr(1).componentes.luzEmergencia).toMatchObject({ encendida: false, carga: 100 });
    a.parametro("tm", "cerrado", false);
    const corte = s.correr(30).componentes.luzEmergencia;
    expect(corte.encendida).toBe(true);
    expect(corte.carga).toBeCloseTo(50, 0);
    expect(s.correr(40).componentes.luzEmergencia).toMatchObject({ encendida: false, carga: 0 });
    a.parametro("tm", "cerrado", true);
    const vuelta = s.correr(30).componentes.luzEmergencia;
    expect(vuelta.encendida).toBe(false);
    expect(vuelta.carga).toBeCloseTo(50, 0);
  });

  it("el botón de prueba la prende aunque haya tensión", () => {
    const { s } = con({}, [["luzEmergencia"]]);
    s.accion("luzEmergencia", "pulsar");
    expect(s.correr(0.1).componentes.luzEmergencia.encendida).toBe(true);
    s.accion("luzEmergencia", "liberar");
    expect(s.correr(0.1).componentes.luzEmergencia.encendida).toBe(false);
  });
});
