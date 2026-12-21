// Ayudas para armar escenas en código dentro de las pruebas.
import { crearEscenaVacia, type Escena, type ValorParametro } from "../../../escena/tipos";
import { definicion } from "../catalogo";
import { accion, paso, estadoInicial } from "./paso";
import type { EstadoElectrico, ResultadoElectrico } from "./tipos";

export class Armador {
  escena: Escena = crearEscenaVacia();
  private n = 0;

  agregar(tipo: string, parametros: Record<string, ValorParametro> = {}, id?: string): string {
    const def = definicion(tipo);
    if (!def) throw new Error(`Tipo desconocido ${tipo}`);
    const nuevoId = id ?? `${tipo}${++this.n}`;
    this.escena.componentes.push({
      id: nuevoId,
      tipo,
      x: this.n * 50,
      y: 0,
      parametros: { ...def.parametrosPorDefecto, ...parametros },
    });
    return nuevoId;
  }

  /** Conecta "comp.borne" con "comp.borne". */
  cable(desde: string, hasta: string): this {
    const [dc, db] = desde.split(".");
    const [hc, hb] = hasta.split(".");
    this.escena.cables.push({
      id: `cable${this.escena.cables.length + 1}`,
      desde: { componenteId: dc, borne: db },
      hasta: { componenteId: hc, borne: hb },
      color: "marron",
      seccionMm2: 2.5,
    });
    return this;
  }

  parametro(id: string, nombre: string, valor: ValorParametro): this {
    const c = this.escena.componentes.find((x) => x.id === id)!;
    c.parametros = { ...c.parametros, [nombre]: valor };
    return this;
  }
}

export class Simulacion {
  estado: EstadoElectrico;
  resultado!: ResultadoElectrico;
  constructor(public escena: Escena) {
    this.estado = estadoInicial(escena);
  }
  correr(segundos: number, dt = 0.1): ResultadoElectrico {
    const pasos = Math.max(1, Math.round(segundos / dt));
    for (let i = 0; i < pasos; i++) {
      const r = paso(this.escena, this.estado, dt);
      this.estado = r.estado;
      this.resultado = r.resultado;
    }
    return this.resultado;
  }
  accion(id: string, nombre: string): void {
    this.estado = accion(this.estado, id, nombre);
  }
  /** Corre hasta que el componente dispare o se cumpla el tiempo; devuelve el tiempo del disparo. */
  tiempoHastaDisparo(id: string, maximo: number, dt = 0.1): number | null {
    const pasos = Math.round(maximo / dt);
    for (let i = 0; i < pasos; i++) {
      const r = paso(this.escena, this.estado, dt);
      this.estado = r.estado;
      this.resultado = r.resultado;
      if (this.estado.protecciones[id]?.disparado) return this.estado.tiempo;
    }
    return null;
  }
}
