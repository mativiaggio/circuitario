import { describe, expect, it } from "vitest";
import { BORNE_ENTRADA } from "../escena/tipos";
import { T } from "../textos";
import { crearEscenaVacia, type Escena } from "../escena/tipos";
import { bornesDe, type DefinicionComponente } from "../modulos/tipos";
import {
  agregarPuente,
  ajustarPunta,
  BORNE_ENTRADA_ABAJO,
  borneDeConexion,
  borneParaDibujar,
  conectarPunta,
  contarSueltas,
  necesitaBorneEntrada,
  puntasDe,
  tieneEntradaAbajo,
  usaInterior,
} from "./conexionDetallada";

const base = {
  parametrosPorDefecto: {},
  editorParametros: [],
  descripcion: { queEs: "", queHace: "", comoSeUsa: "" },
  Vista: () => null,
};
const conInterior: DefinicionComponente = {
  ...base,
  tipo: "toma",
  nombre: "Toma",
  bornes: [
    { id: "L", etiqueta: "L", lado: "arriba" },
    { id: "N", etiqueta: "N", lado: "arriba" },
  ],
  Interior: () => null,
};
const sinInterior: DefinicionComponente = {
  ...base,
  tipo: "tm",
  nombre: "TM",
  bornes: [{ id: "L_out", etiqueta: "L", lado: "abajo" }],
};
const defs = { toma: conInterior, tm: sinInterior };

function escena(): Escena {
  const e = crearEscenaVacia();
  e.componentes.push(
    { id: "t", tipo: "toma", x: 0, y: 0, parametros: {} },
    { id: "p", tipo: "tm", x: 0, y: 0, parametros: {} },
  );
  e.cables.push(
    { id: "c1", desde: { componenteId: "p", borne: "L_out" }, hasta: { componenteId: "t", borne: "entrada" }, color: "marron", seccionMm2: 2.5 },
    { id: "c2", desde: { componenteId: "t", borne: "L" }, hasta: { componenteId: "t", borne: "entrada" }, color: "rojo", seccionMm2: 2.5 },
  );
  return e;
}

describe("conexión detallada", () => {
  it("usaInterior depende de la definición y del modo de la escena", () => {
    const e = escena();
    expect(usaInterior(conInterior, e)).toBe(true);
    expect(usaInterior(sinInterior, e)).toBe(false);
    expect(usaInterior(conInterior, { ...e, config: { ...e.config, conexionDetallada: false } })).toBe(false);
  });

  it("borneParaDibujar lleva los bornes internos a la entrada", () => {
    const e = escena();
    expect(borneParaDibujar(conInterior, e, "L")).toBe("entrada");
    expect(borneParaDibujar(sinInterior, e, "L_out")).toBe("L_out");
  });

  it("conectarPunta deja el tornillo flojo sin mutar la escena", () => {
    const e = escena();
    const nueva = conectarPunta(e, "c1", "hasta", "N");
    expect(nueva.cables[0].hasta).toEqual({ componenteId: "t", borne: "N", flojo: true });
    expect(e.cables[0].hasta.borne).toBe("entrada");
  });

  it("conectarPunta a la entrada saca el ajuste", () => {
    const e = conectarPunta(escena(), "c1", "hasta", "N");
    expect(conectarPunta(e, "c1", "hasta", "entrada").cables[0].hasta).toEqual({ componenteId: "t", borne: "entrada" });
  });

  it("ajustarPunta aprieta y afloja", () => {
    const e = conectarPunta(escena(), "c1", "hasta", "N");
    expect(ajustarPunta(e, "c1", "hasta", false).cables[0].hasta.flojo).toBeUndefined();
    expect(ajustarPunta(e, "c1", "hasta", true).cables[0].hasta.flojo).toBe(true);
  });

  it("puntasDe: un puente aporta dos puntas, y un cable borrado desaparece", () => {
    const e = escena();
    const puntas = puntasDe(e, "t", defs);
    expect(puntas).toHaveLength(3);
    expect(puntas[0]).toMatchObject({ cableId: "c1", extremo: "hasta", color: "marron", origen: "TM · L", borne: "entrada", flojo: false });
    expect(puntas.filter((p) => p.cableId === "c2")).toHaveLength(2);
    const sinC2 = { ...e, cables: e.cables.filter((c) => c.id !== "c2") };
    expect(puntasDe(sinC2, "t", defs).map((p) => p.cableId)).toEqual(["c1"]);
  });

  it("necesitaBorneEntrada con puntas sueltas aunque la conexión detallada esté apagada", () => {
    const e = { ...escena(), config: { escalaMetrosPorPx: 0.02, conexionDetallada: false } };
    expect(necesitaBorneEntrada(e, "t")).toBe(true);
    expect(necesitaBorneEntrada(e, "p")).toBe(false);
  });

  it("contarSueltas", () => {
    expect(contarSueltas(escena(), "t")).toBe(2);
    expect(contarSueltas(escena(), "p")).toBe(0);
  });
});

