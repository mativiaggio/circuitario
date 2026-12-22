// Editor genérico: lienzo, paleta, panel, deshacer y guardado. No sabe nada de electricidad.
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import {
  Background,
  ConnectionMode,
  Controls,
  ReactFlow,
  useReactFlow,
  type Connection,
  type OnDelete,
  type OnEdgesChange,
  type OnNodeDrag,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Barra } from "./Barra";
import { abreAlSeleccionar, useDisposicion, type PanelId } from "./disposicion";
import { BotonesHerramienta } from "./Herramientas";
import { IconoAgregar, IconoCable, IconoCerrar, IconoHerramientas, IconoPropiedades } from "./iconos";
import { rutasDeCables } from "../escena/rutas";
import type { Cable, Componente, Conducto, Escena, ValorParametro } from "../escena/tipos";
import { conexionDetallada, crearEscenaVacia, nuevoId } from "../escena/tipos";
import { distribuirCables } from "./carriles";
import { pelarCable } from "./pelar";
import { bornesDe } from "../modulos/tipos";
import { agregarPuente, ajustarPunta, borneDeConexion, borneParaDibujar, conectarPunta, usaInterior } from "./conexionDetallada";
import { VentanaInterior } from "./VentanaInterior";
import type { DefinicionComponente, InformeRevision as Informe, LugarRevision, Modulo, PuntaMedicion } from "../modulos/tipos";
import { T } from "../textos";
import { CableEdge } from "./CableEdge";
import { ConductoEdge } from "./ConductoEdge";
import { dibujoDeRutas, hayConductoEntre } from "./conductos";
import { ASA_CONDUCTO, COLOR_CABLE_HEX, Contexto, GROSOR_CABLE, type ArcoRF, type ContextoEditor, type Herramienta, type NodoRF } from "./contexto";
import { cargarCableNuevo, cargarGuardada, exportarArchivo, guardar, guardarCableNuevo, leerArchivo } from "./guardado";
import { useHistorial } from "./historial";
import { InformeRevision } from "./InformeRevision";
import { PanelInstrumento } from "./Instrumento";
import { NodoComponente } from "./NodoComponente";
import { EditorCableNuevo, Paleta, TIPO_ARRASTRE, type CableNuevo } from "./Paleta";
import { Panel } from "./Panel";
import { useSimulacion } from "./simulacion";
import "./editor.css";
import "./marco.css";

const PANELES_CELULAR: { id: PanelId; texto: string; Icono: () => ReactNode }[] = [
  { id: "componentes", texto: T.barra.agregar, Icono: IconoAgregar },
  { id: "cable", texto: T.panel.cable, Icono: IconoCable },
  { id: "herramientas", texto: T.barra.herramientas, Icono: IconoHerramientas },
  { id: "propiedades", texto: T.panel.titulo, Icono: IconoPropiedades },
];

const tiposNodo = { componente: NodoComponente };
const tiposCable = { cable: CableEdge, conducto: ConductoEdge };

function mismoCable(c: Cable, conn: Connection): boolean {
  const a = { componenteId: conn.source, borne: borneDeConexion(conn.sourceHandle ?? "") };
  const b = { componenteId: conn.target, borne: borneDeConexion(conn.targetHandle ?? "") };
  const igual = (x: Cable["desde"], y: typeof a) => x.componenteId === y.componenteId && x.borne === y.borne;
  return (igual(c.desde, a) && igual(c.hasta, b)) || (igual(c.desde, b) && igual(c.hasta, a));
}

