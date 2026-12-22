// Límites para revisar una instalación de vivienda, con la cláusula de la AEA 90364-7-770 (edición
// 2017) de donde sale cada uno. Solo los valores que hacen falta para calcular (RNF-10).
import type { SeccionCable } from "../../../../escena/tipos";

export const LIMITES = {
  /** 770.12.2.2: corriente admisible en caño, a 40 °C, en A, con dos y con tres cables cargados. */
  admisible: {
    monofasica: { 1: 11, 1.5: 15, 2.5: 21, 4: 28, 6: 36 } as Record<SeccionCable, number>,
    trifasica: { 1: 10, 1.5: 14, 2.5: 18, 4: 25, 6: 32 } as Record<SeccionCable, number>,
  },
  /** 770.12.2.2: reducción según los circuitos que comparten el caño. */
  reduccion: (circuitos: number) => (circuitos >= 3 ? 0.7 : circuitos === 2 ? 0.8 : 1),
  /** 770.11 y 770.14.4.4: secciones mínimas, en mm². La tierra, además, no va más fina que su fase. */
  seccion: { principal: 4, seccional: 2.5, iluminacion: 1.5, otros: 2.5, llaves: 1, proteccion: 2.5, jabalina: 4 },
  /** 770.6.6: calibre máximo de la térmica por tipo de circuito, en A. */
  calibre: { iluminacion: 16, tomas: 20, especial: 32 },
  /** 770.6.6: bocas por circuito. */
  bocas: 15,
  /** 770.16.5.3: calibre máximo de la térmica general, en A. */
  general: 63,
  /** 770.14.4.1: resistencia máxima de la puesta a tierra, en Ω. */
  tierra: 40,
  /** 770.10.3.8.2: circuitos de uso general que comparten un caño. */
  canoCompartido: { circuitos: 3, amperes: 36, bocas: 15 },
  /** 770.10.3.8.3: cables que admite un empalme retorcido, según el más grueso. */
  empalme: (seccion: number) => (seccion > 4 ? 0 : seccion === 4 ? 3 : 4),
  /** 770.8: demanda de un circuito con tomas, en VA, para calcular la caída sin mirar qué hay enchufado. */
  demanda: { tomas: 2200, especial: 3300 },
  /** 770.10.3.8.4: diámetro interior mínimo del caño de una línea principal o seccional, en mm. */
  interiorCano: 15,
  /** 770.15.6: caída de tensión máxima, como fracción de la nominal. */
  caida: { general: 0.03, motores: 0.05, arranque: 0.15 },
  /** Más que los 30 mA del diferencial: la resistencia de la jabalina baja un poco la corriente. */
  fugaEnsayoMa: 40,
};
