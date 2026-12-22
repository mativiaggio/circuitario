# Instalación completa: plan

> Se ejecuta en la sesión con superpowers:executing-plans.

**Goal:** tierra y medición, acometida, cargas y canalización sobre el simulador actual.
**Architecture:** el motor suma un nodo de tierra, cargas por tabla y conductos; el editor suma dos conceptos genéricos al contrato: `instrumentos` y `conducto`.
**Tech Stack:** TypeScript, React, React Flow 13, Vitest. Sin dependencias nuevas.
**Spec:** docs/superpowers/specs/2026-12-22-instalacion-completa-design.md

## Global Constraints
- Motor sin React ni DOM; editor sin nada de electricidad; textos en `src/textos.ts`, en rioplatense.
- Nada copiado de la AEA. Escenas viejas (versión 1, sin `conductos`) se abren igual.

## Review Focus
- Medir en un borne que después se borra: "—", sin romperse (tarea 1).
- Escena vieja sin `conductos`; caño a un componente inexistente: rechazo claro (tarea 4).
- Recorrido elegido que pierde un caño: vuelve al automático (tarea 4).
- Bomba apagada y prendida: arranca de nuevo (tarea 3).
- Cortocircuito aguas abajo: salta el termomagnético y no el fusible (tarea 2).

### Task 1: Tierra y medición
**Files:** `motor/{config,circuito,paso,tipos,medicion}.ts`, `motor/{tierra,medicion}.test.ts`, `catalogo.ts`, `modulos/tipos.ts`, `editor/Instrumento.tsx`, vistas e interior.
**Produces:** `CircuitoConstruido.tierra: number`; `medir(escena, estado, id, modo, puntas): Lectura`; `Modulo.instrumentos`.
- [ ] Pruebas: jabalina 5/10/40 con falla franca → tensión de contacto 220·Rj/(Rj+2) ±5 %; con ID salta; con TM C16 solo no salta al instante; multímetro 220 V, continuidad con y sin tensión, pinza, buscapolo, bornes de caja, borne borrado.
- [ ] Implementar, interfaz, confirmar.

### Task 2: Pilar
**Produces:** `EstadoElectrico.energias: Record<string, number>` (kWh).
- [ ] Pruebas: 1000 W una hora ≈ 1 kWh; selectividad; cortocircuito directo quema el fusible; reponer; PE sin jabalina no deriva.
- [ ] Implementar, vista, ocultar `red`, confirmar.

### Task 3: Cargas
**Produces:** `motor/cargas.ts` (`CARGAS`, `esCarga`, `resistenciaCarga`); `EstadoElectrico.{arranques,baterias}`.
- [ ] Pruebas: bomba con B10 y C10; rearranque; tensión baja; sobrecarga pava+termotanque+aire en C16; LED con 170 V; emergencia prende, se descarga y recarga.
- [ ] Implementar, vistas, confirmar.

### Task 4: Canalización
**Produces:** `Escena.conductos?: Conducto[]`, `Cable.ruta?: string[]`; `escena/rutas.ts` (`rutasDeCables`, `alternativas`, `largoConducto`); `ResultadoBase.conductos`.
- [ ] Pruebas: camino más corto, ruta elegida, `[]` por fuera, caño borrado, largo y caída, ocupación, serialización.
- [ ] Implementar, dibujo de caños y cables adentro, panel, caja de derivación, confirmar.

### Task 5: Verificación
- [ ] `npm test`, `npm run coverage`, `npm run build`, recorrido en la app, ERS y README al día.
