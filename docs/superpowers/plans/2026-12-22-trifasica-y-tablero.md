# Trifásica y aparatos de tablero: plan

> Se ejecuta en la sesión con superpowers:executing-plans.

**Goal:** red trifásica real y seis aparatos de tablero nuevos, sin cambiar los números de las escenas monofásicas.
**Architecture:** el solver resuelve parte real e imaginaria con la misma matriz; `fasores.ts` da el valor eficaz. Los aparatos nuevos son tipos del catálogo que el tablero expande como los de siempre. La sobretensión vive en `sobretension.ts`.
**Tech Stack:** TypeScript, React, React Flow 13, Vitest. Sin dependencias nuevas.
**Spec:** docs/superpowers/specs/2026-12-22-trifasica-y-tablero-design.md

## Global Constraints
- Motor sin React ni DOM; textos en `src/textos.ts`, en rioplatense; nada copiado de la AEA.
- Escenas viejas (pilar sin `suministro`) se abren y calculan igual.

## Review Focus
- Pasar de trifásico a monofásico con cables en L2 y L3: quedan sueltos, sin romper nada (tarea 2).
- Contactor que corta su propia bobina: vibra, sin error ni bloqueo (tarea 3).
- Descargador sin jabalina: no protege (tarea 4).
- Cambiar un aparato quemado por otro tipo en el mismo lugar: arranca sano (tarea 4).
- Corte de luz con el automático de escalera contando: no vuelve a prender solo (tarea 3).

### Task 1: Fasores
**Files:** `motor/{fasores,solver,paso,medicion,protecciones}.ts`, `motor/trifasica.test.ts`.
**Produces:** `Fasor {re, im}`, `eficaz(f)`, `sumar(...f)`, `potenciaActiva(v, i)`; `Solucion.{tensionesIm, corrientesFuentesIm}`; `FuenteTension.vi?`.
- [ ] Pruebas: dos fuentes a 120° dan 381 V entre fases; sin `vi`, la parte imaginaria es 0. Pasan las 231 pruebas previas sin tocarlas.

### Task 2: Pilar trifásico, neutro cortado, calefactor
**Files:** `motor/{circuito,paso,sobretension,config,tipos}.ts`, `catalogo.ts`, `textos.ts`.
**Produces:** protecciones por fase con id `pilar`, `pilar/L2`, `pilar/L3`; acciones `rearmar@L2`, `reponer`; `EstadoElectrico.{sobretensiones, quemados}`.
- [ ] Pruebas: 220/381 V; neutro 0 A balanceado e I desbalanceado; un fusible no afecta a los otros; neutro cortado quema la fase menos cargada; 255 V no quema; medidor suma tres fases.

### Task 3: Termomagnéticos, contactor, automático de escalera
**Produces:** tipos `termomagnetico1p`, `termomagnetico4p`, `contactor`, `automaticoEscalera`; `EstadoElectrico.{contactores, temporizadores}`.
- [ ] Pruebas: monopolar deja el neutro; tetrapolar abre los cuatro; contactor por tecla, autorretención y auto-corte; escalera dura lo configurado, se reinicia al pulsar y se cancela sin alimentación.

### Task 4: Medidor de riel, descargador, rayo
**Produces:** tipos `medidorRiel`, `descargador`; acciones `cero`, `rayo`, `cambiarCartucho`; `EstadoElectrico.{rayoPendiente, rayos, descargas}`.
- [ ] Pruebas: mide solo su circuito y vuelve a cero; rayo con y sin descargador, sin tierra, otra fase, agotado y cambiado, artefacto apagado.

### Task 5: Interfaz
**Files:** `componentes/{VistasInstalacion,VistasRiel,DibujoFrentes,DibujoModular,DibujoTablero,VistaTablero,InteriorToma,vistas}.tsx`, CSS.
- [ ] Vista, configuración e interior de cada aparato; pilar trifásico; aparato quemado con botón para cambiarlo.

### Task 6: Verificación
- [ ] `npm test`, `npm run coverage`, `npm run build`, recorrido en la app, README.
