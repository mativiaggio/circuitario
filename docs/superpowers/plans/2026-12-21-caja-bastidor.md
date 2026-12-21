# Caja con bastidor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Componente "caja" con 3 o 6 lugares y módulos a elección (tecla de un punto, tecla de combinación, toma), cableable por dentro.

**Architecture:** Parámetros planos en el componente; bornes y campos dinámicos en el contrato; el motor expande cada caja en subcomponentes conocidos antes de resolver y junta los resultados.

**Tech Stack:** React 19, TypeScript, Vitest, @xyflow/react v13.

**Spec:** docs/superpowers/specs/2026-12-21-caja-bastidor-design.md

## Global Constraints

- Motor sin React ni DOM (RNF-06). Editor genérico: solo el contrato de `src/modulos/tipos.ts`. Textos en `src/textos.ts`.
- Escenas viejas (llave1, llaveCombinacion, toma) cargan y simulan igual.

## Review Focus

1. Cambiar un módulo con cables puestos: las puntas quedan sueltas y nada explota.
2. Pasar de 10x10 a 5x10 con módulos en los lugares 4 a 6: esos lugares dejan de existir sin error.
3. Tocar la carcasa de una toma dentro de la caja: la corriente por la persona aparece en ese módulo.
4. Deshacer o rehacer con la ventana del interior abierta.
5. Un puente entre módulos (por ejemplo, la fase del lugar 1 al lugar 2) funciona.

---

### Task 1: Motor: catálogo de la caja y expansión

**Files:** Create `src/modulos/electricidad/motor/cajas.ts` and `cajas.test.ts`. Modify `catalogo.ts` and `paso.ts`.

- `MODULOS_CAJA = ["vacio","punto","combinacion","toma"]`; `lugaresDe(c)` returns 3 or 6; `bornesCaja(c): DefinicionBorne[]`.
- `expandirCajas(escena): { escena; cajas: Map<subId, {cajaId, lugar}> }`.
- `paso` and `estadoInicial` work on the expanded escena; `armarResultado` folds the subresults into the caja.
- `accion` with `nombre@mN` goes to `<id>/mN`.
- Tests:
  - a 5x10 caja with a punto tecla lights a lamp when closed;
  - a phase bridge from m1_A to m2_C works;
  - an end on a borne that no longer exists gives "Sin conectar";
  - "tocar@m3" with phase on PE gives corrientePersona in `modulos.m3`;
  - a loose borne m1_A burns and `bornesQuemados` is `["m1_A"]`.

### Task 2: Contract and editor: dynamic bornes, fields and presets

**Files:** Modify `modulos/tipos.ts`, `editor/conexionDetallada.ts` (+ test), `NodoComponente.tsx`, `Panel.tsx`, `Paleta.tsx` and `Editor.tsx`.

- `bornesDe(def, c)`, `camposDe(def, c)`, `presets?`, `oculto?`.
- Tests: `borneParaDibujar` sends an end on a missing borne to "entrada", and `necesitaBorneEntrada` counts it.

### Task 3: Canvas view and interior of the caja

**Files:** Create `componentes/VistaCaja.tsx` and `DibujoCaja.tsx`. Modify `InteriorToma.tsx`, `index.ts` and the CSS.

- Plate with rocker keys and dots, plus the outlet module; a click toggles the module; "Tocar la carcasa" on each outlet.
- Interior: the back of the bastidor with each module's screws.

### Task 4: Browser check and final review