export function Editor<E, RC>({ modulo }: { modulo: Modulo<E, RC> }) {
  const flow = useReactFlow<NodoRF, ArcoRF>();
  const [carga] = useState(cargarGuardada);
  const [aviso, setAviso] = useState<string | null>(carga.aviso);
  const historial = useHistorial(() => carga.escena);
  const { escena, aplicar } = historial;

  const [pausado, setPausado] = useState(false);
  const [velocidad, setVelocidad] = useState(1);
  const [mostrarCorriente, setMostrarCorriente] = useState(true);
  const [cableNuevo, setCableNuevo] = useState<CableNuevo>(cargarCableNuevo);
  // Lo que se tiene en la mano: pinza pelacable, caño o un instrumento. De a uno por vez.
  const [herramienta, tomar] = useState<Herramienta | null>(null);
  const pinza = herramienta?.tipo === "pinza";
  const conHerramienta = herramienta !== null;
  const { forma, abiertos, alternarPanel, abrirPanel, despejar } = useDisposicion();
  const escritorio = forma === "escritorio";
  // La tira de herramientas va arriba del plano: el contenido se acomoda debajo.
  const margenVista = forma === "celular" ? "5%" : ({ top: "96px", bottom: "32px", x: "6%" } as const);
  useEffect(() => {
    if (!conHerramienta) return;
    const soltar = (e: KeyboardEvent) => e.key === "Escape" && tomar(null);
    window.addEventListener("keydown", soltar);
    return () => window.removeEventListener("keydown", soltar);
  }, [conHerramienta]);
  const apoyarPunta = useCallback((p: PuntaMedicion) => {
    tomar((h) => {
      if (h?.tipo !== "instrumento") return h;
      // Con todas las puntas apoyadas, se empieza una medición nueva.
      const puntas = h.puntas.length >= h.instrumento.puntas ? [p] : [...h.puntas, p];
      return { ...h, puntas };
    });
  }, []);
  const cambiarCableNuevo = useCallback((c: CableNuevo) => {
    setCableNuevo(c);
    guardarCableNuevo(c);
  }, []);
  const sim = useSimulacion(modulo, escena, { pausado, velocidad });

  const definiciones = useMemo(
    () => Object.fromEntries(modulo.componentes.map((d) => [d.tipo, d as DefinicionComponente])),
    [modulo],
  );

  // ---------- Estado de React Flow sincronizado con la escena ----------
  const [interiorId, setInteriorId] = useState<string | null>(null);
  const abrirInterior = useCallback(
    (id: string) => {
      despejar();
      setInteriorId(id);
    },
    [despejar],
  );
  const cerrarInterior = useCallback(() => {
    setInteriorId(null);
    lienzoRef.current?.focus();
  }, []);
  const defDe = useCallback(
    (e: Escena, componenteId: string) => {
      const c = e.componentes.find((x) => x.id === componenteId);
      return c ? definiciones[c.tipo] : undefined;
    },
    [definiciones],
  );

  const [nodes, setNodes] = useState<NodoRF[]>([]);
  const [edges, setEdges] = useState<ArcoRF[]>([]);

  useEffect(() => {
    setNodes((previos) => {
      const porId = new Map(previos.map((n) => [n.id, n]));
      return escena.componentes.map((c) => {
        const previo = porId.get(c.id);
        return {
          ...previo,
          id: c.id,
          type: "componente" as const,
          position: previo?.dragging ? previo.position : { x: c.x, y: c.y },
          data: { componente: c },
        };
      });
    });
    const compDe = (id: string) => escena.componentes.find((x) => x.id === id);
    const asa = (e: Cable["desde"]) => borneParaDibujar(defDe(escena, e.componenteId), escena, e.borne, compDe(e.componenteId));
    // Posición aproximada de cada punta: el componente más el lugar del borne en su lista.
    const xDe = (e: Cable["desde"], h: string) => {
      const c = compDe(e.componenteId);
      const def = c && defDe(escena, c.id);
      const i = def ? bornesDe(def, c).findIndex((b) => b.id === h) : -1;
      return (c?.x ?? 0) + Math.max(0, i) * 24;
    };
    const defConducto = modulo.conducto;
    const anchoDe = (c: Conducto) => defConducto?.ancho(c.parametros) ?? 14;
    const rutas = dibujoDeRutas(escena, anchoDe);
    const dibujados = escena.cables.map((c) => {
      const asaDesde = asa(c.desde);
      const asaHasta = asa(c.hasta);
      return {
        cable: c,
        asaDesde,
        asaHasta,
        d: { id: c.id, desde: c.desde.componenteId, asaDesde, hasta: c.hasta.componenteId, asaHasta, xDesde: xDe(c.desde, asaDesde), xHasta: xDe(c.hasta, asaHasta) },
      };
    });
    const reparto = distribuirCables(dibujados.filter((x) => !rutas.has(x.cable.id)).map((x) => x.d));
    setEdges((previos) => {
      const seleccionados = new Set(previos.filter((e) => e.selected).map((e) => e.id));
      // Los caños van primero: quedan detrás de los cables que llevan.
      const conductos = (escena.conductos ?? []).map((c) => ({
        id: c.id,
        type: "conducto" as const,
        source: c.desde,
        sourceHandle: ASA_CONDUCTO,
        target: c.hasta,
        targetHandle: ASA_CONDUCTO,
        selected: seleccionados.has(c.id),
        data: { conducto: c, ancho: anchoDe(c) },
      }));
      const cables = dibujados.map(({ cable: c, asaDesde, asaHasta }) => ({
        id: c.id,
        type: "cable" as const,
        source: c.desde.componenteId,
        sourceHandle: asaDesde,
        target: c.hasta.componenteId,
        targetHandle: asaHasta,
        selected: seleccionados.has(c.id),
        data: { cable: c, reparto: reparto.get(c.id), ruta: rutas.get(c.id) },
      }));
      return [...conductos, ...cables];
    });
  }, [escena, defDe, modulo]);

  // Al abrir se ve la instalación entera. React Flow encuadra antes de conocer el tamaño de todos los nodos.
  const medidos = nodes.length > 0 && nodes.every((n) => n.measured?.width);
  const encuadrado = useRef(false);
  useEffect(() => {
    if (!medidos || encuadrado.current) return;
    // Un componente agregado a una escena vacía no mueve la vista: solo cuenta lo que ya estaba al abrir.
    const espera = setTimeout(() => {
      encuadrado.current = true;
      if (carga.escena.componentes.length > 0) void flow.fitView({ padding: margenVista, maxZoom: 1 });
    }, 50);
    return () => clearTimeout(espera);
    // Solo la primera vez: después la vista es de quien edita.
  }, [medidos]);

  // Guardado automático (RF-50).
  useEffect(() => guardar(escena), [escena]);

  const onNodesChange: OnNodesChange<NodoRF> = useCallback((cambios) => setNodes((n) => cambios.applyTo(n)), []);
  const onEdgesChange: OnEdgesChange<ArcoRF> = useCallback((cambios) => setEdges((e) => cambios.applyTo(e)), []);

  const onNodeDragStop: OnNodeDrag<NodoRF> = useCallback(
    (_e, _nodo, arrastrados) => {
      const pos = new Map(arrastrados.map((n) => [n.id, n.position]));
      aplicar((e) => {
        const cambia = e.componentes.some((c) => {
          const p = pos.get(c.id);
          return p && (Math.round(p.x) !== c.x || Math.round(p.y) !== c.y);
        });
        if (!cambia) return e;
        return {
          ...e,
          componentes: e.componentes.map((c) => {
            const p = pos.get(c.id);
            return p ? { ...c, x: Math.round(p.x), y: Math.round(p.y) } : c;
          }),
        };
      });
    },
    [aplicar],
  );

  const borrarIds = useCallback(
    /** `arcos`: cables y conductos, que no comparten ids. */
    (componentes: Set<string>, arcos: Set<string>) => {
      if (componentes.size === 0 && arcos.size === 0) return;
      aplicar((e) => ({
        ...e,
        componentes: e.componentes.filter((c) => !componentes.has(c.id)),
        cables: e.cables.filter(
          (c) => !arcos.has(c.id) && !componentes.has(c.desde.componenteId) && !componentes.has(c.hasta.componenteId),
        ),
        ...(e.conductos
          ? { conductos: e.conductos.filter((c) => !arcos.has(c.id) && !componentes.has(c.desde) && !componentes.has(c.hasta)) }
          : {}),
      }));
    },
    [aplicar],
  );

  const onDelete: OnDelete<NodoRF, ArcoRF> = useCallback(
    ({ nodes: n, edges: c }) => borrarIds(new Set(n.map((x) => x.id)), new Set(c.map((x) => x.id))),
    [borrarIds],
  );

  const isValidConnection = useCallback(
    (conn: Connection | ArcoRF) => {
      const c: Connection = {
        source: conn.source,
        target: conn.target,
        sourceHandle: conn.sourceHandle ?? null,
        targetHandle: conn.targetHandle ?? null,
      };
      if (c.sourceHandle === ASA_CONDUCTO || c.targetHandle === ASA_CONDUCTO) return false;
      if (c.source === c.target && borneDeConexion(c.sourceHandle ?? "") === borneDeConexion(c.targetHandle ?? "")) return false;
      return !escena.cables.some((x) => mismoCable(x, c));
    },
    [escena.cables],
  );

  const onConnect = useCallback(
    (conn: Connection) => {
      if (!conn.sourceHandle || !conn.targetHandle || !isValidConnection(conn)) return;
      const cable: Cable = {
        id: nuevoId("cable"),
        desde: { componenteId: conn.source, borne: borneDeConexion(conn.sourceHandle) },
        hasta: { componenteId: conn.target, borne: borneDeConexion(conn.targetHandle) },
        color: cableNuevo.color,
        seccionMm2: cableNuevo.seccionMm2,
      };
      aplicar((e) => ({ ...e, cables: [...e.cables, cable] }));
      // Si el cable llegó a un componente con interior, se abre para conectarlo por dentro.
      if (usaInterior(defDe(escena, conn.target), escena)) abrirInterior(conn.target);
      else if (usaInterior(defDe(escena, conn.source), escena)) abrirInterior(conn.source);
    },
    [aplicar, isValidConnection, cableNuevo, defDe, escena, abrirInterior],
  );

  // ---------- Agregar componentes ----------
  /** "tipo" o "tipo#n" (variante n de la paleta). */
  const agregarEn = useCallback(
    (elegido: string, x: number, y: number) => {
      const [tipo, variante] = elegido.split("#");
      const def = definiciones[tipo];
      if (!def) return;
      const preset = variante === undefined ? undefined : def.presets?.[Number(variante)];
      const c: Componente = {
        id: nuevoId(tipo),
        tipo,
        x: Math.round(x),
        y: Math.round(y),
        parametros: { ...def.parametrosPorDefecto, ...preset?.parametros },
      };
      aplicar((e) => ({ ...e, componentes: [...e.componentes, c] }));
    },
    [aplicar, definiciones],
  );

  const lienzoRef = useRef<HTMLDivElement>(null);
  const onDrop = (e: DragEvent) => {
    const tipo = e.dataTransfer.getData(TIPO_ARRASTRE);
    if (!tipo) return;
    e.preventDefault();
    const p = flow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    agregarEn(tipo, p.x - 40, p.y - 30);
  };
  const agregarAlCentro = (tipo: string) => {
    const r = lienzoRef.current?.getBoundingClientRect();
    if (!r) return;
    const p = flow.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    const desfase = (escena.componentes.length % 5) * 20;
    agregarEn(tipo, p.x - 40 + desfase, p.y - 30 + desfase);
    // En celular la hoja tapa el centro del plano, justo donde apareció el componente.
    if (forma === "celular") despejar();
  };

  // ---------- Cambios desde vistas y panel ----------
  const cambiarParametros = useCallback(
    (id: string, cambios: Record<string, ValorParametro>, campo?: string) =>
      aplicar(
        (e) => ({
          ...e,
          componentes: e.componentes.map((c) => {
            if (c.id !== id) return c;
            const ajustar = definiciones[c.tipo]?.ajustarCambios;
            return { ...c, parametros: { ...c.parametros, ...(ajustar ? ajustar(c, cambios) : cambios) } };
          }),
        }),
        campo ? `param:${id}:${campo}` : undefined,
      ),
    [aplicar, definiciones],
  );

  const cambiarCable = useCallback(
    (id: string, cambios: Partial<Pick<Cable, "color" | "seccionMm2" | "ruta">>) =>
      aplicar((e) => ({ ...e, cables: e.cables.map((c) => (c.id === id ? { ...c, ...cambios } : c)) })),
    [aplicar],
  );

  const cambiarConducto = useCallback(
    (id: string, cambios: Record<string, ValorParametro>, campo: string) =>
      aplicar(
        (e) => ({
          ...e,
          conductos: e.conductos?.map((c) => (c.id === id ? { ...c, parametros: { ...c.parametros, ...cambios } } : c)),
        }),
        `conducto:${id}:${campo}`,
      ),
    [aplicar],
  );

  /** Con el caño en la mano: el primer componente es una punta y el segundo la otra. */
  const tocarConConducto = (id: string) => {
    const def = modulo.conducto;
    const c = escena.componentes.find((x) => x.id === id);
    if (herramienta?.tipo !== "conducto" || !def || !c || !def.admite(c.tipo)) return;
    const desde = herramienta.desde;
    // Si la primera punta se borró, se empieza de nuevo.
    if (!desde || !escena.componentes.some((x) => x.id === desde)) return tomar({ tipo: "conducto", desde: id });
    tomar({ tipo: "conducto" });
    if (desde === id) return;
    if (hayConductoEntre(escena, desde, id)) return setAviso(T.herramientas.conductoRepetido);
    const nuevo: Conducto = { id: nuevoId("conducto"), desde, hasta: id, parametros: { ...def.parametrosPorDefecto } };
    aplicar((e) => ({ ...e, conductos: [...(e.conductos ?? []), nuevo] }));
  };

  const cambiarEscala = useCallback(
    (v: number) => aplicar((e) => ({ ...e, config: { ...e.config, escalaMetrosPorPx: v } }), "escala"),
    [aplicar],
  );

  const cambiarPunta = useCallback(
    (cableId: string, extremo: "desde" | "hasta", borne: string) => aplicar((e) => conectarPunta(e, cableId, extremo, borne)),
    [aplicar],
  );
  const ajustar = useCallback(
    (cableId: string, extremo: "desde" | "hasta", flojo: boolean) => aplicar((e) => ajustarPunta(e, cableId, extremo, flojo)),
    [aplicar],
  );
  const cambiarModo = (detallada: boolean) =>
    aplicar((e) => ({ ...e, config: { ...e.config, conexionDetallada: detallada } }));

  // ---------- Selección ----------
  const nodoSel = nodes.find((n) => n.selected);
  const cableSel = nodoSel ? undefined : edges.find((e) => e.selected);
  const componenteSel = nodoSel ? (escena.componentes.find((c) => c.id === nodoSel.id) ?? null) : null;
  const conductoSel = cableSel ? (escena.conductos?.find((c) => c.id === cableSel.id) ?? null) : null;
  const cableEscenaSel = cableSel ? (escena.cables.find((c) => c.id === cableSel.id) ?? null) : null;

  const borrarSeleccion = () =>
    borrarIds(
      new Set(nodes.filter((n) => n.selected).map((n) => n.id)),
      new Set(edges.filter((e) => e.selected).map((e) => e.id)),
    );

  // ---------- Revisión de la instalación ----------
  const [revision, setRevision] = useState<{ informe: Informe; firma: string } | null>(null);
  // Al tocar algo del plano se ve su panel, para poder corregirlo; el informe queda a un clic.
  const [verInforme, setVerInforme] = useState(false);
  const botonRevisar = useRef<HTMLButtonElement>(null);
  const columnaPanel = useRef<HTMLDivElement>(null);
  const revisar = () => {
    if (!modulo.revision) return;
    setRevision({ informe: modulo.revision.revisar(escena), firma: modulo.revision.firma(escena) });
    setVerInforme(true);
    abrirPanel("propiedades");
  };
  const firmaActual = useMemo(() => (revision ? modulo.revision?.firma(escena) : undefined), [revision, modulo, escena]);
  const verEnPlano = (lugares: LugarRevision[]) => {
    const arcos = new Set(lugares.flatMap((l) => ("cableId" in l ? [l.cableId] : "conductoId" in l ? [l.conductoId] : [])));
    const elegidos = new Set(lugares.flatMap((l) => ("componenteId" in l ? [l.componenteId] : [])));
    const aLaVista = new Set(elegidos);
    for (const c of escena.cables) {
      if (!arcos.has(c.id)) continue;
      aLaVista.add(c.desde.componenteId).add(c.hasta.componenteId);
      // Un cable interno no se ve en el plano: se marca el componente que lo tiene.
      if (c.desde.componenteId === c.hasta.componenteId) elegidos.add(c.desde.componenteId);
    }
    for (const c of escena.conductos ?? []) if (arcos.has(c.id)) aLaVista.add(c.desde).add(c.hasta);
    setNodes((ns) => ns.map((n) => ({ ...n, selected: elegidos.has(n.id) })));
    setEdges((es) => es.map((e) => ({ ...e, selected: arcos.has(e.id) })));
    const visibles = escena.componentes.filter((c) => aLaVista.has(c.id)).map((c) => ({ id: c.id }));
    if (visibles.length > 0) {
      // En tablet el cajón queda abierto al costado; en celular la hoja se corre y el informe sigue en Propiedades.
      if (forma === "celular") despejar();
      const padding = forma === "tablet" ? ({ top: "96px", right: "350px", bottom: "32px", left: "24px" } as const) : "15%";
      void flow.fitView({ nodes: visibles, padding, maxZoom: 1, duration: 300 });
    }
  };

  /** Si el panel abierto encima del plano tapa lo elegido, corre la vista hasta que se vea. */
  const asomar = (id: string | undefined) =>
    // Después de dibujar, cuando el panel ya tiene su tamaño.
    requestAnimationFrame(() => {
      const lienzo = lienzoRef.current?.getBoundingClientRect();
      const panel = columnaPanel.current;
      const elegido = lienzoRef.current?.querySelector(`:is(.react-flow__node, .react-flow__edge)[data-id="${id}"]`)?.getBoundingClientRect();
      if (!lienzo || !panel || !elegido) return;
      const aLoAncho = panel.offsetWidth >= lienzo.width - 1;
      const libreX = aLoAncho ? lienzo.width : lienzo.width - panel.offsetWidth;
      const libreY = aLoAncho ? lienzo.height - panel.offsetHeight : lienzo.height;
      const x = elegido.left + elegido.width / 2 - lienzo.left;
      const y = elegido.top + elegido.height / 2 - lienzo.top;
      if (x > 0 && x < libreX && y > 0 && y < libreY) return;
      const v = flow.getViewport();
      void flow.setViewport({ x: v.x + libreX / 2 - x, y: v.y + libreY / 2 - y, zoom: v.zoom }, { duration: 250 });
    });
  const alternarDesdeBarra = (panel: PanelId) => {
    if (panel === "propiedades" && !escritorio && !abiertos.includes(panel)) asomar(nodoSel?.id ?? cableSel?.id);
    alternarPanel(panel);
  };
  /** Un toque en el plano: en tablet muestra las propiedades, salvo que haya sido en un mando del componente. */
  const alElegir = (id: string, blanco: EventTarget) => {
    setVerInforme(false);
    if (!abreAlSeleccionar(forma) || conHerramienta) return;
    if (blanco instanceof Element && blanco.closest("button, input, select, .borne")) return;
    abrirPanel("propiedades");
    asomar(id);
  };
  const hayAlgoEncima = !escritorio && abiertos.length > 0 && !conHerramienta && !interiorId;
  useEffect(() => {
    if (!hayAlgoEncima) return;
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && despejar();
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [hayAlgoEncima, despejar]);

  // ---------- Atajos de teclado (RF-07) ----------
  const { deshacer, rehacer } = historial;
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        deshacer();
      } else if (k === "y" || (k === "z" && e.shiftKey)) {
        e.preventDefault();
        rehacer();
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [deshacer, rehacer]);

  // ---------- Archivo ----------
  const reemplazarEscena = (nueva: Escena) => {
    sim.reiniciar(nueva);
    setRevision(null);
    aplicar(() => nueva);
    setTimeout(() => flow.fitView({ padding: margenVista, maxZoom: 1 }), 50);
  };
  const nuevaEscena = () => {
    if (escena.componentes.length > 0 && !window.confirm(T.confirmarNueva)) return;
    reemplazarEscena(crearEscenaVacia());
  };
  const importar = async (archivo: File) => {
    const r = await leerArchivo(archivo);
    if (r.ok) {
      reemplazarEscena(r.escena);
      setAviso(null);
    } else {
      setAviso(`${T.errores.importar}: ${r.error}`);
    }
  };

  const contexto: ContextoEditor = {
    cableNuevo,
    cambiarCableNuevo,
    escena,
    definiciones,
    abrirInterior,
    conectarPunta: cambiarPunta,
    ajustarPunta: ajustar,
    agregarPuente: (componenteId: string) =>
      aplicar((e) => agregarPuente(e, componenteId, cableNuevo, nuevoId("cable"))),
    borrarCable: (cableId: string) => borrarIds(new Set(), new Set([cableId])),
    resultado: sim.resultado,
    mostrarCorriente,
    cambiarParametros,
    accion: sim.accion,
    instrumentos: modulo.instrumentos ?? [],
    conducto: modulo.conducto,
    herramienta,
    tomar,
    apoyarPunta,
    marcaBorne: (componenteId, borne) => {
      if (herramienta?.tipo !== "instrumento") return null;
      const i = herramienta.puntas.findIndex((p) => "borne" in p && p.componenteId === componenteId && p.borne === borne);
      return i < 0 ? null : i === 0 ? "roja" : "negra";
    },
  };
  const midiendo = herramienta?.tipo === "instrumento" ? herramienta : null;
  const lectura = midiendo ? sim.medir(midiendo.instrumento.id, midiendo.modo, midiendo.puntas) : null;
  const ayudaHerramienta = pinza
    ? T.barra.pinzaActiva
    : herramienta?.tipo === "conducto"
      ? herramienta.desde
        ? T.herramientas.conductoSegundo
        : T.herramientas.conductoPrimero
      : null;

  return (
    <Contexto.Provider value={contexto}>
      <div className="app" data-forma={forma} data-abiertos={abiertos.join(" ")}>
        <Barra
          forma={forma}
          abiertos={abiertos}
          alternarPanel={alternarDesdeBarra}
          deshacer={deshacer}
          rehacer={rehacer}
          puedeDeshacer={historial.puedeDeshacer}
          puedeRehacer={historial.puedeRehacer}
          pausado={pausado}
          setPausado={setPausado}
          velocidad={velocidad}
          setVelocidad={setVelocidad}
          tiempo={sim.resultado.tiempo}
          mostrarCorriente={mostrarCorriente}
          setMostrarCorriente={setMostrarCorriente}
          detallada={conexionDetallada(escena)}
          cambiarModo={cambiarModo}
          nueva={nuevaEscena}
          exportar={() => exportarArchivo(escena)}
          importar={importar}
          revisar={modulo.revision && revisar}
          botonRevisar={botonRevisar}
        />

        {(aviso || sim.resultado.error) && (
          <div className="aviso" role="alert">
            <span>{aviso ?? sim.resultado.error}</span>
            {aviso && (
              <button type="button" className="boton-icono" onClick={() => setAviso(null)} aria-label={T.barra.cerrarAviso}>
                <IconoCerrar />
              </button>
            )}
          </div>
        )}

        <div className="cuerpo">
          <div id="panel-componentes" className="lateral lateral-izquierdo">
            <Paleta componentes={modulo.componentes as DefinicionComponente[]} agregar={agregarAlCentro} alOcultar={escritorio ? undefined : despejar} />
            {forma !== "celular" && <EditorCableNuevo cableNuevo={cableNuevo} cambiar={cambiarCableNuevo} />}
          </div>
          <main className={`lienzo ${herramienta ? `con-${herramienta.tipo}` : ""}`} ref={lienzoRef} tabIndex={-1} onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
            {ayudaHerramienta && (
              <div className="aviso-herramienta">
                <p role="status">{ayudaHerramienta}</p>
                <button type="button" className="boton" onClick={() => tomar(null)}>
                  {T.herramientas.soltar}
                </button>
              </div>
            )}
            {forma !== "celular" && (
              <div className="tira-herramientas" role="group" aria-label={T.barra.herramientas}>
                <BotonesHerramienta conPinza={!!modulo.puntoEnCable} />
              </div>
            )}
            <ReactFlow<NodoRF, ArcoRF>
              nodes={nodes}
              edges={edges}
              nodeTypes={tiposNodo}
              edgeTypes={tiposCable}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeDragStop={onNodeDragStop}
              onDelete={onDelete}
              onConnect={onConnect}
              onEdgeClick={(e, edge) => {
                alElegir(edge.id, e.target);
                if (midiendo?.instrumento.objetivo === "cable" && edge.type === "cable") return apoyarPunta({ cableId: edge.id });
                if (!pinza || !modulo.puntoEnCable || edge.type !== "cable") return;
                if (rutasDeCables(escena).has(edge.id)) return setAviso(T.herramientas.noPelarEnConducto);
                const donde = flow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
                const punto = modulo.puntoEnCable;
                aplicar((esc) => pelarCable(esc, edge.id, donde, punto, { punto: nuevoId(punto.tipo), cable: nuevoId("cable") }));
              }}
              onPaneClick={despejar}
              onNodeClick={(e, n) => {
                alElegir(n.id, e.target);
                tocarConConducto(n.id);
              }}
              nodesDraggable={herramienta?.tipo !== "conducto"}
              onNodeDoubleClick={(_e, n) => {
                if (herramienta?.tipo !== "conducto" && usaInterior(defDe(escena, n.id), escena)) abrirInterior(n.id);
              }}
              zoomOnDoubleClick={false}
              // Los caños llegan al centro de cada componente: tienen que quedar siempre por detrás.
              elevateEdgesOnSelect={false}
              isValidConnection={isValidConnection}
              connectionMode={ConnectionMode.Loose}
              // Con el interior abierto, Supr es de la ventana (quita puentes), nunca del lienzo de atrás.
              deleteKeyCode={interiorId ? null : ["Delete"]}
              // Con el dedo se apunta peor que con el mouse.
              connectionRadius={escritorio ? 24 : 40}
              connectionLineStyle={{ stroke: COLOR_CABLE_HEX[cableNuevo.color], strokeWidth: GROSOR_CABLE[cableNuevo.seccionMm2] }}
              fitView
              fitViewOptions={{ maxZoom: 1, padding: margenVista }}
              minZoom={0.2}
              maxZoom={3}
              proOptions={{ hideAttribution: false }}
            >
              <Background gap={20} />
              <Controls showInteractive={false} fitViewOptions={{ maxZoom: 1, padding: margenVista }} />
            </ReactFlow>
          </main>
          <div id="panel-propiedades" className="lateral lateral-derecho" ref={columnaPanel}>
          {revision && verInforme ? (
            <InformeRevision
              informe={revision.informe}
              viejo={firmaActual !== revision.firma}
              alRevisar={revisar}
              alCerrar={() => {
                setRevision(null);
                despejar();
                botonRevisar.current?.focus();
              }}
              alVerPanel={() => {
                setVerInforme(false);
                // El foco sigue en el panel que aparece, no se pierde con el informe.
                setTimeout(() => columnaPanel.current?.querySelector<HTMLElement>("button")?.focus());
              }}
              alVer={verEnPlano}
            />
          ) : (
            <>
              {revision && (
                <button type="button" className="boton volver-informe" onClick={() => setVerInforme(true)}>
                  {T.revision.volver}
                </button>
              )}
              <Panel
                escena={escena}
                definiciones={definiciones}
                resultado={sim.resultado}
                componente={componenteSel}
                cable={cableEscenaSel}
                conducto={conductoSel}
                defConducto={modulo.conducto}
                cambiarConducto={cambiarConducto}
                cambiarParametros={cambiarParametros}
                cambiarCable={cambiarCable}
                cambiarEscala={cambiarEscala}
                borrar={borrarSeleccion}
                abrirInterior={
                  componenteSel && usaInterior(definiciones[componenteSel.tipo], escena) ? () => abrirInterior(componenteSel.id) : undefined
                }
                alOcultar={escritorio ? undefined : despejar}
              />
            </>
          )}
          </div>
          {forma === "celular" && abiertos.includes("cable") && (
            <div id="panel-cable" className="hoja">
              <EditorCableNuevo cableNuevo={cableNuevo} cambiar={cambiarCableNuevo} />
              <p className="ayuda">{T.paleta.cableNuevoAyuda}</p>
            </div>
          )}
          {forma === "celular" && abiertos.includes("herramientas") && (
            // Al elegir una herramienta la hoja se cierra: lo que sigue es tocar el plano.
            <div id="panel-herramientas" className="hoja hoja-herramientas" onClick={(e) => e.target !== e.currentTarget && despejar()}>
              <BotonesHerramienta conPinza={!!modulo.puntoEnCable} />
            </div>
          )}
        </div>
        {forma === "celular" && (
          <nav className="barra-inferior" aria-label={T.barra.menu}>
            {PANELES_CELULAR.map(({ id, texto, Icono }) => (
              <button
                key={id}
                type="button"
                aria-expanded={abiertos.includes(id)}
                aria-controls={`panel-${id}`}
                className={id === "herramientas" && herramienta ? "en-uso" : id === "propiedades" && (nodoSel || cableSel) ? "con-seleccion" : ""}
                onClick={() => alternarDesdeBarra(id)}
              >
                <Icono />
                <span>{texto}</span>
              </button>
            ))}
          </nav>
        )}
        <PanelInstrumento lectura={lectura} />
        {interiorId && <VentanaInterior componenteId={interiorId} alCerrar={cerrarInterior} />}
      </div>
    </Contexto.Provider>
  );
}
