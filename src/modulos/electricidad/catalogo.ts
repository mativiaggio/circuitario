// Definición de los componentes de electricidad sin React: bornes, parámetros y editores.
// Lo usan el motor (para conocer los bornes) y la interfaz (junto con las vistas).
import type { CampoParametro, DefinicionBorne, DescripcionComponente } from "../tipos";
import { T } from "../../textos";
import type { Componente, ValorParametro } from "../../escena/tipos";
import { bornesCaja, cambiosCaja, lugaresDe, moduloEn, MODULOS_CAJA, parametrosModulo, TOMAS_CAJA } from "./motor/cajas";
import { bornesContenedor, modulosTablero } from "./motor/contenedores";

export type TipoElectrico =
  | "red"
  | "termomagnetico"
  | "diferencial"
  | "lampara"
  | "llave1"
  | "llaveCombinacion"
  | "toma"
  | "bornera"
  | "empalme"
  | "caja"
  | "protectorTension"
  | "tablero"
  | "puntoPelado"
  | "timbre"
  | "pulsador"
  | "dimmer"
  | "llaveDoble"
  | "llaveCruce"
  | "tomaUsb";

export interface DefinicionCatalogo {
  tipo: TipoElectrico;
  nombre: string;
  descripcion: DescripcionComponente;
  bornes: DefinicionBorne[];
  parametrosPorDefecto: Record<string, ValorParametro>;
  editorParametros: CampoParametro[];
  /** Bornes que dependen de los parámetros (caja con módulos). */
  bornesDe?(c: Componente): DefinicionBorne[];
  /** Campos del panel que dependen de los parámetros. */
  camposDe?(c: Componente): CampoParametro[];
  /** Completa un cambio de parámetros (borrar los ajustes de un módulo que se saca). */
  ajustarCambios?(c: Componente, cambios: Record<string, ValorParametro>): Record<string, ValorParametro>;
  /** Variantes listas para agregar desde la paleta. */
  presets?: { nombre: string; parametros: Record<string, ValorParametro> }[];
  /** No se ofrece en la paleta (queda para escenas viejas). */
  oculto?: boolean;
}

