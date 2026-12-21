// Criterios de aceptación del motor (ERS sección 8).
import { describe, expect, it } from "vitest";
import { crearEscenaVacia } from "../../../escena/tipos";
import { accion, estadoInicial, paso } from "./paso";
import { Armador, Simulacion } from "./constructor.test-utils";
import { gravedadDescarga } from "./descarga";
import { T } from "../../../textos";

/** Red → TM → ... dejando listo L_out/N_out del TM para colgar cargas. */
function redConTM(a: Armador, parametrosTM = {}) {
  const red = a.agregar("red", {}, "red");
  const tm = a.agregar("termomagnetico", parametrosTM, "tm");
  a.cable(`${red}.L`, `${tm}.L_in`).cable(`${red}.N`, `${tm}.N_in`);
  return { red, tm };
}

describe("CA-01 lámpara con llave de un punto", () => {
  const a = new Armador();
  const { tm } = redConTM(a);
  const llave = a.agregar("llave1", {}, "llave");
  const lampara = a.agregar("lampara", { potencia: 60 }, "lampara");
  a.cable(`${tm}.L_out`, `${llave}.A`).cable(`${llave}.B`, `${lampara}.A`).cable(`${lampara}.B`, `${tm}.N_out`);

  it("llave cerrada: lámpara encendida, ≈ 0,27 A", () => {
    a.parametro(llave, "cerrada", true);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.error).toBeNull();
    expect(r.componentes[lampara].encendida).toBe(true);
    expect(r.componentes[lampara].corriente).toBeCloseTo(60 / 220, 2);
  });

  it("llave abierta: apagada, 0 A", () => {
    a.parametro(llave, "cerrada", false);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.componentes[lampara].encendida).toBe(false);
    expect(r.componentes[lampara].corriente).toBeLessThan(1e-6);
  });
});

describe("CA-02 circuito de combinación", () => {
  const a = new Armador();
  const red = a.agregar("red", {}, "red");
  const l1 = a.agregar("llaveCombinacion", {}, "l1");
  const l2 = a.agregar("llaveCombinacion", {}, "l2");
  const lampara = a.agregar("lampara", {}, "lampara");
  a.cable(`${red}.L`, `${l1}.C`)
    .cable(`${l1}.1`, `${l2}.1`)
    .cable(`${l1}.2`, `${l2}.2`)
    .cable(`${l2}.C`, `${lampara}.A`)
    .cable(`${lampara}.B`, `${red}.N`);

  const casos: [number, number, boolean][] = [
    [1, 1, true],
    [1, 2, false],
    [2, 1, false],
    [2, 2, true],
  ];
  it.each(casos)("llave 1 en %i, llave 2 en %i → encendida = %s", (p1, p2, esperado) => {
    a.parametro(l1, "posicion", p1).parametro(l2, "posicion", p2);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.componentes[lampara].encendida).toBe(esperado);
  });
});

describe("CA-03 / CA-04 sobrecarga", () => {
  it("CA-03: TM 16 A curva C con 4500 W dispara entre 20 s y 120 s por sobrecarga", () => {
    const a = new Armador();
    const { tm } = redConTM(a, { in: 16, curva: "C" });
    const toma = a.agregar("toma", { potencia: 4500 });
    a.cable(`${tm}.L_out`, `${toma}.L`).cable(`${tm}.N_out`, `${toma}.N`);
    const sim = new Simulacion(a.escena);
    const t = sim.tiempoHastaDisparo(tm, 200);
    expect(t).not.toBeNull();
    expect(t!).toBeGreaterThan(20);
    expect(t!).toBeLessThan(120);
    expect(sim.estado.protecciones[tm].causa).toBe("sobrecarga");
    expect(sim.resultado.componentes[tm].disparado).toBe(true);
  });

  it("CA-04: TM 16 A con 3000 W no dispara en 3600 s", () => {
    const a = new Armador();
    const { tm } = redConTM(a, { in: 16 });
    const toma = a.agregar("toma", { potencia: 3000 });
    a.cable(`${tm}.L_out`, `${toma}.L`).cable(`${tm}.N_out`, `${toma}.N`);
    const sim = new Simulacion(a.escena);
    expect(sim.tiempoHastaDisparo(tm, 3600, 1)).toBeNull();
  });

  it("el TM acumula carga térmica y se enfría al bajar la corriente", () => {
    const a = new Armador();
    const { tm } = redConTM(a, { in: 16 });
    const toma = a.agregar("toma", { potencia: 4500 }, "toma");
    a.cable(`${tm}.L_out`, `${toma}.L`).cable(`${tm}.N_out`, `${toma}.N`);
    const sim = new Simulacion(a.escena);
    sim.correr(10);
    const cargada = sim.estado.protecciones[tm].energia;
    expect(cargada).toBeGreaterThan(0.05);
    expect(sim.resultado.componentes[tm].progresoTermico).toBeCloseTo(cargada);
    a.parametro(toma, "potencia", 1000);
    sim.correr(10);
    expect(sim.estado.protecciones[tm].energia).toBeLessThan(cargada);
  });
});

