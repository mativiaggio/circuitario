// Gravedad de una descarga eléctrica a través de una persona, según umbrales fisiológicos
// de divulgación general (no tomados de la AEA).

export type GravedadDescarga = "imperceptible" | "perceptible" | "noPuedeSoltarse" | "fibrilacion";

export function gravedadDescarga(corrienteA: number): GravedadDescarga {
  const i = Math.abs(corrienteA);
  if (i < 0.0005) return "imperceptible";
  if (i < 0.01) return "perceptible";
  if (i < 0.03) return "noPuedeSoltarse";
  return "fibrilacion";
}