export const CATALOGO: DefinicionCatalogo[] = [
  {
    tipo: "red",
    nombre: "Red monofásica 220 V",
    descripcion: T.electricidad.descripciones.red,
    bornes: [
      { id: "L", etiqueta: "L", lado: "abajo" },
      { id: "N", etiqueta: "N", lado: "abajo" },
      { id: "PE", etiqueta: "PE", lado: "abajo" },
    ],
    parametrosPorDefecto: { tension: 220 },
    editorParametros: [
      { id: "tension", etiqueta: T.electricidad.red.tension, tipo: "numero", min: 150, max: 260, paso: 1 },
    ],
  },
  {
    tipo: "termomagnetico",
    nombre: "Termomagnético bipolar",
    descripcion: T.electricidad.descripciones.termomagnetico,
    bornes: [
      { id: "L_in", etiqueta: "L", lado: "arriba" },
      { id: "N_in", etiqueta: "N", lado: "arriba" },
      { id: "L_out", etiqueta: "L", lado: "abajo" },
      { id: "N_out", etiqueta: "N", lado: "abajo" },
    ],
    parametrosPorDefecto: { in: 16, curva: "C", cerrado: true },
    editorParametros: [
      { id: "in", etiqueta: "Corriente nominal (In)", tipo: "opciones", opciones: [
        { valor: 10, etiqueta: "10 A" }, { valor: 16, etiqueta: "16 A" },
        { valor: 20, etiqueta: "20 A" }, { valor: 25, etiqueta: "25 A" },
      ] },
      { id: "curva", etiqueta: "Curva", tipo: "opciones", opciones: [
        { valor: "B", etiqueta: "B" }, { valor: "C", etiqueta: "C" },
      ] },
    ],
  },
  {
    tipo: "diferencial",
    nombre: "Diferencial bipolar 30 mA",
    descripcion: T.electricidad.descripciones.diferencial,
    bornes: [
      { id: "L_in", etiqueta: "L", lado: "arriba" },
      { id: "N_in", etiqueta: "N", lado: "arriba" },
      { id: "L_out", etiqueta: "L", lado: "abajo" },
      { id: "N_out", etiqueta: "N", lado: "abajo" },
    ],
    parametrosPorDefecto: { cerrado: true },
    editorParametros: [],
  },
  {
    tipo: "lampara",
    nombre: "Lámpara",
    descripcion: T.electricidad.descripciones.lampara,
    bornes: [
      { id: "A", etiqueta: "A", lado: "izquierda" },
      { id: "B", etiqueta: "B", lado: "derecha" },
    ],
    parametrosPorDefecto: { potencia: 60 },
    editorParametros: [
      { id: "potencia", etiqueta: "Potencia (W)", tipo: "numero", min: 10, max: 200, paso: 5 },
    ],
  },
  {
    tipo: "llave1",
    nombre: "Llave de un punto",
    descripcion: T.electricidad.descripciones.llave1,
    bornes: [
      { id: "A", etiqueta: "A", lado: "izquierda" },
      { id: "B", etiqueta: "B", lado: "derecha" },
    ],
    parametrosPorDefecto: { cerrada: false },
    editorParametros: [],
  },
  {
    tipo: "llaveCombinacion",
    nombre: "Llave combinación",
    descripcion: T.electricidad.descripciones.llaveCombinacion,
    bornes: [
      { id: "C", etiqueta: "C", lado: "izquierda" },
      { id: "1", etiqueta: "1", lado: "derecha" },
      { id: "2", etiqueta: "2", lado: "derecha" },
    ],
    parametrosPorDefecto: { posicion: 1 },
    editorParametros: [],
  },
  {
    tipo: "toma",
    nombre: "Toma con artefacto",
    descripcion: T.electricidad.descripciones.toma,
    bornes: [
      { id: "L", etiqueta: "L", lado: "arriba" },
      { id: "N", etiqueta: "N", lado: "arriba" },
      { id: "PE", etiqueta: "PE", lado: "arriba" },
    ],
    parametrosPorDefecto: { enchufado: true, potencia: 1000, fugaMa: 0 },
    editorParametros: [
      { id: "potencia", etiqueta: "Potencia del artefacto (W)", tipo: "numero", min: 0, max: 5000, paso: 100 },
      { id: "fugaMa", etiqueta: "Fuga a tierra (mA)", tipo: "numero", min: 0, max: 100, paso: 1 },
    ],
  },
  {
    tipo: "bornera",
    nombre: "Bornera",
    descripcion: T.electricidad.descripciones.bornera,
    bornes: [
      { id: "1", etiqueta: "1", lado: "arriba" },
      { id: "2", etiqueta: "2", lado: "arriba" },
      { id: "3", etiqueta: "3", lado: "abajo" },
      { id: "4", etiqueta: "4", lado: "abajo" },
    ],
    parametrosPorDefecto: {},
    editorParametros: [],
  },
];

CATALOGO.push({
  tipo: "empalme",
  nombre: "Empalme",
  descripcion: T.electricidad.descripciones.empalme,
  // Un solo borne: todos los cables que llegan quedan unidos.
  bornes: [{ id: "1", etiqueta: "", lado: "arriba" }],
  parametrosPorDefecto: {},
  editorParametros: [],
});

CATALOGO.push({
  tipo: "protectorTension",
  nombre: T.electricidad.protector.nombre,
  descripcion: T.electricidad.descripciones.protectorTension,
  bornes: [
    { id: "N_in", etiqueta: "N", lado: "arriba" },
    { id: "L_in", etiqueta: "L", lado: "arriba" },
    { id: "N_out", etiqueta: "N", lado: "abajo" },
    { id: "L_out", etiqueta: "L", lado: "abajo" },
  ],
  // Valores típicos de un protector comercial; se pueden cambiar.
  parametrosPorDefecto: { alta: 245, baja: 180, espera: 10 },
  editorParametros: [
    { id: "alta", etiqueta: T.electricidad.protector.alta, tipo: "numero", min: 225, max: 270, paso: 1 },
    { id: "baja", etiqueta: T.electricidad.protector.baja, tipo: "numero", min: 150, max: 210, paso: 1 },
    { id: "espera", etiqueta: T.electricidad.protector.espera, tipo: "numero", min: 0, max: 300, paso: 1 },
  ],
});