describe("CA-05 / CA-10 cortocircuito", () => {
  const a = new Armador();
  const { tm } = redConTM(a);
  a.cable(`${tm}.L_out`, `${tm}.N_out`);

  it("CA-05: dispara en el primer paso por cortocircuito", () => {
    const sim = new Simulacion(a.escena);
    sim.correr(0.1);
    expect(sim.estado.protecciones[tm].disparado).toBe(true);
    expect(sim.estado.protecciones[tm].causa).toBe("cortocircuito");
    // Tras el disparo se re-resuelve: ya no circula corriente.
    expect(sim.resultado.componentes[tm].corriente).toBeLessThan(1e-6);
  });

  it("CA-10: rearmar sin quitar el cortocircuito vuelve a disparar", () => {
    const sim = new Simulacion(a.escena);
    sim.correr(0.1);
    sim.estado = accion(sim.estado, tm, "rearmar");
    expect(sim.estado.protecciones[tm].disparado).toBe(false);
    sim.correr(0.1);
    expect(sim.estado.protecciones[tm].disparado).toBe(true);
  });

  it("curva B dispara con menos corriente que la C", () => {
    const b = new Armador();
    const { tm: tmB } = redConTM(b, { in: 16, curva: "B" });
    // 100 A aprox: ≥ 5·16 (B) pero < 10·16 (C)
    const toma = b.agregar("toma", { potencia: 22000 });
    b.cable(`${tmB}.L_out`, `${toma}.L`).cable(`${tmB}.N_out`, `${toma}.N`);
    const simB = new Simulacion(b.escena);
    simB.correr(0.1);
    expect(simB.estado.protecciones[tmB].causa).toBe("cortocircuito");

    b.parametro(tmB, "curva", "C");
    const simC = new Simulacion(b.escena);
    simC.correr(0.1);
    expect(simC.estado.protecciones[tmB].causa).not.toBe("cortocircuito");
  });
});

describe("CA-06 / CA-07 fuga a tierra", () => {
  function escenaFuga(fugaMa: number) {
    const a = new Armador();
    const red = a.agregar("red", {}, "red");
    const id = a.agregar("diferencial", {}, "id");
    const tm = a.agregar("termomagnetico", {}, "tm");
    const toma = a.agregar("toma", { potencia: 1000, fugaMa }, "toma");
    a.cable(`${red}.L`, `${id}.L_in`)
      .cable(`${red}.N`, `${id}.N_in`)
      .cable(`${id}.L_out`, `${tm}.L_in`)
      .cable(`${id}.N_out`, `${tm}.N_in`)
      .cable(`${tm}.L_out`, `${toma}.L`)
      .cable(`${tm}.N_out`, `${toma}.N`)
      .cable(`${toma}.PE`, `${red}.PE`);
    return { a, id, tm };
  }

  it("CA-06: fuga de 50 mA dispara el ID en el primer paso; el TM no", () => {
    const { a, id, tm } = escenaFuga(50);
    const sim = new Simulacion(a.escena);
    sim.correr(0.1);
    expect(sim.estado.protecciones[id].disparado).toBe(true);
    expect(sim.estado.protecciones[id].causa).toBe("fugaATierra");
    expect(sim.estado.protecciones[tm].disparado).toBe(false);
  });

  it("CA-07: fuga de 10 mA no dispara el ID", () => {
    const { a, id } = escenaFuga(10);
    const sim = new Simulacion(a.escena);
    sim.correr(5);
    expect(sim.estado.protecciones[id].disparado).toBe(false);
    expect(sim.resultado.componentes[id].corrienteDiferencial).toBeGreaterThan(0.005);
  });

  it("botón Test dispara el ID con causa prueba y rearmar lo vuelve a cerrar", () => {
    const { a, id } = escenaFuga(0);
    const sim = new Simulacion(a.escena);
    sim.estado = accion(sim.estado, id, "test");
    sim.correr(0.1);
    expect(sim.estado.protecciones[id]).toMatchObject({ disparado: true, causa: "prueba" });
    sim.estado = accion(sim.estado, id, "rearmar");
    sim.correr(0.1);
    expect(sim.estado.protecciones[id].disparado).toBe(false);
  });
});

