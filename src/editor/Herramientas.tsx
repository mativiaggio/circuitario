// Botones para tomar una herramienta: pinza pelacable, caño e instrumentos. Se usan en la tira y en la hoja del celular.
import { T } from "../textos";
import { useEditor } from "./contexto";
import { IconoConducto, IconoPinza } from "./iconos";
import { BotonesInstrumento } from "./Instrumento";

export function BotonesHerramienta({ conPinza }: { conPinza: boolean }) {
  const { herramienta, tomar, conducto } = useEditor();
  const pinza = herramienta?.tipo === "pinza";
  const cano = herramienta?.tipo === "conducto";
  return (
    <>
      {conPinza && (
        <button type="button" className={`boton-herramienta ${pinza ? "activo" : ""}`} onClick={() => tomar(pinza ? null : { tipo: "pinza" })} aria-pressed={pinza} title={T.barra.pinzaAyuda}>
          <IconoPinza />
          <span>{T.barra.pinza}</span>
        </button>
      )}
      {conducto && (
        <button type="button" className={`boton-herramienta ${cano ? "activo" : ""}`} onClick={() => tomar(cano ? null : { tipo: "conducto" })} aria-pressed={cano} title={T.herramientas.conductoAyuda}>
          <IconoConducto />
          <span>{T.herramientas.conducto}</span>
        </button>
      )}
      <BotonesInstrumento />
    </>
  );
}
