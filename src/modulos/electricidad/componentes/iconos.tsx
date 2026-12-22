// Íconos de la paleta y el panel: silueta de cada componente, con las variantes a la vista.
import type { ComponentType, ReactNode } from "react";
import type { ValorParametro } from "../../../escena/tipos";

type Parametros = Record<string, ValorParametro>;

function dibujo(contenido: ReactNode | ((p: Parametros) => ReactNode)): ComponentType<{ parametros?: Parametros }> {
  return function Icono({ parametros = {} }) {
    return (
      <svg className="icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {typeof contenido === "function" ? contenido(parametros) : contenido}
      </svg>
    );
  };
}
const trazo = (d: string) => dibujo(<path d={d} />);

const pilar = dibujo((p) => (
  <>
    <rect x="5.5" y="2.5" width="13" height="19" rx="1.5" />
    <circle cx="12" cy="8" r="2.8" />
    <path d={p.suministro === "tri" ? "M8.5 14.5v3.5M12 14.5v3.5M15.5 14.5v3.5" : "M12 14.5v3.5"} />
  </>
));
const modular = trazo("M7 2.5h10v19H7zM10 9h4v6h-4zM12 5v1.5M12 17.5v1.5");
const llave = trazo("M5 3h14v18H5zM9 7.5h6v9H9zM9 12h6");
const toma = dibujo(
  <>
    <rect x="3.5" y="3.5" width="17" height="17" rx="2" />
    <path d="m8 8 1.5 3M16 8l-1.5 3M12 14v3" />
  </>,
);

export const ICONOS: Record<string, ComponentType<{ parametros?: Parametros }>> = {
  red: pilar,
  pilar,
  jabalina: trazo("M12 3v9M5 12h14M8 16h8M10.5 20h3"),
  tablero: dibujo((p) => {
    const filas = Number(p.filas) || 1;
    const alto = 14 / filas;
    return (
      <>
        <rect x="2.5" y="2.5" width="19" height="19" rx="2" />
        {Array.from({ length: filas }, (_, i) => {
          const y = 5 + alto * i + alto / 2;
          return <path key={i} d={`M6 ${y}h12M9 ${y - 1.5}v3M12 ${y - 1.5}v3M15 ${y - 1.5}v3`} />;
        })}
      </>
    );
  }),
  caja: dibujo((p) =>
    p.tamano === "10x10" ? (
      <path d="M3 3h18v18H3zM12 3v18M6 8h3M6 12h3M6 16h3M15 8h3M15 12h3M15 16h3" />
    ) : (
      <path d="M7 3h10v18H7zM10.5 8h3M10.5 12h3M10.5 16h3" />
    ),
  ),
  cajaDerivacion: dibujo((p) => (
    <>
      <path d="M6 6h12v12H6zM12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5" />
      {Number(p.conexiones) > 0 &&
        (p.union === "bornera" ? <path d="M9 10h6v4H9zM12 10v4" /> : <circle cx="12" cy="12" r="2" fill="currentColor" />)}
    </>
  )),
  bornera: trazo("M3 8h18v8H3zM9 8v8M15 8v8M6 12h.01M12 12h.01M18 12h.01"),
  empalme: dibujo(
    <>
      <path d="M4 6l8 6-8 6M12 12h8" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </>,
  ),
  lampara: trazo("M9.5 17h5M10 20.5h4M9.5 17c0-1.5-.5-2.5-1.3-3.4a5.8 5.8 0 1 1 7.6 0c-.8.9-1.3 1.9-1.3 3.4"),
  tuboLed: trazo("M4.5 8.5h15a1.5 1.5 0 0 1 0 5h-15a1.5 1.5 0 0 1 0-5zM7 17v2M12 17v3M17 17v2"),
  luzEmergencia: dibujo(
    <>
      <path d="M3 11h18v8H3zM10 15h4" />
      <circle cx="7.5" cy="6.5" r="2.5" />
      <circle cx="16.5" cy="6.5" r="2.5" />
    </>,
  ),
  timbre: trazo("M6 16.5c1-1.5 1.5-3 1.5-6a4.5 4.5 0 0 1 9 0c0 3 .5 4.5 1.5 6zM10.5 19.5h3M12 6V4"),
  bomba: dibujo(
    <>
      <path d="M9.5 6.5H20v4.5h-4.3M5 21h9M7.5 18.5V21M11.5 18.5V21" />
      <circle cx="9.5" cy="12.5" r="6" />
      <circle cx="9.5" cy="12.5" r="1.5" />
    </>,
  ),
  ventilador: dibujo(
    <>
      <circle cx="12" cy="12" r="9.5" />
      {[0, 120, 240].map((g) => (
        <path key={g} d="M12 12c-2.5-2-2.5-6 0-6.5 2.5.5 2.5 4.5 0 6.5z" transform={`rotate(${g} 12 12)`} />
      ))}
    </>,
  ),
  heladera: trazo("M7.5 2.5h9A1.5 1.5 0 0 1 18 4v17.5H6V4a1.5 1.5 0 0 1 1.5-1.5zM6 9h12M9 5v1.5M9 12v3.5"),
  aire: trazo("M4 5h16a1.5 1.5 0 0 1 1.5 1.5v6h-19v-6A1.5 1.5 0 0 1 4 5zM6 9.5h12M8 16c0 2-2 2-2 4M12 16v4M16 16c0 2 2 2 2 4"),
  termotanque: trazo("M7 6a3.5 3.5 0 0 1 3.5-3.5h3A3.5 3.5 0 0 1 17 6v13H7zM10 19v2.5M14 19v2.5M12 13.5h.01M10 8h4"),
  pava: trazo("M7 8h9l1.5 12.5h-12zM8.5 8a3 3 0 0 1 6 0M16.3 10.5H20V17h-3M7 8 4 10.5"),
  calefactorTrifasico: trazo("M3 5.5h18V17H3zM7.5 8.5V14M12 8.5V14M16.5 8.5V14M6 17v3M18 17v3"),
  toma,
  tomaUsb: toma,
  ...Object.fromEntries(["llave1", "llaveCombinacion", "llaveDoble", "llaveCruce", "pulsador", "dimmer"].map((t) => [t, llave])),
  ...Object.fromEntries(
    ["termomagnetico", "termomagnetico1p", "termomagnetico4p", "diferencial", "protectorTension", "contactor", "automaticoEscalera", "medidorRiel", "descargador"].map((t) => [t, modular]),
  ),
};

export const ICONOS_INSTRUMENTO: Record<string, ComponentType> = {
  multimetro: trazo("M7.5 2.5h9A1.5 1.5 0 0 1 18 4v16a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V4a1.5 1.5 0 0 1 1.5-1.5zM9 5.5h6V10H9zM12 18a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6zM12 15.5v-2"),
  pinzaAmperimetrica: trazo("M10 11a4.5 4.5 0 1 1 4 0M8.5 11h7v10.5h-7zM11 14.5h2"),
  buscapolo: trazo("M12 2.5V9M9.5 9h5v9.5a2.5 2.5 0 0 1-5 0zM12 12.5V16"),
};
