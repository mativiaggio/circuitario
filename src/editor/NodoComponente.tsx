import { memo, useEffect } from "react";
import { Handle, Position, useUpdateNodeInternals, type NodeProps } from "@xyflow/react";
import { BORNE_ENTRADA } from "../escena/tipos";
import { bornesDe, type DefinicionBorne } from "../modulos/tipos";
import { T } from "../textos";
import { BORNE_ENTRADA_ABAJO, contarSueltas, necesitaBorneEntrada, tieneEntradaAbajo, usaInterior } from "./conexionDetallada";
import { ASA_CONDUCTO, useEditor, type NodoRF } from "./contexto";

const POSICION: Record<DefinicionBorne["lado"], Position> = {
  arriba: Position.Top,
  abajo: Position.Bottom,
  izquierda: Position.Left,
  derecha: Position.Right,
};

/** Clase de color del borne según su nombre (L, N, PE). */
function claseBorne(b: DefinicionBorne): string {
  if (b.etiqueta === "PE") return "borne-tierra";
  if (b.etiqueta.startsWith("L")) return "borne-fase";
  if (b.etiqueta.startsWith("N")) return "borne-neutro";
  return "";
}

function NodoComponenteBase({ id, data, selected }: NodeProps<NodoRF>) {
  const ctx = useEditor();
  const { componente } = data;
  const def = ctx.definiciones[componente.tipo];
  const interior = usaInterior(def, ctx.escena);
  const conEntrada = interior || necesitaBorneEntrada(ctx.escena, id, ctx.definiciones);
  const abajo = tieneEntradaAbajo(def, componente);
  const bornesReales = def ? bornesDe(def, componente) : [];
  // Si cambian los bornes (otro módulo en la caja), React Flow los vuelve a medir.
  const firmaBornes = bornesReales.map((b) => b.id).join(",") + (abajo ? "|abajo" : "");
  // Al pasar de un modo a otro cambian los bornes: React Flow tiene que volver a medirlos o
  // los cables que llegan a los bornes nuevos no se dibujan.
  const actualizar = useUpdateNodeInternals();
  useEffect(() => {
    actualizar(id);
    // Y otra vez en el cuadro siguiente, cuando el navegador ya ubicó los bornes nuevos.
    const cuadro = requestAnimationFrame(() => actualizar(id));
    return () => cancelAnimationFrame(cuadro);
  }, [actualizar, id, interior, conEntrada, firmaBornes]);
  if (!def) return <div className="nodo nodo-desconocido">?</div>;
  const resultado = ctx.resultado.componentes[id];
  const Vista = def.Vista;

  // Con interior, los bornes reales están adentro: afuera hay un solo punto de entrada.
  const bornes = interior ? [] : bornesReales;
  const sueltas = contarSueltas(ctx.escena, id, ctx.definiciones);
  const avisos = resultado?.avisos ?? [];
  const mide = ctx.herramienta?.tipo === "instrumento" && ctx.herramienta.instrumento.objetivo === "borne";
  const origenConducto = ctx.herramienta?.tipo === "conducto" && ctx.herramienta.desde === id;
  // Con un instrumento en la mano, la entrada lleva a los bornes de adentro.
  // Sin herramienta no se pasa nada: un onClick propio, aun vacío, anula la conexión con clics.
  const conectable = !ctx.herramienta || ctx.herramienta.tipo === "pinza";
  const alClic = (f: () => void) => ({
    isConnectable: conectable,
    isConnectableStart: conectable,
    isConnectableEnd: conectable,
    ...(mide ? { onClick: f } : {}),
  });
  const deEntrada = alClic(() => interior && ctx.abrirInterior(id));
  const porLado = (lado: DefinicionBorne["lado"]) => bornes.filter((b) => b.lado === lado);

  return (
    <div
      className={`nodo nodo-${componente.tipo} ${selected ? "seleccionado" : ""} ${porLado("arriba").length || conEntrada ? "con-arriba" : ""} ${porLado("abajo").length ? "con-abajo" : ""} ${avisos.length ? "con-avisos" : ""} ${origenConducto ? "origen-conducto" : ""}`}
      title={interior ? T.interior.abrir : undefined}
    >
      <div className="nodo-titulo">{def.nombre}</div>
      {avisos.length > 0 && (
        <ul className="nodo-avisos" role="status">
          {avisos.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      )}
      {sueltas > 0 && <div className="nodo-sueltas">{T.interior.sinConectar(sueltas)}</div>}
      <div className="nodo-cuerpo">
        <Vista
          componente={componente}
          resultado={resultado}
          cambiarParametros={(c, campo) => ctx.cambiarParametros(id, c, campo)}
          accion={(a) => ctx.accion(id, a)}
        />
      </div>
      {ctx.conducto?.admite(componente.tipo) && (
        <Handle id={ASA_CONDUCTO} type="source" position={Position.Top} isConnectable={false} isConnectableStart={false} isConnectableEnd={false} className="asa-conducto" />
      )}
      {conEntrada && (
        <Handle
          id={BORNE_ENTRADA}
          type="source"
          position={Position.Top}
          className="borne borne-entrada"
          style={{ left: interior ? "50%" : "92%" }}
          {...deEntrada}
          title={T.interior.abrir}
        />
      )}
      {interior && abajo && (
        <Handle
          id={BORNE_ENTRADA_ABAJO}
          type="source"
          position={Position.Bottom}
          className="borne borne-entrada"
          style={{ left: "50%" }}
          {...deEntrada}
          title={T.interior.abrir}
        />
      )}
      {(["arriba", "abajo", "izquierda", "derecha"] as const).map((lado) => {
        const bornes = porLado(lado);
        return bornes.map((b, i) => {
          const pct = `${((i + 1) / (bornes.length + 1)) * 100}%`;
          const vertical = lado === "arriba" || lado === "abajo";
          const marca = ctx.marcaBorne(id, b.id);
          return (
            <Handle
              key={b.id}
              id={b.id}
              type="source"
              position={POSICION[lado]}
              className={`borne ${claseBorne(b)} ${marca ? `punta-${marca}` : ""}`}
              {...alClic(() => ctx.apoyarPunta({ componenteId: id, borne: b.id }))}
              style={vertical ? { left: pct } : { top: pct }}
              title={b.etiqueta}
            >
              <span className={`borne-etiqueta borne-etiqueta-${lado}`}>{b.etiqueta}</span>
            </Handle>
          );
        });
      })}
    </div>
  );
}

export const NodoComponente = memo(NodoComponenteBase);
