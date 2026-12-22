# Barra, paneles y responsive: plan

> Se ejecuta en la sesión.

**Goal:** editar instalaciones en escritorio, tablet y celular, con barra y paneles rediseñados.
**Architecture:** `disposicion.ts` decide la forma de pantalla y qué panel está abierto (puro, con pruebas). El CSS lee la forma de `data-forma` en `.app`, así hay un solo lugar con los cortes. Paleta y panel son los mismos componentes en las tres formas.
**Spec:** docs/superpowers/specs/2026-12-22-responsive-design.md

## Global Constraints
- Textos en `src/textos.ts`; sin dependencias nuevas; motor intacto; editor sin electricidad.

## Review Focus
- Girar el equipo con un panel abierto: la forma nueva arranca con sus paneles por defecto (tarea 1).
- Buscar sin acentos ("lampara"): encuentra "Lámpara" (tarea 1).
- Seleccionar en celular: no se abre la hoja sola, porque taparía el plano al accionar una llave (tarea 1).
- Instrumento en la mano con el interior abierto en celular: el visor no tapa el final (tarea 4).
- Revisar en celular y tocar "Ver en el plano": la hoja se corre y el informe sigue disponible (tarea 3).

### Task 1: Disposición y búsqueda
**Files:** `src/editor/disposicion.ts`, `disposicion.test.ts`, `buscar.ts`, `buscar.test.ts`.
**Produces:** `formaDe(ancho, alto): Forma`, `panelesIniciales(forma): PanelId[]`, `alternar(abiertos, panel, forma): PanelId[]`, `abreAlSeleccionar(forma): boolean`, `useForma()`, `coincide(nombre, busqueda)`.
- [ ] Pruebas primero, después el código.

### Task 2: Barra, menú y tira de herramientas
**Files:** `Barra.tsx`, `Herramientas.tsx`, `iconos.tsx`, `Editor.tsx`, `textos.ts`.

### Task 3: Componentes, Propiedades e informe
**Files:** `Paleta.tsx`, `Panel.tsx`, `InformeRevision.tsx`, `src/modulos/tipos.ts` (`Icono`), `electricidad/componentes/iconos.tsx`, `electricidad/index.ts`.

### Task 4: Tablet, celular y táctil
**Files:** `editor.css`, `interior.css`, `vistas.css`, `index.html`.

### Task 5: Verificación
- [ ] `npm test`, `npm run build` y recorrido a 1280×720, 768×1024, 375×812 y 812×375.
- [ ] ERS (RF-01, RF-03, RF-06, RF-10, RNF-03), Diseno.md y README.
