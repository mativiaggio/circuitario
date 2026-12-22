// Barra superior: lo que se usa todo el tiempo a la vista, el resto en el menú.
import { useRef, type RefObject } from "react";
import { T } from "../textos";
import type { Forma, PanelId } from "./disposicion";
import { IconoAgregar, IconoDeshacer, IconoMenu, IconoPanelDerecho, IconoPanelIzquierdo, IconoPausa, IconoReanudar, IconoRehacer, IconoRevisar, Marca } from "./iconos";

const VELOCIDADES = [1, 5, 20];
const B = T.barra;

interface Props {
  forma: Forma;
  abiertos: PanelId[];
  alternarPanel(p: PanelId): void;
  deshacer(): void;
  rehacer(): void;
  puedeDeshacer: boolean;
  puedeRehacer: boolean;
  pausado: boolean;
  setPausado(v: boolean): void;
  velocidad: number;
  setVelocidad(v: number): void;
  tiempo: number;
  mostrarCorriente: boolean;
  setMostrarCorriente(v: boolean): void;
  detallada: boolean;
  cambiarModo(v: boolean): void;
  nueva(): void;
  exportar(): void;
  importar(archivo: File): void;
  /** Sin esto, el módulo no tiene revisión y no hay botón. */
  revisar?(): void;
  botonRevisar: RefObject<HTMLButtonElement | null>;
}

export function Barra(p: Props) {
  const menu = useRef<HTMLDivElement>(null);
  const archivo = useRef<HTMLInputElement>(null);
  const celular = p.forma === "celular";
  const tablet = p.forma === "tablet";
  const desdeMenu = (f: () => void) => () => {
    menu.current?.hidePopover();
    f();
  };
  const ritmo = (
    <>
      <label className="velocidad">
        <span>{B.velocidad}</span>
        <select value={p.velocidad} onChange={(e) => p.setVelocidad(Number(e.target.value))}>
          {VELOCIDADES.map((v) => (
            <option key={v} value={v}>
              ×{v}
            </option>
          ))}
        </select>
      </label>
      <span className="tiempo" title={B.tiempo}>
        {p.tiempo.toFixed(1).replace(".", ",")} s
      </span>
    </>
  );

  return (
    <header className="barra">
      {!celular && (
        <button
          type="button"
          className={`boton-barra ${p.abiertos.includes("componentes") ? "activo" : ""}`}
          aria-expanded={p.abiertos.includes("componentes")}
          aria-controls="panel-componentes"
          aria-label={tablet ? undefined : B.panelComponentes}
          title={B.panelComponentes}
          onClick={() => p.alternarPanel("componentes")}
        >
          {tablet ? <IconoAgregar /> : <IconoPanelIzquierdo />}
          {tablet && <span>{B.agregar}</span>}
        </button>
      )}
      <h1 className="marca" title={T.app.subtitulo}>
        <Marca />
        <span>{T.app.titulo}</span>
      </h1>
      <div className="grupo">
        <button type="button" className="boton-barra" onClick={p.deshacer} disabled={!p.puedeDeshacer} aria-label={B.deshacer} title={`${B.deshacer} (Ctrl+Z)`}>
          <IconoDeshacer />
        </button>
        <button type="button" className="boton-barra" onClick={p.rehacer} disabled={!p.puedeRehacer} aria-label={B.rehacer} title={`${B.rehacer} (Ctrl+Y)`}>
          <IconoRehacer />
        </button>
      </div>
      <div className="grupo">
        <button
          type="button"
          className={`boton-barra ${p.pausado ? "en-pausa" : ""}`}
          onClick={() => p.setPausado(!p.pausado)}
          aria-label={p.pausado ? B.reanudar : B.pausa}
          title={p.pausado ? B.reanudar : B.pausa}
        >
          {p.pausado ? <IconoReanudar /> : <IconoPausa />}
        </button>
        {!celular && ritmo}
      </div>
      <div className="grupo grupo-final">
        {p.revisar && (
          <button type="button" className="boton-barra principal" ref={p.botonRevisar} onClick={p.revisar} aria-label={T.revision.boton} title={T.revision.ayuda}>
            <IconoRevisar />
            <span>{celular ? B.revisarCorto : T.revision.boton}</span>
          </button>
        )}
        <button type="button" className="boton-barra" popoverTarget="menu-escena" aria-label={B.menu} title={B.menu}>
          <IconoMenu />
        </button>
        {!celular && (
          <button
            type="button"
            className={`boton-barra ${p.abiertos.includes("propiedades") ? "activo" : ""}`}
            aria-expanded={p.abiertos.includes("propiedades")}
            aria-controls="panel-propiedades"
            aria-label={B.panelPropiedades}
            title={B.panelPropiedades}
            onClick={() => p.alternarPanel("propiedades")}
          >
            <IconoPanelDerecho />
          </button>
        )}
      </div>

      <div id="menu-escena" className="menu" popover="auto" ref={menu}>
        {celular && <div className="menu-ritmo">{ritmo}</div>}
        <label className="menu-item">
          <span>{B.mostrarCorriente}</span>
          <input type="checkbox" checked={p.mostrarCorriente} onChange={(e) => p.setMostrarCorriente(e.target.checked)} />
        </label>
        <label className="menu-item" title={B.conexionDetalladaAyuda}>
          <span>{B.conexionDetallada}</span>
          <input type="checkbox" checked={p.detallada} onChange={(e) => p.cambiarModo(e.target.checked)} />
        </label>
        <hr />
        <button type="button" className="menu-item" onClick={desdeMenu(p.nueva)}>
          {B.nueva}
        </button>
        <button type="button" className="menu-item" onClick={desdeMenu(p.exportar)}>
          {B.exportar}
        </button>
        <button type="button" className="menu-item" onClick={desdeMenu(() => archivo.current?.click())}>
          {B.importar}
        </button>
      </div>
      <input
        ref={archivo}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const elegido = e.target.files?.[0];
          // Se vacía para poder importar el mismo archivo otra vez.
          e.target.value = "";
          if (elegido) p.importar(elegido);
        }}
      />
    </header>
  );
}