describe("CA-08 / CA-09 escenas incompletas", () => {
  it("CA-08: lámpara con un solo borne conectado a L queda apagada sin error", () => {
    const a = new Armador();
    const red = a.agregar("red");
    const lampara = a.agregar("lampara");
    a.cable(`${red}.L`, `${lampara}.A`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.error).toBeNull();
    expect(r.componentes[lampara].encendida).toBe(false);
    expect(r.componentes[lampara].corriente).toBeLessThan(1e-6);
  });

  it("CA-09: escena vacía", () => {
    const escena = crearEscenaVacia();
    const r = paso(escena, estadoInicial(escena), 0.1).resultado;
    expect(r.error).toBeNull();
    expect(r.componentes).toEqual({});
    expect(r.cables).toEqual({});
  });

  it("CA-09: componentes sin cables, todo en 0", () => {
    const a = new Armador();
    for (const t of ["red", "termomagnetico", "diferencial", "lampara", "llave1", "llaveCombinacion", "toma", "bornera"]) {
      a.agregar(t);
    }
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.error).toBeNull();
    for (const c of a.escena.componentes) {
      if (c.tipo === "red") continue; // la red tiene 220 V en vacío
      expect(Math.abs(r.componentes[c.id].corriente)).toBeLessThan(1e-6);
      expect(Math.abs(r.componentes[c.id].tension)).toBeLessThan(1e-3);
    }
  });
});

describe("otros elementos", () => {
  it("la bornera une sus cuatro bornes", () => {
    const a = new Armador();
    const red = a.agregar("red");
    const b = a.agregar("bornera");
    const lampara = a.agregar("lampara");
    a.cable(`${red}.L`, `${b}.1`).cable(`${b}.4`, `${lampara}.A`).cable(`${lampara}.B`, `${red}.N`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.componentes[lampara].encendida).toBe(true);
    expect(r.componentes[b].tension).toBeGreaterThan(200);
  });

  it("toma desenchufada no consume", () => {
    const a = new Armador();
    const red = a.agregar("red");
    const toma = a.agregar("toma", { enchufado: false, potencia: 2000 });
    a.cable(`${red}.L`, `${toma}.L`).cable(`${red}.N`, `${toma}.N`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.componentes[toma].corriente).toBeLessThan(1e-6);
  });

  it("TM abierto a mano no deja pasar corriente", () => {
    const a = new Armador();
    const { tm } = redConTM(a, { cerrado: false });
    const lampara = a.agregar("lampara");
    a.cable(`${tm}.L_out`, `${lampara}.A`).cable(`${lampara}.B`, `${tm}.N_out`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.componentes[lampara].encendida).toBe(false);
  });

  it("los cables muestran su corriente y marcan activo sobre 1 mA", () => {
    const a = new Armador();
    const red = a.agregar("red");
    const lampara = a.agregar("lampara", { potencia: 100 });
    a.cable(`${red}.L`, `${lampara}.A`).cable(`${lampara}.B`, `${red}.N`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.cables.cable1.corriente).toBeCloseTo(100 / 220, 2);
    expect(r.cables.cable1.activo).toBe(true);
    expect(r.cables.cable1.medidas.length).toBeGreaterThan(0);
  });

  it("una lámpara con media tensión recibe 1/4 de potencia y queda apagada", () => {
    const a = new Armador();
    const red = a.agregar("red");
    const l1 = a.agregar("lampara", { potencia: 60 });
    const l2 = a.agregar("lampara", { potencia: 60 });
    a.cable(`${red}.L`, `${l1}.A`).cable(`${l1}.B`, `${l2}.A`).cable(`${l2}.B`, `${red}.N`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.componentes[l1].brillo).toBeCloseTo(0.25, 1);
    expect(r.componentes[l1].encendida).toBe(false);
  });
});

