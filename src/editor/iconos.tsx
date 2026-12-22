// Íconos de la interfaz: un solo trazo, 24 × 24, del color del texto.
import type { ReactNode } from "react";

export function Trazo({ children }: { children: ReactNode }) {
  return (
    <svg className="icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

const icono = (d: string) => () => (
  <Trazo>
    <path d={d} />
  </Trazo>
);

export const IconoDeshacer = icono("M8 5 4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-3");
export const IconoRehacer = icono("m16 5 4 4-4 4M20 9H10a5.5 5.5 0 0 0 0 11h3");
export const IconoPausa = icono("M8.5 5v14M15.5 5v14");
export const IconoReanudar = icono("M7.5 5v14l11-7z");
export const IconoMenu = icono("M4 7h16M4 12h16M4 17h16");
export const IconoCerrar = icono("m6 6 12 12M18 6 6 18");
export const IconoAgregar = icono("M12 5v14M5 12h14");
export const IconoBuscar = icono("M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20");
export const IconoGrupo = icono("m9 6 6 6-6 6");
export const IconoBorrar = icono("M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10.5 11v5M13.5 11v5");
export const IconoRevisar = icono("M9 4H6.5A1.5 1.5 0 0 0 5 5.5v14A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-14A1.5 1.5 0 0 0 17.5 4H15M9 2.5h6v3.5H9zM8.5 13.5l2.5 2.5 4.5-5");
export const IconoPanelIzquierdo = icono("M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 4v16");
export const IconoPanelDerecho = icono("M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM15 4v16");
export const IconoPropiedades = icono("M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z");
export const IconoHerramientas = icono("M14.5 6.5a4.5 4.5 0 0 1 5.7-4.3L17.5 5l1.5 1.5 2.7-2.7A4.5 4.5 0 0 1 16 9.5L7 18.5a2.1 2.1 0 0 1-3-3z");
export const IconoCable = icono("M3 17c5 0 4-10 9-10s4 10 9 10");
export const IconoPinza = icono("M8 3c-1.5 5 .5 7.5 4 9.5M16 3c1.5 5-.5 7.5-4 9.5M12 12.5C8.5 14 7 17 7 21M12 12.5c3.5 1.5 5 4.5 5 8.5");
export const IconoConducto = icono("M3 6h8a7 7 0 0 1 7 7v8M3 12h7a2 2 0 0 1 2 2v7M3 5v8M11 21h8");
export const IconoAbrir = icono("M14 4h6v6M20 4l-8 8M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4");

export function Marca() {
  return (
    <svg className="marca-icono" viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="7" fill="var(--acento)" />
      <path d="M18 4 8 18h7l-1 10 10-14h-7z" fill="#fff" />
    </svg>
  );
}
