import { describe, expect, it } from "vitest";
import { gravedadDescarga } from "./descarga";

describe("gravedad de una descarga", () => {
  it.each([
    [0.0004, "imperceptible"],
    [0.005, "perceptible"],
    [0.02, "noPuedeSoltarse"],
    [0.03, "fibrilacion"],
  ] as const)("%f A → %s", (i, esperado) => {
    expect(gravedadDescarga(i)).toBe(esperado);
  });
});
