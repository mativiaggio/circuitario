import { describe, expect, it } from "vitest";
import { crearEscenaVacia, type Escena } from "../escena/tipos";
import { MAX_HISTORIAL, aplicarCambio, deshacer, historialInicial, rehacer } from "./historial";

const conEscala = (e: number): Escena => ({ ...crearEscenaVacia(), config: { escalaMetrosPorPx: e } });

describe("historial (RF-07)", () => {
  it("deshace y rehace", () => {
    let h = historialInicial(conEscala(1));
    h = aplicarCambio(h, conEscala(2));
    h = aplicarCambio(h, conEscala(3));
    h = deshacer(h);
    expect(h.presente.config.escalaMetrosPorPx).toBe(2);
    h = deshacer(h);
    expect(h.presente.config.escalaMetrosPorPx).toBe(1);
    h = deshacer(h);
    expect(h.presente.config.escalaMetrosPorPx).toBe(1);
    h = rehacer(rehacer(h));
    expect(h.presente.config.escalaMetrosPorPx).toBe(3);
  });

  it("un cambio nuevo borra el futuro", () => {
    let h = aplicarCambio(historialInicial(conEscala(1)), conEscala(2));
    h = aplicarCambio(deshacer(h), conEscala(5));
    expect(h.futuro).toHaveLength(0);
    expect(rehacer(h).presente.config.escalaMetrosPorPx).toBe(5);
  });

  it("guarda al menos 50 pasos", () => {
    let h = historialInicial(conEscala(0));
    for (let i = 1; i <= 120; i++) h = aplicarCambio(h, conEscala(i));
    expect(h.pasado.length).toBe(MAX_HISTORIAL);
    for (let i = 0; i < 50; i++) h = deshacer(h);
    expect(h.presente.config.escalaMetrosPorPx).toBe(70);
  });

  it("fusiona cambios seguidos con la misma clave", () => {
    let h = historialInicial(conEscala(1));
    h = aplicarCambio(h, conEscala(2), "p", 1000);
    h = aplicarCambio(h, conEscala(3), "p", 1500);
    h = aplicarCambio(h, conEscala(4), "p", 5000); // fuera de la ventana
    expect(h.pasado).toHaveLength(2);
    expect(deshacer(h).presente.config.escalaMetrosPorPx).toBe(3);
  });
});