const OPCIONES_MODULO = MODULOS_CAJA.map((m) => ({ valor: m, etiqueta: T.electricidad.modulosCaja[m] }));

CATALOGO.push({
  tipo: "caja",
  ajustarCambios: cambiosCaja,
  nombre: T.electricidad.caja.nombre,
  descripcion: T.electricidad.descripciones.caja,
  bornes: [],
  bornesDe: bornesCaja,
  parametrosPorDefecto: { tamano: "5x10", m1: "vacio", m2: "vacio", m3: "vacio", m4: "vacio", m5: "vacio", m6: "vacio" },
  editorParametros: [],
  camposDe(c) {
    const campos: CampoParametro[] = [
      { id: "tamano", etiqueta: T.electricidad.caja.tamano, tipo: "opciones", porDefecto: "5x10", opciones: [
        { valor: "5x10", etiqueta: T.electricidad.caja.rectangular },
        { valor: "10x10", etiqueta: T.electricidad.caja.cuadrada },
      ] },
    ];
    for (let n = 1; n <= lugaresDe(c); n++) {
      const lugar = `${T.electricidad.lugar} ${n}`;
      campos.push({ id: `m${n}`, etiqueta: lugar, tipo: "opciones", porDefecto: "vacio", opciones: OPCIONES_MODULO });
      const m = moduloEn(c, n);
      if (m === "usb") {
        campos.push({ id: `m${n}_celular`, etiqueta: `${lugar}: ${T.electricidad.modulos.celular}`, tipo: "booleano", porDefecto: false });
      }
      if (m === "dimmer") {
        campos.push({ id: `m${n}_nivel`, etiqueta: `${lugar}: ${T.electricidad.modulos.nivel}`, tipo: "numero", min: 0, max: 100, paso: 5, porDefecto: 100 });
      }
      if (TOMAS_CAJA.includes(m)) {
        const p = parametrosModulo(c, n);
        campos.push(
          { id: `m${n}_potencia`, etiqueta: `${lugar}: ${T.electricidad.caja.potencia}`, tipo: "numero", min: 0, max: 5000, paso: 100, porDefecto: p.potencia },
          { id: `m${n}_fugaMa`, etiqueta: `${lugar}: ${T.electricidad.caja.fuga}`, tipo: "numero", min: 0, max: 100, paso: 1, porDefecto: p.fugaMa },
        );
      }
    }
    return campos;
  },
  // La caja se coloca vacía (tapas ciegas) y en cada lugar se elige qué módulo va.
  presets: [
    { nombre: T.electricidad.caja.presets.rectangular, parametros: {} },
    { nombre: T.electricidad.caja.presets.cuadrada, parametros: { tamano: "10x10" } },
  ],
});

CATALOGO.push({
  tipo: "tablero",
  nombre: T.electricidad.tablero.nombre,
  descripcion: T.electricidad.descripciones.tablero,
  bornes: [],
  bornesDe: bornesContenedor,
  parametrosPorDefecto: { filas: 1 },
  editorParametros: [],
  camposDe(c) {
    const campos: CampoParametro[] = [
      { id: "filas", etiqueta: T.electricidad.tablero.filas, tipo: "opciones", porDefecto: 1, opciones: [1, 2, 3].map((n) => ({
        valor: n, etiqueta: T.electricidad.tablero.tamanoFilas(n),
      })) },
    ];
    // Los ajustes de cada aparato (calibre, curva, umbrales), con el prefijo de su lugar.
    for (const m of modulosTablero(c)) {
      for (const campo of definicion(m.tipo)?.editorParametros ?? []) {
        campos.push({ ...campo, id: `${m.lugar}_${campo.id}`, etiqueta: `${m.prefijo}: ${campo.etiqueta}`, porDefecto: m.parametros[campo.id] });
      }
    }
    return campos;
  },
  // El tablero se coloca vacío y en cada lugar libre del riel se elige qué aparato va.
  presets: [1, 2, 3].map((filas) => ({ nombre: T.electricidad.tablero.presets(filas), parametros: { filas } })),
});

