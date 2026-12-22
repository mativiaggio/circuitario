import { describe, expect, it } from "vitest";
import { crearEscenaVacia, type Escena } from "../../../../escena/tipos";
import { T } from "../../../../textos";
import { firma, revisar } from "./index";
import { ENSAYOS } from "./ensayos";
import { REGLAS } from "./reglas";
import { cable, cambiar, cano, comp, instalacionCorrecta, instalacionTrifasica, poner, tender } from "./referencia.test-utils";

const base = instalacionCorrecta();

function congelar<X>(x: X): X {
  if (x && typeof x === "object") {
    Object.values(x).forEach(congelar);
    Object.freeze(x);
  }
  return x;
}

describe("informe de la revisión", () => {
  it("CA-23: la instalación de referencia no tiene defectos", () => {
    for (const e of [base, instalacionTrifasica(true)]) {
      const r = revisar(e);
      expect(r.hallazgos).toEqual([]);
      expect(r.impedimento).toBeUndefined();
      expect(r.correctos.length).toBeGreaterThan(15);
      expect(r.sinRevisar.length).toBeGreaterThan(0);
      expect(r.aclaracion).toMatch(/matriculado/);
    }
  });

  it("cada control tiene sus textos", () => {
    for (const { id } of [...REGLAS, ...ENSAYOS]) expect(T.electricidad.revision.reglas[id], id).toBeDefined();
  });

  it("CA-24: 1,5 mm² con 16 A es grave, con cláusula, arreglo y lugar", () => {
    const [h, ...resto] = revisar(cambiar(base, (e) => void (comp(e, "tab").parametros.f1c5_in = 16))).hallazgos;
    expect(resto).toEqual([]);
    expect(h).toMatchObject({ id: "cable-termica", nivel: "grave" });
    expect(h.referencia).toContain("770.15.2.1");
    expect(h.detalles.join()).toMatch(/1,5 mm², que admite 15 A.*16 A/);
    expect(h.lugares).toContainEqual({ cableId: "tab.f1c5_N_out>lamp.B" });
  });

  it("ordena por gravedad y junta lo repetido sin repetir lugares", () => {
    const r = revisar(cambiar(base, (e) => {
      e.cables = e.cables.filter((c) => !c.id.includes("m1_PE") && !c.id.includes("f1c9"));
      cable(e, "tab.f1c7_N_out>t1.m1_N").color = "negro";
    }));
    const orden = ["grave", "corregir", "recomendacion"];
    const niveles = r.hallazgos.map((h) => orden.indexOf(h.nivel));
    expect(niveles).toEqual([...niveles].sort());
    const masas = r.hallazgos.find((h) => h.id === "masas")!;
    expect(masas.lugares).toEqual([{ componenteId: "t1" }, { componenteId: "t2" }]);
  });

  it("sin pilar o sin nada conectado dice qué falta", () => {
    expect(revisar(crearEscenaVacia()).impedimento).toBe(T.electricidad.revision.sinRed);
    const solo = crearEscenaVacia();
    poner(solo, "pilar", "pilar");
    const r = revisar(solo);
    expect(r.impedimento).toBe(T.electricidad.revision.sinCircuitos);
    expect(r.hallazgos).toEqual([]);
  });

  it("CA-28: no modifica la escena", () => {
    const congelada = congelar(structuredClone(base));
    expect(() => revisar(congelada)).not.toThrow();
    expect(congelada).toEqual(base);
  });

  it("la firma ignora las llaves y ve los cambios de la instalación", () => {
    const con = (f: (e: Escena) => void) => firma(cambiar(base, f)) === firma(base);
    expect(con((e) => void (comp(e, "tecla").parametros.m1_cerrada = true))).toBe(true);
    expect(con((e) => void (comp(e, "tab").parametros.f1c5_cerrado = false))).toBe(true);
    expect(con((e) => void (cable(e, "t1.m1_L>t2.m1_L").seccionMm2 = 4))).toBe(false);
    expect(con((e) => void (comp(e, "t1").x = 300))).toBe(false);
    expect(con((e) => void (comp(e, "t1").parametros.m1_enchufado = true))).toBe(false);
  });

  it("declara lo que no pudo mirar: trifásicas, aparatos sueltos y con falla", () => {
    const S = T.electricidad.revision.sinRevisar;
    expect(revisar(instalacionTrifasica(true)).sinRevisar).toContainEqual(S.trifasicas);
    expect(revisar(base).sinRevisar).not.toContainEqual(S.trifasicas);
    const r = revisar(cambiar(base, (e) => {
      poner(e, "nada", "pava");
      comp(e, "t1").parametros.m1_falla = true;
    }));
    expect(r.hallazgos).toEqual([]);
    expect(r.sinRevisar).toContainEqual(S.desconectados(1));
    expect(r.sinRevisar).toContainEqual(S.falla(1));
  });

  it("con 100 componentes tarda menos de 2 s", () => {
    const e = cambiar(base, (x) => {
      for (let i = 3; i <= 95; i++) {
        poner(x, `t${i}`, "caja", { m1: "toma" });
        cano(x, `t${i - 1}`, `t${i}`);
        for (const b of ["L", "N", "PE"]) tender(x, `t${i - 1}.m1_${b}`, `t${i}.m1_${b}`, "marron", 2.5);
      }
    });
    // El mejor de tres: lo que se mide es la revisión, no lo ocupada que esté la máquina.
    const tiempos = [1, 2, 3].map(() => {
      const inicio = performance.now();
      revisar(structuredClone(e));
      return performance.now() - inicio;
    });
    expect(Math.min(...tiempos)).toBeLessThan(2000);
  }, 20000);
});