describe("bornes que dependen de los parámetros", () => {
  const caja: DefinicionComponente = {
    ...base,
    tipo: "caja",
    nombre: "Caja",
    bornes: [],
    bornesDe: (c) => (c.parametros.m1 === "punto" ? [{ id: "m1_A", etiqueta: "1A", lado: "abajo" }] : []),
  };
  const definiciones = { ...defs, caja };
  function conCaja(modulo: string): Escena {
    const e = crearEscenaVacia();
    e.config.conexionDetallada = false;
    e.componentes.push(
      { id: "tm", tipo: "tm", x: 0, y: 0, parametros: {} },
      { id: "caja", tipo: "caja", x: 0, y: 0, parametros: { m1: modulo } },
    );
    e.cables.push({
      id: "c1",
      desde: { componenteId: "tm", borne: "L_out" },
      hasta: { componenteId: "caja", borne: "m1_A" },
      color: "marron",
      seccionMm2: 2.5,
    });
    return e;
  }

  it("bornesDe usa los bornes dinámicos y cae en los fijos", () => {
    const e = conCaja("punto");
    expect(bornesDe(caja, e.componentes[1]).map((b) => b.id)).toEqual(["m1_A"]);
    expect(bornesDe(sinInterior, e.componentes[0]).map((b) => b.id)).toEqual(["L_out"]);
  });

  it("una punta en un borne que ya no existe se dibuja en la entrada y cuenta como suelta", () => {
    const e = conCaja("vacio");
    expect(borneParaDibujar(caja, e, "m1_A", e.componentes[1])).toBe("entrada");
    expect(contarSueltas(e, "caja", definiciones)).toBe(1);
    expect(necesitaBorneEntrada(e, "caja", definiciones)).toBe(true);
  });

  it("en el interior, la punta de un borne que ya no existe aparece suelta", () => {
    const e = conCaja("vacio");
    expect(puntasDe(e, "caja", definiciones)[0].borne).toBe("entrada");
  });

  it("con el módulo puesto, la punta va a su borne", () => {
    const e = conCaja("punto");
    expect(borneParaDibujar(caja, e, "m1_A", e.componentes[1])).toBe("m1_A");
    expect(contarSueltas(e, "caja", definiciones)).toBe(0);
  });
});

describe("puente dentro de un componente", () => {
  it("agrega un cable con las dos puntas sueltas en el componente", () => {
    const e = escena();
    const n = agregarPuente(e, "toma", { color: "marron", seccionMm2: 1.5 }, "p1");
    const cable = n.cables.at(-1)!;
    expect(cable).toEqual({
      id: "p1",
      desde: { componenteId: "toma", borne: "entrada" },
      hasta: { componenteId: "toma", borne: "entrada" },
      color: "marron",
      seccionMm2: 1.5,
    });
    expect(puntasDe(n, "toma", defs).filter((p) => p.cableId === "p1")).toHaveLength(2);
    expect(puntasDe(n, "toma", defs).find((p) => p.cableId === "p1")?.origen).toBe(T.interior.puente);
  });

  it("marca las puntas del puente como puente, y las de un cable de afuera no", () => {
    const n = agregarPuente(escena(), "toma", { color: "marron", seccionMm2: 1.5 }, "p1");
    const puntas = puntasDe(n, "toma", defs);
    expect(puntas.filter((p) => p.cableId === "p1").map((p) => p.puente)).toEqual([true, true]);
    expect(puntas.filter((p) => p.cableId !== "p1").every((p) => !p.puente)).toBe(true);
  });
});

describe("entrada de abajo", () => {
  const modular: DefinicionComponente = {
    ...base,
    tipo: "tm",
    nombre: "TM",
    bornes: [
      { id: "L_in", etiqueta: "L", lado: "arriba" },
      { id: "L_out", etiqueta: "L", lado: "abajo" },
    ],
    Vista: () => null,
    Interior: () => null,
  };

  it("en un aparato con bornes arriba y abajo, los cables de abajo entran por abajo", () => {
    const e = escena();
    expect(borneParaDibujar(modular, e, "L_in")).toBe(BORNE_ENTRADA);
    expect(borneParaDibujar(modular, e, "L_out")).toBe(BORNE_ENTRADA_ABAJO);
    expect(tieneEntradaAbajo(modular)).toBe(true);
  });

  it("si todos los bornes están del mismo lado, todo entra por arriba", () => {
    const e = escena();
    expect(borneParaDibujar(conInterior, e, "L")).toBe(BORNE_ENTRADA);
    expect(tieneEntradaAbajo(conInterior)).toBe(false);
  });

  it("un cable soltado en la entrada de abajo llega suelto (a la entrada)", () => {
    expect(borneDeConexion(BORNE_ENTRADA_ABAJO)).toBe(BORNE_ENTRADA);
    expect(borneDeConexion("L_out")).toBe("L_out");
  });
});
