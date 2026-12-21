// Módulo de electricidad: une catálogo, vistas y motor bajo el contrato de módulo.
import type { DefinicionComponente, Modulo } from "../tipos";
import { CATALOGO } from "./catalogo";
import { VISTAS } from "./componentes/vistas";
import { accion, estadoInicial, paso } from "./motor/paso";
import type { EstadoElectrico, ResultadoComponente } from "./motor/tipos";

const componentes: DefinicionComponente<ResultadoComponente>[] = CATALOGO.map((d) => ({
  ...d,
  Vista: VISTAS[d.tipo],
}));

export const moduloElectricidad: Modulo<EstadoElectrico, ResultadoComponente> = {
  id: "electricidad",
  componentes,
  estadoInicial,
  paso,
  accion,
};
