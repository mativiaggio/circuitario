// Contrato de módulo (ERS sección 5). El editor solo conoce esta interfaz.
import type { ComponentType, ReactNode } from "react";
import type { ColorCable, Componente, Escena, ValorParametro } from "../escena/tipos";

export interface DefinicionBorne {
  id: string;
  etiqueta: string;
  lado: "arriba" | "abajo" | "izquierda" | "derecha";
}

export type CampoParametro = (
  | { id: string; etiqueta: string; tipo: "numero"; min: number; max: number; paso: number }
  | { id: string; etiqueta: string; tipo: "opciones"; opciones: { valor: ValorParametro; etiqueta: string }[] }
  | { id: string; etiqueta: string; tipo: "booleano" }
) & {
  /** Valor a mostrar si el componente todavía no lo tiene (campos que dependen de los parámetros). */
  porDefecto?: ValorParametro;
}

/** Una magnitud para mostrar en el panel de propiedades. */
export interface Medida {
  etiqueta: string;
  valor: string;
}

/** Lo mínimo que el editor necesita de cualquier resultado de simulación. */
export interface ResultadoBase<RC = unknown> {
  error: string | null;
  tiempo: number;
  componentes: Record<string, RC & { medidas: Medida[]; avisos?: string[] }>;
  cables: Record<string, { medidas: Medida[]; activo: boolean; avisos?: string[] }>;
  conductos?: Record<string, { medidas: Medida[]; avisos?: string[]; rotulo: string }>;
}

export interface VistaProps<RC = unknown> {
  componente: Componente;
  resultado: (RC & { medidas: Medida[] }) | undefined;
  /** Cambia parámetros de la escena (pasa por deshacer/rehacer). */
  /** `campo`: cambios seguidos del mismo campo se deshacen de una vez (una perilla que se gira). */
  cambiarParametros(cambios: Record<string, ValorParametro>, campo?: string): void;
  /** Acción sobre el estado de simulación (rearmar, test). No pasa por deshacer. */
  accion(nombre: string): void;
}

/** Punta de un cable que llega a un componente, vista desde su interior. */
export interface PuntaCable {
  cableId: string;
  extremo: "desde" | "hasta";
  color: ColorCable;
  /** De dónde viene el cable, por ejemplo "Termomagnético · L". */
  origen: string;
  /** Borne donde está conectada, o "entrada" si está suelta. */
  borne: string;
  flojo: boolean;
  /** Las dos puntas del cable están en este mismo componente (un puente entre bornes). */
  puente?: boolean;
}

export interface InteriorProps<RC = unknown> {
  componente: Componente;
  puntas: PuntaCable[];
  resultado: (RC & { medidas: Medida[]; avisos?: string[] }) | undefined;
  /** Lleva la punta a un borne (queda floja) o la saca, con "entrada". Pasa por deshacer. */
  conectar(cableId: string, extremo: "desde" | "hasta", borne: string): void;
  ajustar(cableId: string, extremo: "desde" | "hasta", flojo: boolean): void;
  accion(nombre: string): void;
  /** Agrega un cable corto con las dos puntas sueltas en el componente (puente entre bornes). */
  puente?(): void;
  /** Saca un puente (borra ese cable). Pasa por deshacer. */
  quitarPuente?(cableId: string): void;
  /** Selector de color y sección del cable con que se hacen los puentes (lo pone el editor). */
  selectorCablePuente?: ReactNode;
  /** Con un instrumento en la mano: los clics apoyan sus puntas en vez de tocar los tornillos. */
  medicion?: MedicionInterior;
}

export interface MedicionInterior {
  objetivo: "borne" | "cable";
  tocarBorne(borne: string): void;
  tocarCable(cableId: string): void;
  /** Punta apoyada en ese borne, si hay. */
  marcaBorne(borne: string): MarcaPunta | null;
  cableEnganchado(cableId: string): boolean;
}

export type MarcaPunta = "roja" | "negra";

/** Texto de ayuda que se muestra en la paleta y en el panel. */
export interface DescripcionComponente {
  queEs: string;
  queHace: string;
  comoSeUsa: string;
}

