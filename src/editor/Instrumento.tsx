// Instrumentos de medición: botones para tomarlos y el visor flotante con la lectura.
// Qué mide cada uno lo define el módulo; acá solo se apoyan las puntas y se muestra el resultado.
import { bornesDe, type Lectura, type PuntaMedicion } from "../modulos/tipos";
import { T } from "../textos";
import { useEditor } from "./contexto";

const H = T.herramientas;

export function BotonesInstrumento() {
  const ctx = useEditor();
  const enMano = ctx.herramienta?.tipo === "instrumento" ? ctx.herramienta.instrumento.id : null;
  return (
    <>
      {ctx.instrumentos.map((i) => (
        <button
          key={i.id}
          type="button"
          className={`boton boton-herramienta ${enMano === i.id ? "activo" : ""}`}
          aria-pressed={enMano === i.id}
          title={i.ayuda}
          onClick={() =>
            ctx.tomar(enMano === i.id ? null : { tipo: "instrumento", instrumento: i, modo: i.modos?.[0]?.id, puntas: [] })
          }
        >
          <span className={`icono-herramienta icono-${i.id}`} aria-hidden />
          {i.nombre}
        </button>
      ))}
    </>
  );
}

export function PanelInstrumento({ lectura }: { lectura: Lectura | null }) {
  const ctx = useEditor();
  const h = ctx.herramienta;
  if (h?.tipo !== "instrumento") return null;
  const { instrumento, modo, puntas } = h;

  const lugar = (p: PuntaMedicion | undefined): string => {
    if (!p) return H.sinApoyar;
    if ("cableId" in p) {
      const cable = ctx.escena.cables.find((c) => c.id === p.cableId);
      return cable ? `${H.cable} ${T.colores[cable.color].toLowerCase()} · ${String(cable.seccionMm2).replace(".", ",")} mm²` : H.sinApoyar;
    }
    const c = ctx.escena.componentes.find((x) => x.id === p.componenteId);
    const def = c && ctx.definiciones[c.tipo];
    const borne = def && bornesDe(def, c).find((b) => b.id === p.borne);
    return borne ? [def.nombre, borne.etiqueta].filter(Boolean).join(" · ") : H.sinApoyar;
  };
  const nombrePunta = (i: number) => (instrumento.puntas === 2 ? (i === 0 ? H.puntaRoja : H.puntaNegra) : instrumento.objetivo === "cable" ? H.enganchada : H.punta);

  return (
    <section className={`instrumento instrumento-${instrumento.id}`} aria-label={instrumento.nombre}>
      <header>
        <strong>{instrumento.nombre}</strong>
        <button type="button" className="boton" onClick={() => ctx.tomar(null)}>
          {H.soltar}
        </button>
      </header>
      {instrumento.modos && (
        <div className="instrumento-modos" role="group" aria-label={instrumento.nombre}>
          {instrumento.modos.map((m) => (
            <button
              key={m.id}
              type="button"
              className={modo === m.id ? "activo" : ""}
              aria-pressed={modo === m.id}
              onClick={() => ctx.tomar({ ...h, modo: m.id })}
            >
              {m.nombre}
            </button>
          ))}
        </div>
      )}
      <output className={`instrumento-visor ${lectura?.tono ?? "normal"}`}>{lectura?.texto}</output>
      <p className="instrumento-detalle">{lectura?.detalle ?? instrumento.ayuda}</p>
      <ul>
        {Array.from({ length: instrumento.puntas }, (_, i) => (
          <li key={i}>
            <span className={`instrumento-punta ${i === 0 ? "roja" : "negra"}`} aria-hidden />
            {nombrePunta(i)}: <b>{lugar(puntas[i])}</b>
          </li>
        ))}
      </ul>
      {puntas.length > 0 && (
        <button type="button" className="boton" onClick={() => ctx.tomar({ ...h, puntas: [] })}>
          {H.apoyarOtra}
        </button>
      )}
    </section>
  );
}
