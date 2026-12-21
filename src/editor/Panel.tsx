import { useEffect, useState } from "react";
import { COLORES_CABLE, SECCIONES_CABLE, type Cable, type Componente, type Escena, type ValorParametro } from "../escena/tipos";
import type { CampoParametro, DefinicionComponente, Medida, ResultadoBase } from "../modulos/tipos";
import { T } from "../textos";

interface Props {
  escena: Escena;
  definiciones: Record<string, DefinicionComponente>;
  resultado: ResultadoBase;
  componente: Componente | null;
  cable: Cable | null;
  cambiarParametros(id: string, cambios: Record<string, ValorParametro>, campo: string): void;
  cambiarCable(id: string, cambios: Partial<Pick<Cable, "color" | "seccionMm2">>): void;
  cambiarEscala(valor: number): void;
  borrar(): void;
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

function EditorParametros({ componente, def, cambiar }: { componente: Componente; def: DefinicionComponente; cambiar: Props["cambiarParametros"] }) {
  if (def.editorParametros.length === 0) return null;
  return (
    <section>
      <h3>{T.panel.parametros}</h3>
      {def.editorParametros.map((campo) => {
        const valor = componente.parametros[campo.id] ?? def.parametrosPorDefecto[campo.id];
        const cambio = (v: ValorParametro) => cambiar(componente.id, { [campo.id]: v }, campo.id);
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

export function Panel(p: Props) {
  if (p.componente) {
    const def = p.definiciones[p.componente.tipo];
    return (
      <aside className="panel" aria-label={T.panel.titulo}>
        <h2>{def?.nombre ?? p.componente.tipo}</h2>
        <section>
          <h3>{T.panel.mediciones}</h3>
          <Medidas medidas={p.resultado.componentes[p.componente.id]?.medidas} />
        </section>
        {def && <EditorParametros componente={p.componente} def={def} cambiar={p.cambiarParametros} />}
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
        <section>
          <h3>{T.panel.parametros}</h3>
          <label className="campo">
            <span>{T.panel.color}</span>
            <select value={cable.color} onChange={(e) => p.cambiarCable(cable.id, { color: e.target.value as Cable["color"] })}>
              {COLORES_CABLE.map((c) => (
                <option key={c} value={c}>
                  {T.colores[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>{T.panel.seccion}</span>
            <select
              value={String(cable.seccionMm2)}
              onChange={(e) => p.cambiarCable(cable.id, { seccionMm2: Number(e.target.value) as Cable["seccionMm2"] })}
            >
              {SECCIONES_CABLE.map((s) => (
                <option key={s} value={String(s)}>
                  {String(s).replace(".", ",")} mm²
                </option>
              ))}
            </select>
          </label>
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
