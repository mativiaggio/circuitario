// Constantes físicas y de protecciones (ERS sección 6). Ajustables sin tocar la lógica.

export const CONFIG_MOTOR = {
  tensionRed: 220, // V eficaces
  /** Por debajo de esto, el protector de tensión se considera sin alimentación. */
  tensionMinimaProtector: 50,
  /** Celular en una toma USB: potencia mientras carga y cuando ya está lleno, en W. */
  potenciaCargaCelular: 10,
  potenciaCelularLleno: 0.5,
  /** Carga inicial del celular y cuánto sube por segundo simulado, en %. */
  cargaInicialCelular: 20,
  velocidadCarga: 0.5,
  /** Tensión mínima para que carguen la toma USB y suene el timbre, en V. */
  tensionMinimaAparato: 150,
  /** Timbre: potencia en W. */
  potenciaTimbre: 8,
  resistenciaFuente: 0.2, // Ω en L y en N
  resistenciaPuestaATierra: 10, // Ω entre PE y la referencia
  resistividadCobre: 0.0175, // Ω·mm²/m
  largoMinimoCable: 0.1, // m
  resistenciaPoloProteccion: 0.005, // Ω por polo de TM e ID cerrados
  resistenciaLlave: 0.001, // Ω de una llave cerrada
  gmin: 1e-9, // S de cada nodo a la referencia
  umbralEncendido: 0.5, // fracción de la potencia nominal para considerar una lámpara encendida
  umbralCorrienteVisible: 0.001, // A, para "Mostrar corriente"

  termomagnetico: {
    kMagnetico: { B: 5, C: 10 } as Record<string, number>,
    umbralTermico: 1.13, // × In
    constanteDisparo: 40, // s, en t_disp = C / ((I/In)² − 1)
    tiempoEnfriamiento: 30, // s para enfriar de 1 a 0
  },

  diferencial: {
    sensibilidad: 0.03, // A
  },

  contacto: {
    resistenciaFlojo: 0.3, // Ω de un tornillo sin ajustar
    rth: 10, // K/W, resistencia térmica del contacto
    tau: 20, // s, constante de tiempo térmica
    umbralQuemado: 50, // K de sobretemperatura a la que se quema
  },

  tensionCarcasaPeligrosa: 50, // V entre la carcasa y tierra
  resistenciaPersona: 1000, // Ω de una persona que toca la carcasa parada en el piso

  maxIteracionesDisparo: 10,
} as const;
