import type { Medida, ResultadoBase } from "../../tipos";

export type CausaDisparo = "sobrecarga" | "cortocircuito" | "fugaATierra" | "prueba";

export interface EstadoProteccion {
  disparado: boolean;
  causa: CausaDisparo | null;
  /** Energía térmica acumulada (0 a 1) de un termomagnético. */
  energia: number;
}

/** Contacto de una punta de cable en un borne (tornillo). */
export interface EstadoContacto {
  /** Sobretemperatura en K. */
  temperatura: number;
  quemado: boolean;
  /** Borne y ajuste con que se calculó; si cambian, el contacto vuelve a estar como nuevo. */
  firma: string;
}

export interface EstadoElectrico {
  tiempo: number;
  protecciones: Record<string, EstadoProteccion>;
  /** Por claveContacto(cableId, extremo). */
  contactos: Record<string, EstadoContacto>;
  /** Componentes cuya carcasa está tocando una persona. No se guarda en la escena. */
  tocando: Record<string, boolean>;
  /** Protectores de tensión por id. */
  protectores?: Record<string, EstadoProtectorTension>;
  /** Pulsadores que se están manteniendo apretados. No se guarda en la escena. */
  pulsados?: Record<string, boolean>;
  /** Carga de la batería del celular enchufado en cada toma USB, de 0 a 100. */
  cargas?: Record<string, number>;
  /** Energía que contó el medidor de cada pilar, en kWh. */
  energias?: Record<string, number>;
  /** Segundos que lleva con tensión cada artefacto con motor (0: detenido). */
  arranques?: Record<string, number>;
  /** Batería de cada luz de emergencia, de 0 a 100. */
  baterias?: Record<string, number>;
  /** Contactores con la bobina atraída. */
  contactores?: Record<string, boolean>;
  /** Segundos que le quedan a cada automático de escalera. */
  temporizadores?: Record<string, number>;
  /** Segundos seguidos que lleva cada artefacto con demasiada tensión. */
  sobretensiones?: Record<string, number>;
  /** Artefactos quemados y por qué. No se guarda en la escena. */
  quemados?: Record<string, CausaQuemado>;
  /** Pilares donde acaba de caer un rayo: se resuelve en el paso siguiente. */
  rayoPendiente?: Record<string, boolean>;
  /** Rayos que cayeron en cada pilar. */
  rayos?: Record<string, number>;
  /** Rayos que absorbió el cartucho de cada descargador. */
  descargas?: Record<string, number>;
  /** Tipo de cada componente en el paso anterior, para reiniciar el estado si cambia. */
  tipos?: Record<string, string>;
}

export type CausaQuemado = "sobretension" | "rayo";

export type CorteTension = "alta" | "baja" | "sinTension" | "reconectando";

export interface EstadoProtectorTension {
  cortado: boolean;
  causa: CorteTension | null;
  /** Segundos que faltan para reconectar, cuando la tensión ya volvió al rango. */
  espera: number;
}

/** Resultado de simulación de un componente. */
export interface ResultadoComponente {
  medidas: Medida[];
  /** Tensión entre los bornes principales, en V. */
  tension: number;
  /** Corriente que lo atraviesa, en A. */
  corriente: number;
  /** Potencia disipada (cargas), en W. */
  potencia?: number;
  /** Lámpara: brillo de 0 a 1 y si se considera encendida. */
  brillo?: number;
  encendida?: boolean;
  /** TM e ID. */
  disparado?: boolean;
  causa?: CausaDisparo | null;
  /** TM: avance hacia el disparo térmico, de 0 a 1. */
  progresoTermico?: number;
  /** ID: corriente diferencial en A. */
  corrienteDiferencial?: number;
  /** Problemas a la vista: conexión quemada, carcasa con tensión, etc. */
  avisos?: string[];
  /** Bornes con una punta de cable quemada. */
  bornesQuemados?: string[];
  /** Toma: si una persona toca la carcasa y la corriente que la atraviesa, en A. */
  tocando?: boolean;
  /** Tensión entre la carcasa y el piso, en V. */
  tensionContacto?: number;
  corrientePersona?: number;
  /** Protector de tensión: por qué corta (o null si deja pasar) y cuánto falta para reconectar. */
  corte?: CorteTension | null;
  reconexion?: number;
  /** Artefacto quemado: hay que cambiarlo. */
  quemado?: CausaQuemado;
  /** Pilar: estado del fusible de cada fase. */
  fusibles?: { borne: string; etiqueta: string; quemado: boolean; causa: CausaDisparo | null }[];
  /** Pilar: cuántos rayos cayeron. */
  rayos?: number;
  /** Contactor o automático de escalera: si sus contactos están cerrados. */
  accionado?: boolean;
  /** Automático de escalera: segundos que quedan. */
  restante?: number;
  /** Descargador: rayos que absorbió su cartucho y si ya se agotó. */
  descargas?: number;
  agotado?: boolean;
  /** Pilar o medidor de riel: energía que contó, en kWh. */
  energia?: number;
  /** Artefacto: si está andando y si su motor todavía está arrancando. */
  funcionando?: boolean;
  arrancando?: boolean;
  /** Timbre: si está sonando. */
  sonando?: boolean;
  /** Pulsador: si está apretado. */
  apretado?: boolean;
  /** Batería (0 a 100) y si está cargando: celular de la toma USB o luz de emergencia. */
  carga?: number;
  cargando?: boolean;
  /** Caja: resultado de cada módulo por lugar ("m1"…"m6"). */
  modulos?: Record<string, ResultadoComponente>;
}

export interface ResultadoCable {
  medidas: Medida[];
  activo: boolean;
  corriente: number;
  largo: number;
  resistencia: number;
  /** Tensión que se pierde en el cable, en V. */
  caida?: number;
  avisos?: string[];
}

export interface ResultadoConducto {
  medidas: Medida[];
  avisos?: string[];
  /** Cables que lleva y parte de la sección interior que ocupan (1 = llena). */
  cantidad: number;
  ocupacion: number;
  /** Rótulo corto para el dibujo. */
  rotulo: string;
}

export interface ResultadoElectrico extends ResultadoBase<ResultadoComponente> {
  componentes: Record<string, ResultadoComponente>;
  cables: Record<string, ResultadoCable>;
  conductos?: Record<string, ResultadoConducto>;
}
