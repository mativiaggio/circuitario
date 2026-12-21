// Definición de los componentes de electricidad sin React: bornes, parámetros y editores.
// Lo usan el motor (para conocer los bornes) y la interfaz (junto con las vistas).
import type { CampoParametro, DefinicionBorne, DescripcionComponente } from "../tipos";
import { T } from "../../textos";
import type { ValorParametro } from "../../escena/tipos";

export type TipoElectrico =
  | "red"
  | "termomagnetico"
  | "diferencial"
  | "lampara"
  | "llave1"
  | "llaveCombinacion"
  | "toma"
  | "bornera"
  | "empalme";

export interface DefinicionCatalogo {
  tipo: TipoElectrico;
  nombre: string;
  descripcion: DescripcionComponente;
  bornes: DefinicionBorne[];
  parametrosPorDefecto: Record<string, ValorParametro>;
  editorParametros: CampoParametro[];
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
    parametrosPorDefecto: {},
    editorParametros: [],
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

export function definicion(tipo: string): DefinicionCatalogo | undefined {
  return CATALOGO.find((d) => d.tipo === tipo);
}
