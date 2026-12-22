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
  resistenciaPuestaATierra: 10, // Ω del borne PE de la Red: jabalina más tierra del transformador
  /** Puesta a tierra del neutro del transformador, en Ω: une la referencia con la tierra lejana. */
  resistenciaTierraTransformador: 2,
  /** Resistencia de una jabalina si no se indica otra, en Ω. */
  resistenciaJabalina: 10,
  /** Falla franca: la fase toca la carcasa metálica, en Ω. */
  resistenciaFalla: 0.05,

  /** Parte de la sección interior de un caño que pueden ocupar los cables (AEA 90364-7-770, 770.10.3.8.4). */
  ocupacionMaximaCano: 0.35,

  /** Fusible de la toma primaria del pilar, en A. */
  fusiblePilar: 40,
  /** Tensión por debajo de la que un motor se considera detenido, en V. */
  tensionMotorDetenido: 50,
  /** Tensión mínima con la que el driver de un tubo LED mantiene la luz, en V. */
  tensionMinimaDriver: 90,
  /** Luz de emergencia: consumo cargando y con la batería llena, en W, y autonomía en minutos. */
  potenciaCargaEmergencia: 5,
  potenciaEmergenciaLlena: 0.5,
  autonomiaEmergencia: 90,

  medicion: {
    /** Por debajo de esto, en V, el multímetro acepta medir continuidad. */
    sinTension: 1,
    /** Hasta esta resistencia, en Ω, suena la chicharra de continuidad. */
    continuidad: 40,
    /** A partir de esta, en Ω, se lee como circuito abierto. */
    abierto: 2e6,
    /** Tensión a tierra con la que prende el buscapolo, en V. */
    buscapolo: 60,
  },
  /** Sobretensión que quema un artefacto: V a partir de los que cuenta y segundos que aguanta. */
  sobretension: { umbral: 280, segundos: 2 },
  /** Calefactor trifásico: potencia total, en W. */
  potenciaCalefactor: 6000,
  contactor: {
    /** Tensión de bobina con la que cierra y por debajo de la que abre, en V. */
    tensionCierre: 170,
    tensionApertura: 100,
    potenciaBobina: 4, // W
  },
  automaticoEscalera: {
    minutos: 3, // si no se indica otro tiempo
    potencia: 1, // W
    resistenciaMando: 220e3, // Ω entre la entrada del pulsador y el neutro
  },
  /** Rayos que aguanta el cartucho de un descargador. */
  rayosDescargador: 3,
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
  resistenciaAislacion: 10e6, // Ω entre una carcasa y el piso
  resistenciaPersona: 1000, // Ω de una persona que toca la carcasa parada en el piso

  maxIteracionesDisparo: 10,
} as const;
