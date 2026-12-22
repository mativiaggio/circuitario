// Módulo de electricidad: une catálogo, vistas y motor bajo el contrato de módulo.
import type { DefinicionComponente, Modulo } from "../tipos";
import { catalogoOrdenado } from "./catalogo";
import { ICONOS, ICONOS_INSTRUMENTO } from "./componentes/iconos";
import { INTERIORES } from "./componentes/InteriorToma";
import { VISTAS } from "./componentes/vistas";
import { CAMPOS_CANO, DIAMETRO_POR_DEFECTO, INTERIOR_CANO } from "./motor/canalizacion";
import { INSTRUMENTOS, medir } from "./motor/medicion";
import { T } from "../../textos";
import { accion, estadoInicial, paso } from "./motor/paso";
import { firma, revisar } from "./motor/revision";
import type { EstadoElectrico, ResultadoComponente } from "./motor/tipos";

const componentes: DefinicionComponente<ResultadoComponente>[] = catalogoOrdenado().map((d) => ({
  ...d,
  Vista: VISTAS[d.tipo],
  Interior: INTERIORES[d.tipo],
  Icono: ICONOS[d.tipo],
}));

export const moduloElectricidad: Modulo<EstadoElectrico, ResultadoComponente> = {
  id: "electricidad",
  componentes,
  estadoInicial,
  paso,
  accion,
  instrumentos: INSTRUMENTOS.map((i) => ({ ...i, Icono: ICONOS_INSTRUMENTO[i.id] })),
  medir,
  revision: { revisar, firma },
  conducto: {
    nombre: T.electricidad.cano.nombre,
    descripcion: T.electricidad.cano.descripcion,
    campos: CAMPOS_CANO,
    parametrosPorDefecto: { diametro: DIAMETRO_POR_DEFECTO, largo: 0 },
    // Un caño llega a cajas y aparatos; un empalme suelto o un cable pelado no son lugares.
    admite: (tipo) => tipo !== "empalme" && tipo !== "puntoPelado",
    ancho: (p) => INTERIOR_CANO[String(p.diametro)] ?? INTERIOR_CANO[DIAMETRO_POR_DEFECTO],
  },
  puntoEnCable: { tipo: "puntoPelado", borne: "1", ancho: 24, alto: 24 },
};
