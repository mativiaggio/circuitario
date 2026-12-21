import { COLORES_CABLE, SECCIONES_CABLE, type ColorCable, type SeccionCable } from "../escena/tipos";
import { T } from "../textos";
import { COLOR_CABLE_HEX } from "./contexto";

/** Muestras de color como botones de radio: se ve el color y se lee el nombre. */
export function SelectorColor({ valor, alCambiar, nombre }: { valor: ColorCable; alCambiar(c: ColorCable): void; nombre: string }) {
  return (
    <fieldset className="selector-color">
      <legend>{T.panel.color}</legend>
      <div className="muestras">
        {COLORES_CABLE.map((c) => (
          <label key={c} className={`muestra${c === valor ? " elegida" : ""}`} title={T.colores[c]}>
            <input type="radio" name={nombre} value={c} checked={c === valor} onChange={() => alCambiar(c)} />
            <span className={`muestra-color color-${c}`} style={{ background: COLOR_CABLE_HEX[c] }} aria-hidden />
            <span className="muestra-nombre">{T.colores[c]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SelectorSeccion({ valor, alCambiar }: { valor: SeccionCable; alCambiar(s: SeccionCable): void }) {
  return (
    <label className="campo">
      <span>{T.panel.seccion}</span>
      <select value={String(valor)} onChange={(e) => alCambiar(Number(e.target.value) as SeccionCable)}>
        {SECCIONES_CABLE.map((s) => (
          <option key={s} value={String(s)}>
            {String(s).replace(".", ",")} mm²
          </option>
        ))}
      </select>
    </label>
  );
}