describe("Puentes y empalmes", () => {
  it("un puente entre los bornes de una llave abierta prende la lámpara", () => {
    const a = new Armador();
    const { tm } = redConTM(a);
    const llave = a.agregar("llave1", { cerrada: false }, "llave");
    const lampara = a.agregar("lampara", { potencia: 60 }, "lampara");
    a.cable(`${tm}.L_out`, `${llave}.A`).cable(`${llave}.B`, `${lampara}.A`).cable(`${lampara}.B`, `${tm}.N_out`);
    expect(new Simulacion(a.escena).correr(0.1).componentes[lampara].encendida).toBe(false);
    a.cable(`${llave}.A`, `${llave}.B`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.error).toBeNull();
    expect(r.componentes[lampara].encendida).toBe(true);
  });

  it("un empalme reparte la fase a dos lámparas", () => {
    const a = new Armador();
    const { tm } = redConTM(a);
    const fase = a.agregar("empalme", {}, "fase");
    const neutro = a.agregar("empalme", {}, "neutro");
    const l1 = a.agregar("lampara", { potencia: 60 }, "l1");
    const l2 = a.agregar("lampara", { potencia: 100 }, "l2");
    a.cable(`${tm}.L_out`, `${fase}.1`)
      .cable(`${fase}.1`, `${l1}.A`)
      .cable(`${fase}.1`, `${l2}.A`)
      .cable(`${tm}.N_out`, `${neutro}.1`)
      .cable(`${neutro}.1`, `${l1}.B`)
      .cable(`${neutro}.1`, `${l2}.B`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.error).toBeNull();
    expect(r.componentes[l1].encendida).toBe(true);
    expect(r.componentes[l2].encendida).toBe(true);
    expect(r.componentes[fase].tension).toBeGreaterThan(200);
  });
});

describe("Conexión detallada", () => {
  function tomaConectada() {
    const a = new Armador();
    const { tm } = redConTM(a);
    const toma = a.agregar("toma", { potencia: 1000 }, "toma");
    a.cable(`${tm}.L_out`, `${toma}.L`).cable(`${tm}.N_out`, `${toma}.N`);
    const fase = a.escena.cables[a.escena.cables.length - 2];
    return { a, toma, fase };
  }

  it("punta en entrada: la toma no recibe tensión y el cable mide 'Sin conectar'", () => {
    const { a, toma, fase } = tomaConectada();
    fase.hasta.borne = "entrada";
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.error).toBeNull();
    expect(Math.abs(r.componentes[toma].tension)).toBeLessThan(1);
    expect(r.cables[fase.id].activo).toBe(false);
    expect(r.cables[fase.id].medidas.map((m) => m.valor)).toContain(T.electricidad.sinConectar);
  });

  it("punta floja: funciona, pero la conexión se quema y la toma queda sin tensión", () => {
    const { a, toma, fase } = tomaConectada();
    fase.hasta.flojo = true;
    const sim = new Simulacion(a.escena);
    expect(sim.correr(0.1).componentes[toma].potencia!).toBeGreaterThan(900);
    const r = sim.correr(60);
    expect(r.componentes[toma].avisos).toContain(T.electricidad.avisos.conexionQuemada);
    expect(Math.abs(r.componentes[toma].tension)).toBeLessThan(1);
    expect(r.componentes[toma].bornesQuemados).toEqual(["L"]);
  });

  it("punta firme: sin avisos después de un minuto", () => {
    const { a, toma } = tomaConectada();
    const r = new Simulacion(a.escena).correr(60);
    expect(r.componentes[toma].avisos ?? []).toEqual([]);
    expect(r.componentes[toma].potencia!).toBeGreaterThan(900);
  });
});

