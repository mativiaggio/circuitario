import { useEffect, useMemo, useState } from "react";
import { alternativas, paradas, rutasDeCables } from "../escena/rutas";
import { type Cable, type Componente, type Conducto, type Escena, type ValorParametro } from "../escena/tipos";
import { camposDe, type CampoParametro, type DefinicionComponente, type DefinicionConducto, type DescripcionComponente, type Medida, type ResultadoBase } from "../modulos/tipos";
import { T } from "../textos";
import { SelectorColor, SelectorSeccion } from "./SelectorCable";

interface Props {
  escena: Escena;
  definiciones: Record<string, DefinicionComponente>;
  resultado: ResultadoBase;
  componente: Componente | null;
  cable: Cable | null;
  conducto: Conducto | null;
  defConducto: DefinicionConducto | undefined;
  cambiarConducto(id: string, cambios: Record<string, ValorParametro>, campo: string): void;
  cambiarParametros(id: string, cambios: Record<string, ValorParametro>, campo: string): void;
  cambiarCable(id: string, cambios: Partial<Pick<Cable, "color" | "seccionMm2" | "ruta">>): void;
  cambiarEscala(valor: number): void;
  borrar(): void;
}

function Avisos({ avisos }: { avisos: string[] | undefined }) {
  if (!avisos || avisos.length === 0) return null;
  return (
    <section>
      <h3>{T.panel.avisos}</h3>
      <ul className="avisos-panel" role="status">
        {avisos.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
    </section>
  );
}

function Medidas({ medidas }: { medidas: Medida[] | undefined }) {
  if (!medidas || medidas.length === 0) return <p className="suave">{T.panel.sinMediciones}</p>;
  return (
    <dl className="medidas">
      {medidas.map((m) => (
        <div key={m.etiqueta}>
          <dt>{m.etiqueta}</dt>
          <dd>{m.valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function Descripcion({ descripcion }: { descripcion: DescripcionComponente }) {
  return (
    <details className="descripcion" open>
      <summary>{T.panel.acerca}</summary>
      <dl>
        <dt>{T.panel.queEs}</dt>
        <dd>{descripcion.queEs}</dd>
        <dt>{T.panel.queHace}</dt>
        <dd>{descripcion.queHace}</dd>
        <dt>{T.panel.comoSeUsa}</dt>
        <dd>{descripcion.comoSeUsa}</dd>
      </dl>
    </details>
  );
}

/** Campo numérico que deja tipear libremente y aplica valores válidos. */
function CampoNumero({ campo, valor, alCambiar }: { campo: Extract<CampoParametro, { tipo: "numero" }>; valor: number; alCambiar(v: number): void }) {
  const [texto, setTexto] = useState(String(valor));
  useEffect(() => setTexto(String(valor)), [valor]);
  const aplicar = (t: string) => {
    const n = Number(t.replace(",", "."));
    if (Number.isFinite(n) && t.trim() !== "") alCambiar(Math.min(campo.max, Math.max(campo.min, n)));
  };
  return (
    <div className="campo-numero">
      <input
        type="range"
        min={campo.min}
        max={campo.max}
        step={campo.paso}
        value={valor}
        onChange={(e) => alCambiar(Number(e.target.value))}
        aria-label={campo.etiqueta}
      />
      <input
        type="number"
        min={campo.min}
        max={campo.max}
        step={campo.paso}
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          aplicar(e.target.value);
        }}
        onBlur={() => setTexto(String(valor))}
        aria-label={campo.etiqueta}
      />
    </div>
  );
}

function EditorParametros({ campos, parametros, porDefecto, cambiar }: {
  campos: CampoParametro[];
  parametros: Record<string, ValorParametro>;
  porDefecto: Record<string, ValorParametro>;
  cambiar(cambios: Record<string, ValorParametro>, campo: string): void;
}) {
  if (campos.length === 0) return null;
  return (
    <section>
      <h3>{T.panel.parametros}</h3>
      {campos.map((campo) => {
        const propio = parametros[campo.id];
        // "" es un ajuste borrado: se muestra el de fábrica.
        const valor = (propio === "" ? undefined : propio) ?? porDefecto[campo.id] ?? campo.porDefecto;
        const cambio = (v: ValorParametro) => cambiar({ [campo.id]: v }, campo.id);
        return (
          <label key={campo.id} className="campo">
            <span>{campo.etiqueta}</span>
            {campo.tipo === "numero" && <CampoNumero campo={campo} valor={Number(valor)} alCambiar={cambio} />}
            {campo.tipo === "opciones" && (
              <select
                value={String(valor)}
                onChange={(e) => {
                  const op = campo.opciones.find((o) => String(o.valor) === e.target.value);
                  if (op) cambio(op.valor);
                }}
              >
                {campo.opciones.map((o) => (
                  <option key={String(o.valor)} value={String(o.valor)}>
                    {o.etiqueta}
                  </option>
                ))}
              </select>
            )}
            {campo.tipo === "booleano" && <input type="checkbox" checked={valor === true} onChange={(e) => cambio(e.target.checked)} />}
          </label>
        );
      })}
    </section>
  );
}

/** Por dónde va el cable: el camino más corto, otro a elección o por fuera de los conductos. */
function Recorrido({ p, cable }: { p: Props; cable: Cable }) {
  const R = T.panel.recorrido;
  const opciones = useMemo(() => alternativas(p.escena, cable), [p.escena, cable]);
  if (opciones.length === 0) return null;
  const nombre = (id: string) => {
    const c = p.escena.componentes.find((x) => x.id === id);
    return c ? (p.definiciones[c.tipo]?.nombre ?? c.tipo) : id;
  };
  const metros = (x: number) => `${x.toFixed(1).replace(".", ",")} m`;
  const texto = (ruta: string[]) => (paradas(p.escena, ruta, cable.desde.componenteId) ?? []).map(nombre).join(" → ");
  // Un recorrido elegido que perdió un caño ya no vale: el cable volvió al automático.
  const actual = rutasDeCables(p.escena).get(cable.id);
  const elegido = !cable.ruta ? "auto" : cable.ruta.length === 0 ? "fuera" : actual?.join() === cable.ruta.join() ? cable.ruta.join() : "auto";
  const listado = opciones.some((o) => o.ruta.join() === elegido) || elegido === "auto" || elegido === "fuera";
  return (
    <label className="campo">
      <span>{R.titulo}</span>
      <select
        value={elegido}
        onChange={(e) => {
          const v = e.target.value;
          p.cambiarCable(cable.id, { ruta: v === "auto" ? undefined : v === "fuera" ? [] : v.split(",") });
        }}
      >
        <option value="auto">{R.automatico(metros(opciones[0].largo))}</option>
        {!listado && <option value={elegido}>{texto(cable.ruta!)}</option>}
        {opciones.map((o) => (
          <option key={o.ruta.join()} value={o.ruta.join()}>
            {texto(o.ruta)} · {metros(o.largo)}
          </option>
        ))}
        <option value="fuera">{R.porFuera}</option>
      </select>
    </label>
  );
}

export function Panel(p: Props) {
  if (p.conducto && p.defConducto) {
    const { conducto, defConducto: def } = p;
    return (
      <aside className="panel" aria-label={T.panel.titulo}>
        <h2>{def.nombre}</h2>
        <section>
          <h3>{T.panel.mediciones}</h3>
          <Medidas medidas={p.resultado.conductos?.[conducto.id]?.medidas} />
        </section>
        <Avisos avisos={p.resultado.conductos?.[conducto.id]?.avisos} />
        <EditorParametros
          campos={def.campos}
          parametros={conducto.parametros}
          porDefecto={def.parametrosPorDefecto}
          cambiar={(c, campo) => p.cambiarConducto(conducto.id, c, campo)}
        />
        <Descripcion descripcion={def.descripcion} />
        <button type="button" className="boton peligro" onClick={p.borrar}>
          {T.panel.borrar}
        </button>
      </aside>
    );
  }

  if (p.componente) {
    const def = p.definiciones[p.componente.tipo];
    return (
      <aside className="panel" aria-label={T.panel.titulo}>
        <h2>{def?.nombre ?? p.componente.tipo}</h2>
        <section>
          <h3>{T.panel.mediciones}</h3>
          <Medidas medidas={p.resultado.componentes[p.componente.id]?.medidas} />
        </section>
        <Avisos avisos={p.resultado.componentes[p.componente.id]?.avisos} />
        {def && (
          <EditorParametros
            campos={camposDe(def, p.componente)}
            parametros={p.componente.parametros}
            porDefecto={def.parametrosPorDefecto}
            cambiar={(c, campo) => p.cambiarParametros(p.componente!.id, c, campo)}
          />
        )}
        {def && <Descripcion descripcion={def.descripcion} />}
        <button type="button" className="boton peligro" onClick={p.borrar}>
          {T.panel.borrar}
        </button>
      </aside>
    );
  }

  if (p.cable) {
    const cable = p.cable;
    return (
      <aside className="panel" aria-label={T.panel.titulo}>
        <h2>{T.panel.cable}</h2>
        <section>
          <h3>{T.panel.mediciones}</h3>
          <Medidas medidas={p.resultado.cables[cable.id]?.medidas} />
        </section>
        <Avisos avisos={p.resultado.cables[cable.id]?.avisos} />
        <section>
          <h3>{T.panel.parametros}</h3>
          <SelectorColor nombre="color-cable-seleccionado" valor={cable.color} alCambiar={(color) => p.cambiarCable(cable.id, { color })} />
          <SelectorSeccion valor={cable.seccionMm2} alCambiar={(seccionMm2) => p.cambiarCable(cable.id, { seccionMm2 })} />
          <Recorrido p={p} cable={cable} />
        </section>
        <button type="button" className="boton peligro" onClick={p.borrar}>
          {T.panel.borrar}
        </button>
      </aside>
    );
  }

  return (
    <aside className="panel" aria-label={T.panel.titulo}>
      <h2>{T.panel.escena}</h2>
      <p className="suave">{T.panel.nada}</p>
      <dl className="medidas">
        <div>
          <dt>{T.panel.componentes}</dt>
          <dd>{p.escena.componentes.length}</dd>
        </div>
        <div>
          <dt>{T.panel.cables}</dt>
          <dd>{p.escena.cables.length}</dd>
        </div>
      </dl>
      <label className="campo">
        <span>{T.panel.escala}</span>
        <input
          type="number"
          min={0.001}
          max={1}
          step={0.005}
          value={p.escena.config.escalaMetrosPorPx}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (Number.isFinite(v) && v > 0) p.cambiarEscala(v);
          }}
        />
      </label>
      <p className="ayuda">{T.panel.atajos}</p>
    </aside>
  );
}