export interface DefinicionComponente<RC = unknown> {
  tipo: string;
  nombre: string;
  descripcion: DescripcionComponente;
  bornes: DefinicionBorne[];
  parametrosPorDefecto: Record<string, ValorParametro>;
  editorParametros: CampoParametro[];
  Vista: ComponentType<VistaProps<RC>>;
  /** Silueta para la paleta y el panel. Los parámetros distinguen las variantes. */
  Icono?: ComponentType<{ parametros?: Record<string, ValorParametro> }>;
  /** Si está, con la conexión detallada los cables se conectan por dentro del componente. */
  Interior?: ComponentType<InteriorProps<RC>>;
  /** Bornes que dependen de los parámetros (por ejemplo, una caja con módulos a elección). */
  bornesDe?(c: Componente): DefinicionBorne[];
  /** Campos del panel que dependen de los parámetros. */
  camposDe?(c: Componente): CampoParametro[];
  /** Variantes listas para agregar desde la paleta. */
  presets?: { nombre: string; parametros: Record<string, ValorParametro> }[];
  /** Completa un cambio de parámetros (por ejemplo, borrar los ajustes de un módulo que se saca). */
  ajustarCambios?(c: Componente, cambios: Record<string, ValorParametro>): Record<string, ValorParametro>;
  /** No se ofrece en la paleta (queda para escenas viejas). */
  oculto?: boolean;
  /** Título del grupo en la paleta. */
  grupo?: string;
}

export function bornesDe(def: DefinicionComponente<never> | DefinicionComponente, c: Componente): DefinicionBorne[] {
  return def.bornesDe ? def.bornesDe(c) : def.bornes;
}

export function camposDe(def: DefinicionComponente<never> | DefinicionComponente, c: Componente): CampoParametro[] {
  return def.camposDe ? def.camposDe(c) : def.editorParametros;
}

/** Componente que la pinza pelacable pone sobre un cable, en el punto donde se pela. */
export interface PuntoEnCable {
  /** Tipo de componente que se pone sobre el cable. */
  tipo: string;
  /** Su único borne, donde llegan los tramos y los empalmes. */
  borne: string;
  /** Tamaño del nodo, para centrarlo donde se hizo clic. */
  ancho: number;
  alto: number;
}

export interface DefinicionConducto {
  nombre: string;
  descripcion: DescripcionComponente;
  campos: CampoParametro[];
  parametrosPorDefecto: Record<string, ValorParametro>;
  /** Si a un componente de ese tipo puede llegar un conducto. */
  admite(tipo: string): boolean;
  /** Ancho del dibujo, en px. */
  ancho(parametros: Record<string, ValorParametro>): number;
}

/** Dónde se apoya un instrumento: en un borne o enganchado a un cable. */
export type PuntaMedicion = { componenteId: string; borne: string } | { cableId: string };

export interface Lectura {
  /** Lo que muestra el visor. */
  texto: string;
  /** Valor numérico, o null si no hay lectura. */
  valor: number | null;
  detalle?: string;
  tono: "normal" | "activo" | "peligro";
}

export interface Instrumento {
  id: string;
  nombre: string;
  ayuda: string;
  objetivo: "borne" | "cable";
  /** Cuántas puntas hay que apoyar. */
  puntas: 1 | 2;
  modos?: { id: string; nombre: string }[];
  Icono?: ComponentType;
}

export type NivelHallazgo = "grave" | "corregir" | "recomendacion";

/** Dónde está un defecto en el plano. */
export type LugarRevision = { componenteId: string } | { cableId: string } | { conductoId: string };

export interface Hallazgo {
  id: string;
  nivel: NivelHallazgo;
  titulo: string;
  /** Qué se encontró, un renglón por caso. */
  detalles: string[];
  arreglo: string;
  /** Norma y cláusula. */
  referencia?: string;
  lugares: LugarRevision[];
}

/** Resultado de revisar la escena contra las reglas del módulo. */
export interface InformeRevision {
  hallazgos: Hallazgo[];
  /** Lo que se controló y está bien. */
  correctos: string[];
  sinRevisar: { que: string; motivo: string }[];
  /** Por qué no se pudo revisar nada. */
  impedimento?: string;
  /** Alcance y límites del informe. */
  aclaracion: string;
}

export interface Revision {
  revisar(escena: Escena): InformeRevision;
  /** Cambia cuando cambia algo que puede alterar el informe (no al accionar una llave). */
  firma(escena: Escena): string;
}

export interface Modulo<EstadoSim, RC> {
  id: string;
  componentes: DefinicionComponente<RC>[];
  /** Si el módulo tiene pinza pelacable: qué pone sobre el cable pelado. */
  puntoEnCable?: PuntoEnCable;
  /** Si los cables pueden ir por conductos (caños) que unen componentes. */
  conducto?: DefinicionConducto;
  /** Instrumentos de medición, para la tira de herramientas. */
  instrumentos?: Instrumento[];
  medir?(escena: Escena, estado: EstadoSim, instrumento: string, modo: string | undefined, puntas: PuntaMedicion[]): Lectura;
  revision?: Revision;
  estadoInicial(escena: Escena): EstadoSim;
  paso(escena: Escena, estado: EstadoSim, dt: number): { estado: EstadoSim; resultado: ResultadoBase<RC> };
  accion(estado: EstadoSim, componenteId: string, accion: string): EstadoSim;
}