describe("Persona, carcasa y polaridad", () => {
  /** Red → (ID) → TM → toma, con los cables de la toma a elección. */
  function armar(opciones: { conID?: boolean; fuga?: number }) {
    const a = new Armador();
    const red = a.agregar("red", {}, "red");
    let origen = red;
    let [salL, salN] = ["L", "N"];
    let id: string | null = null;
    if (opciones.conID) {
      id = a.agregar("diferencial", {}, "id");
      a.cable(`${red}.L`, `${id}.L_in`).cable(`${red}.N`, `${id}.N_in`);
      origen = id;
      [salL, salN] = ["L_out", "N_out"];
    }
    const tm = a.agregar("termomagnetico", {}, "tm");
    a.cable(`${origen}.${salL}`, `${tm}.L_in`).cable(`${origen}.${salN}`, `${tm}.N_in`);
    const toma = a.agregar("toma", { potencia: 1000, fugaMa: opciones.fuga ?? 0 }, "toma");
    return { a, red, tm, toma, id };
  }

  function tocando(a: Armador, toma: string) {
    const sim = new Simulacion(a.escena);
    sim.estado = accion(sim.estado, toma, "tocar");
    return sim;
  }

  it("fase en el tornillo PE, sin ID, tocando: carcasa con tensión y descarga de fibrilación", () => {
    const { a, tm, toma } = armar({});
    a.cable(`${tm}.L_out`, `${toma}.PE`).cable(`${tm}.N_out`, `${toma}.N`);
    const r = tocando(a, toma).correr(0.1);
    expect(r.componentes[toma].avisos).toContain(T.electricidad.avisos.carcasaConTension);
    expect(r.componentes[toma].tocando).toBe(true);
    expect(gravedadDescarga(r.componentes[toma].corrientePersona!)).toBe("fibrilacion");
    expect(r.componentes[toma].avisos).toContain(T.electricidad.avisos.descarga);
  });

  it("mismo caso con ID: el ID dispara por fuga a tierra", () => {
    const { a, tm, toma, id } = armar({ conID: true });
    a.cable(`${tm}.L_out`, `${toma}.PE`).cable(`${tm}.N_out`, `${toma}.N`);
    const sim = tocando(a, toma);
    sim.correr(0.1);
    expect(sim.estado.protecciones[id!].disparado).toBe(true);
    expect(sim.estado.protecciones[id!].causa).toBe("fugaATierra");
  });

  it("PE de la toma sin conectar y fuga de 10 mA, tocando: la persona recibe la fuga", () => {
    const { a, tm, toma } = armar({ fuga: 10 });
    a.cable(`${tm}.L_out`, `${toma}.L`).cable(`${tm}.N_out`, `${toma}.N`);
    const r = tocando(a, toma).correr(0.1);
    expect(r.componentes[toma].corrientePersona!).toBeGreaterThan(0.005);
  });

  it("toma bien conectada con tierra, tocando: no se siente", () => {
    const { a, red, tm, toma } = armar({});
    a.cable(`${tm}.L_out`, `${toma}.L`).cable(`${tm}.N_out`, `${toma}.N`).cable(`${red}.PE`, `${toma}.PE`);
    const r = tocando(a, toma).correr(0.1);
    expect(r.componentes[toma].corrientePersona!).toBeLessThan(0.0005);
    expect(r.componentes[toma].avisos ?? []).toEqual([]);
  });

  it("soltar deja de pasar corriente por la persona", () => {
    const { a, tm, toma } = armar({});
    a.cable(`${tm}.L_out`, `${toma}.PE`).cable(`${tm}.N_out`, `${toma}.N`);
    const sim = tocando(a, toma);
    sim.estado = accion(sim.estado, toma, "soltar");
    const r = sim.correr(0.1);
    expect(r.componentes[toma].tocando).toBe(false);
    expect(r.componentes[toma].corrientePersona ?? 0).toBe(0);
  });

  it("L y N invertidos: funciona con el aviso polaridadInvertida", () => {
    const { a, tm, toma } = armar({});
    a.cable(`${tm}.L_out`, `${toma}.N`).cable(`${tm}.N_out`, `${toma}.L`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.componentes[toma].potencia!).toBeGreaterThan(900);
    expect(r.componentes[toma].avisos).toContain(T.electricidad.avisos.polaridadInvertida);
  });

  it("fase y neutro en el mismo tornillo: el TM dispara por cortocircuito", () => {
    const { a, tm, toma } = armar({});
    a.cable(`${tm}.L_out`, `${toma}.L`).cable(`${tm}.N_out`, `${toma}.L`);
    const sim = new Simulacion(a.escena);
    sim.correr(0.1);
    expect(sim.estado.protecciones[tm].causa).toBe("cortocircuito");
  });
});