const E = T.electricidad;
CATALOGO.push({
  tipo: "timbre",
  nombre: E.timbre.nombre,
  descripcion: E.descripciones.timbre,
  bornes: [
    { id: "A", etiqueta: "A", lado: "izquierda" },
    { id: "B", etiqueta: "B", lado: "derecha" },
  ],
  parametrosPorDefecto: { sonido: false },
  editorParametros: [{ id: "sonido", etiqueta: E.timbre.sonido, tipo: "booleano" }],
});

// Módulos que solo existen dentro de una caja (la caja los expande en estos componentes).
const descripcionModulo = (m: string) => ({ queEs: E.modulosCaja[m], queHace: E.detallesCaja[m], comoSeUsa: "" });
CATALOGO.push(
  {
    tipo: "pulsador",
    nombre: E.modulosCaja.pulsador,
    descripcion: descripcionModulo("pulsador"),
    bornes: [{ id: "A", etiqueta: "A", lado: "izquierda" }, { id: "B", etiqueta: "B", lado: "derecha" }],
    parametrosPorDefecto: {},
    editorParametros: [],
    oculto: true,
  },
  {
    tipo: "dimmer",
    nombre: E.modulosCaja.dimmer,
    descripcion: descripcionModulo("dimmer"),
    bornes: [{ id: "L", etiqueta: "L", lado: "izquierda" }, { id: "S", etiqueta: "S", lado: "derecha" }],
    parametrosPorDefecto: { nivel: 100 },
    editorParametros: [{ id: "nivel", etiqueta: E.modulos.nivel, tipo: "numero", min: 0, max: 100, paso: 5 }],
    oculto: true,
  },
  {
    tipo: "llaveDoble",
    nombre: E.modulosCaja.doble,
    descripcion: descripcionModulo("doble"),
    bornes: [
      { id: "L", etiqueta: "L", lado: "izquierda" },
      { id: "1", etiqueta: "1", lado: "derecha" },
      { id: "2", etiqueta: "2", lado: "derecha" },
    ],
    parametrosPorDefecto: { cerrada1: false, cerrada2: false },
    editorParametros: [],
    oculto: true,
  },
  {
    tipo: "llaveCruce",
    nombre: E.modulosCaja.cruce,
    descripcion: descripcionModulo("cruce"),
    bornes: [
      { id: "A1", etiqueta: "A1", lado: "izquierda" },
      { id: "A2", etiqueta: "A2", lado: "izquierda" },
      { id: "B1", etiqueta: "B1", lado: "derecha" },
      { id: "B2", etiqueta: "B2", lado: "derecha" },
    ],
    parametrosPorDefecto: { posicion: 1 },
    editorParametros: [],
    oculto: true,
  },
  {
    tipo: "tomaUsb",
    nombre: E.modulosCaja.usb,
    descripcion: descripcionModulo("usb"),
    bornes: [{ id: "L", etiqueta: "L", lado: "arriba" }, { id: "N", etiqueta: "N", lado: "arriba" }],
    parametrosPorDefecto: { celular: false },
    editorParametros: [{ id: "celular", etiqueta: E.modulos.celular, tipo: "booleano" }],
    oculto: true,
  },
);

// Lo crea la pinza pelacable sobre un cable: no está en la paleta.
CATALOGO.push({
  tipo: "puntoPelado",
  nombre: T.electricidad.pelado.nombre,
  descripcion: T.electricidad.descripciones.puntoPelado,
  bornes: [{ id: "1", etiqueta: "", lado: "arriba" }],
  parametrosPorDefecto: { aislado: false },
  editorParametros: [{ id: "aislado", etiqueta: T.electricidad.pelado.aislado, tipo: "booleano" }],
  oculto: true,
});

// Lo que ahora va dentro de una caja o de un tablero: sigue andando en escenas viejas.
for (const viejo of ["llave1", "llaveCombinacion", "toma", "termomagnetico", "diferencial", "protectorTension"]) {
  CATALOGO.find((d) => d.tipo === viejo)!.oculto = true;
}

export function definicion(tipo: string): DefinicionCatalogo | undefined {
  return CATALOGO.find((d) => d.tipo === tipo);
}