describe("Conexión de módulos de riel (TM e ID)", () => {
  it("TM alimentado desde abajo: funciona igual (los polos no tienen sentido)", () => {
    const a = new Armador();
    const red = a.agregar("red", {}, "red");
    const tm = a.agregar("termomagnetico", {}, "tm");
    const lampara = a.agregar("lampara", { potencia: 60 }, "lampara");
    a.cable(`${red}.L`, `${tm}.L_out`).cable(`${red}.N`, `${tm}.N_out`);
    a.cable(`${tm}.L_in`, `${lampara}.A`).cable(`${lampara}.B`, `${tm}.N_in`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.componentes[lampara].encendida).toBe(true);
  });

  it("ID con el neutro de la carga devuelto del lado de la alimentación: dispara por fuga", () => {
    const a = new Armador();
    const red = a.agregar("red", {}, "red");
    const id = a.agregar("diferencial", {}, "id");
    const lampara = a.agregar("lampara", { potencia: 60 }, "lampara");
    a.cable(`${red}.L`, `${id}.L_in`).cable(`${red}.N`, `${id}.N_in`);
    // La fase sale del ID, pero el neutro vuelve al borne N de arriba: la corriente no pasa por el polo N.
    a.cable(`${id}.L_out`, `${lampara}.A`).cable(`${lampara}.B`, `${id}.N_in`);
    const r = new Simulacion(a.escena).correr(0.2);
    expect(r.componentes[id].disparado).toBe(true);
    expect(r.componentes[id].causa).toBe("fugaATierra");
  });

  it("fase y neutro en el mismo borne del TM: cortocircuito y disparo", () => {
    const a = new Armador();
    const red = a.agregar("red", {}, "red");
    const tm = a.agregar("termomagnetico", {}, "tm");
    a.cable(`${red}.L`, `${tm}.L_in`).cable(`${red}.N`, `${tm}.L_in`);
    const r = new Simulacion(a.escena).correr(0.1);
    expect(r.error).toBeNull();
    // El corto está antes del TM: no lo protege, pero la red lo denuncia por la corriente del cable.
    const corrientes = Object.values(r.cables).map((c) => c.corriente ?? 0);
    expect(Math.max(...corrientes)).toBeGreaterThan(100);
  });

  it("borne flojo en la salida del TM: se quema y la carga se apaga", () => {
    const a = new Armador();
    const { tm } = redConTM(a);
    const toma = a.agregar("toma", { potencia: 2000 }, "toma");
    a.cable(`${tm}.L_out`, `${toma}.L`).cable(`${tm}.N_out`, `${toma}.N`);
    const fase = a.escena.cables[a.escena.cables.length - 2];
    fase.desde.flojo = true;
    const r = new Simulacion(a.escena).correr(60);
    expect(r.componentes[tm].bornesQuemados).toEqual(["L_out"]);
    expect(r.componentes[tm].avisos).toContain(T.electricidad.avisos.conexionQuemada);
    expect(Math.abs(r.componentes[toma].tension)).toBeLessThan(1);
  });
});
