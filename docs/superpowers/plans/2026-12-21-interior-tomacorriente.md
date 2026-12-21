# Interior del tomacorriente: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** que conectar un cable a la toma sea una tarea en sí misma. Al llegar con un cable se abre el interior de la toma, cada punta se lleva a su tornillo y se ajusta. Los errores tienen consecuencias simuladas.

**Arquitectura:**
- La punta del cable guarda el tornillo real (`L`, `N`, `PE`) o `"entrada"` si está suelta, más `flojo?`.
- El motor ya ignora bornes desconocidos. Se agregan contactos flojos con modelo térmico, la persona que toca la carcasa y avisos.
- El editor sigue siendo genérico: si una definición trae `Interior` y la escena tiene la conexión detallada activa, el editor dibuja un único borne `entrada` y abre una ventana que aloja el `Interior` del módulo.

**Tecnología:** React 19, TypeScript estricto, @xyflow/react v13 y Vitest.

**Diseño:** `docs/superpowers/specs/2026-12-21-interior-tomacorriente-design.md`. Quien ejecute el plan lee el diseño y este plan.

**Antes de la tarea 1:** hay cambios anteriores sin commit (colores de cable, descripciones, puentes, empalme y barra fija). Preguntarle al usuario si se commitean antes de empezar; los commits de cada tarea no deben mezclarlos sin su permiso.

## Restricciones globales

- Leer `docs/ERS.md` y `CLAUDE.md` antes de empezar.
- Todo texto de interfaz va en `src/textos.ts`, en español rioplatense.
- No copiar texto ni tablas de la AEA 90364 (RNF-10).
- El motor en `src/modulos/electricidad/motor/` sigue sin React ni DOM; `independencia.test.ts` lo verifica (RNF-06).
- El editor (`src/editor/`) solo conoce `src/modulos/tipos.ts`: nada de "toma" ni "L/N/PE" en el editor.
- React Flow v13: los cambios se aplican con `changes.applyTo(nodes)` y no existe la prop `colorMode`.
- Valores del diseño, en `motor/config.ts`:

  | Clave | Valor |
  |---|---|
  | `resistenciaContactoFlojo` | 0.3 Ω |
  | `contactoRth` | 10 K/W |
  | `contactoTau` | 20 s |
  | `contactoUmbralQuemado` | 50 K |
  | `tensionCarcasaPeligrosa` | 50 V |
  | `resistenciaPersona` | 1000 Ω |

- Gravedad de la descarga, según la corriente por la persona:

  | Corriente | Gravedad |
  |---|---|
  | menos de 0,5 mA | `imperceptible` |
  | de 0,5 a 10 mA | `perceptible` |
  | de 10 a 30 mA | `noPuedeSoltarse` |
  | 30 mA o más | `fibrilacion` |

- Tornillos del interior de la toma: `L`, `N` y `PE`, mostrado como "⏚".
- Una punta recién puesta en un tornillo queda `flojo: true`; un clic en el tornillo la ajusta.
- Las escenas viejas (sin `flojo` ni `conexionDetallada`) cargan igual: las puntas quedan firmes y la conexión detallada, activa.

## Puntos a vigilar en la revisión

1. **Deshacer con la ventana abierta:** la ventana refleja el estado deshecho. Se deriva de la escena y no tiene copia local (prueba en la tarea 4).
2. **Borrar el cable o la toma con la ventana abierta:**
   - Si se borra un cable, la lista de puntas se actualiza.
   - Si se borra la toma, la ventana se cierra sin error (tareas 4 y 5).
3. **Apagar la conexión detallada con puntas sueltas:** esos cables se siguen dibujando hacia un borne `entrada` visible (tarea 4).
4. **Contacto quemado que se vuelve a conectar:** al cambiar el tornillo o el ajuste, el contacto vuelve a estar como nuevo (tarea 2).
5. **Escena vieja importada:** CA-01 a CA-11 siguen pasando sin tocar las escenas (tareas 1 y 2).

---

### Tarea 1: Escena: puntas sueltas, flojas y conexión detallada

**Archivos:**
- Modificar: `src/escena/tipos.ts`, `src/escena/serializacion.ts`
- Prueba: `src/escena/serializacion.test.ts`

**Interfaces:**
- Produce:
  - `ExtremoCable { componenteId: string; borne: string; flojo?: boolean }`
  - `BORNE_ENTRADA = "entrada"`, exportado de `escena/tipos.ts`
  - `Escena["config"]` pasa a ser `{ escalaMetrosPorPx: number; conexionDetallada?: boolean }`
  - `conexionDetallada(escena: Escena): boolean`, que devuelve `config.conexionDetallada ?? true`

- [ ] **Paso 1: escribir las pruebas que fallan** en `serializacion.test.ts`:
  - `"conserva flojo y puntas en entrada"`: una escena con `desde: { componenteId, borne: "entrada" }` y `hasta: { ..., borne: "L", flojo: true }` vuelve igual después de `deserializar(serializar(e))`.
  - `"rechaza flojo no booleano"`: `flojo: "si"` da `ok: false`.
  - `"conexionDetallada falta → true; false se conserva"`.
  - `"rechaza conexionDetallada no booleana"`.
- [ ] **Paso 2:** correr `npx vitest run src/escena`. Se espera que las cuatro pruebas nuevas FALLEN.
- [ ] **Paso 3:** implementar.
  - `validarExtremo` copia `flojo` solo si es `true` y rechaza si está presente y no es booleano.
  - `validarEscena` valida `conexionDetallada` opcional.
  - Agregar `BORNE_ENTRADA` y `conexionDetallada()`.
- [ ] **Paso 4:** correr `npx vitest run`. Se espera que pase todo, incluido CA-11.
- [ ] **Paso 5:** commit "Escena: puntas sueltas y flojas, conexión detallada".

### Tarea 2: Motor: cables sueltos y contactos flojos que se queman

**Archivos:**
- Crear: `src/modulos/electricidad/motor/contactos.ts` y `contactos.test.ts`
- Modificar: `motor/config.ts`, `motor/tipos.ts`, `motor/circuito.ts`, `motor/paso.ts`, `src/textos.ts`
- Prueba: `motor/aceptacion.test.ts`, con un `describe("Conexión detallada")`

**Interfaces:**
- Consume: `ExtremoCable.flojo` y `BORNE_ENTRADA` (tarea 1).
- Produce:
  - `EstadoContacto { temperatura: number; quemado: boolean; firma: string }`
  - `EstadoElectrico` agrega `contactos: Record<string, EstadoContacto>`; `estadoInicial` lo crea vacío.
  - En `contactos.ts`:
    - `claveContacto(cableId: string, extremo: "desde" | "hasta"): string`, que devuelve `` `${cableId}:${extremo}` ``
    - `firmaContacto(e: ExtremoCable): string`, que devuelve `` `${e.borne}|${e.flojo ? 1 : 0}` ``
    - `actualizarContacto(previo: EstadoContacto | undefined, firma: string, corriente: number, flojo: boolean, dt: number): EstadoContacto`
  - `ResultadoComponente` y `ResultadoCable` agregan `avisos?: string[]`.
  - `ResultadoBase` (contrato, `modulos/tipos.ts`) agrega `avisos?: string[]` en componentes y cables.

- [ ] **Paso 1: escribir las pruebas que fallan.**

  En `contactos.test.ts`:
  ```ts
  it("firme: no se calienta", () => {
    expect(actualizarContacto(undefined, "L|0", 10, false, 1).temperatura).toBe(0);
  });
  it("flojo con 4,5 A se quema entre 25 y 45 s", () => {
    let c; let t = 0;
    while (!c?.quemado && t < 120) { c = actualizarContacto(c, "L|1", 4.5, true, 0.1); t += 0.1; }
    expect(t).toBeGreaterThan(25); expect(t).toBeLessThan(45);
  });
  it("flojo con 0,27 A no se quema en 10 min", () => { /* 6000 pasos, quemado false */ });
  it("cambiar la firma lo deja como nuevo", () => {
    const quemado = { temperatura: 60, quemado: true, firma: "L|1" };
    expect(actualizarContacto(quemado, "L|0", 0, false, 0.1)).toEqual({ temperatura: 0, quemado: false, firma: "L|0" });
  });
  ```

  En `aceptacion.test.ts`, todas con red, TM, toma de 1000 W y cables a los bornes de la toma:
  - `"punta en entrada: la toma no recibe tensión y el cable mide 'Sin conectar'"`
  - `"punta floja: funciona, pero la conexión se quema y la toma queda sin tensión"`. Usar `Simulacion.correr(60)`. Se espera `componentes[toma].avisos` que contenga `T.electricidad.avisos.conexionQuemada` y una tensión menor que 1 V.
  - `"escena vieja sin flojo: CA existentes sin cambios"`, cubierto por la suite actual.
- [ ] **Paso 2:** correr `npx vitest run src/modulos`. Se espera que las pruebas nuevas FALLEN.
- [ ] **Paso 3:** implementar.
  - `actualizarContacto`:
    - si la firma difiere de la previa, partir de `{ temperatura: 0, quemado: false }`;
    - si está quemado, sigue quemado;
    - si no, `T += (I²·R·Rth − T)·dt/τ` con `R = flojo ? resistenciaContactoFlojo : 0` y se quema cuando `T ≥ umbral`.
  - `circuito.ts`: un cable con alguna punta quemada (según el estado) no entra; una punta floja suma `resistenciaContactoFlojo` a la rama del cable.
  - `paso.ts`:
    - actualizar `contactos` solo en la iteración 0 con `dt > 0`, igual que el TM;
    - los cables sin rama reciben `medidas: [{ etiqueta: Estado, valor: T.electricidad.sinConectar }]` y `activo: false`;
    - el aviso `conexionQuemada` va en el componente cuya punta se quemó.
  - Agregar los textos `T.electricidad.sinConectar` y `T.electricidad.avisos.conexionQuemada`.
- [ ] **Paso 4:** correr `npx vitest run`. Se espera que pase todo y que la cobertura del motor siga ≥ 90 % (`npm run coverage`).
- [ ] **Paso 5:** commit "Motor: cables sueltos y contactos flojos que se queman".

### Tarea 3: Motor: persona que toca, carcasa con tensión y polaridad invertida

**Archivos:**
- Modificar: `motor/config.ts`, `motor/tipos.ts`, `motor/circuito.ts`, `motor/paso.ts`, `src/textos.ts`
- Crear: `motor/descarga.ts` y `descarga.test.ts`
- Prueba: `motor/aceptacion.test.ts`

**Interfaces:**
- Consume: el estado y los avisos de la tarea 2.
- Produce:
  - `EstadoElectrico` agrega `tocando: Record<string, boolean>`.
  - `accion(estado, id, "tocar" | "soltar")` alterna `tocando[id]`.
  - `gravedadDescarga(corrienteA: number): "imperceptible" | "perceptible" | "noPuedeSoltarse" | "fibrilacion"`, en `descarga.ts`.
  - `ResultadoComponente` agrega `corrientePersona?: number` y `tocando?: boolean`.

- [ ] **Paso 1: escribir las pruebas que fallan.**

  En `descarga.test.ts`, los cuatro bordes: `0.0004 → imperceptible`, `0.005 → perceptible`, `0.02 → noPuedeSoltarse`, `0.03 → fibrilacion`.

  En `aceptacion.test.ts`:
  - `"fase en el tornillo PE, sin ID, tocando: carcasa con tensión y descarga de fibrilación"`. Se espera el aviso `carcasaConTension` y que `gravedadDescarga(corrientePersona) === "fibrilacion"`.
  - `"mismo caso con ID: el ID dispara por fuga a tierra"`.
  - `"PE de la toma sin conectar y fuga de 10 mA, tocando: la persona recibe la fuga"` (`corrientePersona > 0.005`).
  - `"toma bien conectada, tocando: corrientePersona < 0.0005"`.
  - `"L y N invertidos: funciona (potencia > 900 W) con el aviso polaridadInvertida"`.
  - `"fase y neutro en el mismo tornillo: el TM dispara por cortocircuito"`.
- [ ] **Paso 2:** correr `npx vitest run src/modulos`. Se espera que las pruebas nuevas FALLEN.
- [ ] **Paso 3:** implementar.
  - Persona: una rama `resistenciaPersona` entre el nodo `PE` de la toma y el nodo 0, con etiqueta `parte("persona")`, solo si `tocando[id]`.
  - Avisos de la toma:
    - `carcasaConTension` si `|V(PE)| > tensionCarcasaPeligrosa`;
    - `polaridadInvertida` si `|V(N)| > 50` y `|V(L)| < 50`.
  - La medida "Corriente por la persona" va con su gravedad en texto.
  - Agregar en `T` los textos `avisos.carcasaConTension`, `avisos.polaridadInvertida`, `gravedades.*`, `tocarCarcasa` y `soltarCarcasa`.
- [ ] **Paso 4:** correr `npx vitest run`. Se espera que pase todo, incluida `independencia.test.ts`.
- [ ] **Paso 5:** commit "Motor: persona, carcasa con tensión y polaridad invertida".

### Tarea 4: Contrato y funciones puras de la conexión detallada

**Archivos:**
- Modificar: `src/modulos/tipos.ts`
- Crear: `src/editor/conexionDetallada.ts` y `conexionDetallada.test.ts`

**Interfaces:**
- Produce, en `modulos/tipos.ts`:
  - `PuntaCable { cableId: string; extremo: "desde" | "hasta"; color: ColorCable; origen: string; borne: string; flojo: boolean }`. `origen` es el texto "Termomagnético · L".
  - `InteriorProps<RC> { componente; puntas: PuntaCable[]; resultado; conectar(cableId, extremo, borne: string): void; ajustar(cableId, extremo, flojo: boolean): void; accion(nombre: string): void }`
  - `DefinicionComponente.Interior?: ComponentType<InteriorProps<RC>>`
- Produce, en `editor/conexionDetallada.ts`:
  - `usaInterior(def: DefinicionComponente | undefined, escena: Escena): boolean`
  - `borneParaDibujar(def, escena, borne: string): string`. Devuelve `"entrada"` si `usaInterior`; si no, el borne tal cual.
  - `necesitaBorneEntrada(escena, componenteId): boolean`. Es verdadero si alguna punta de ese componente está en `"entrada"`; cubre el modo rápido con puntas sueltas.
  - `puntasDe(escena, componenteId, definiciones): PuntaCable[]`. Un puente aporta dos puntas.
  - `conectarPunta(escena, cableId, extremo, borne): Escena`. Si el borne no es `"entrada"`, la punta queda `flojo: true`; si es `"entrada"`, se borra `flojo`.
  - `ajustarPunta(escena, cableId, extremo, flojo): Escena`
  - `contarSueltas(escena, componenteId): number`

- [ ] **Paso 1: escribir las pruebas que fallan** en `conexionDetallada.test.ts`, con una definición falsa con `Interior` y otra sin él:
  - `usaInterior`: es falso si `conexionDetallada: false` y verdadero si falta el campo.
  - `borneParaDibujar(defConInterior, e, "L") === "entrada"`; con una definición sin `Interior` devuelve `"L"`.
  - `conectarPunta(e, "c1", "hasta", "N")` deja `hasta.borne === "N"` y `hasta.flojo === true`, sin mutar `e`.
  - `conectarPunta(..., "entrada")` borra `flojo`.
  - `puntasDe` sobre un puente devuelve 2 puntas; si después de borrar un cable se vuelve a llamar con la escena nueva, la lista ya no lo incluye (punto 2 de la revisión).
  - `necesitaBorneEntrada` es verdadero con una punta suelta y la conexión detallada apagada (punto 3).
  - `contarSueltas` cuenta 2 con dos puntas en `"entrada"`.
- [ ] **Paso 2:** correr `npx vitest run src/editor`. Se espera FAIL porque el módulo no existe.
- [ ] **Paso 3:** implementar las funciones como funciones puras sobre `Escena`.
- [ ] **Paso 4:** correr `npx vitest run`. Se espera PASS, y `npx tsc -b` sin errores.
- [ ] **Paso 5:** commit "Editor: contrato de interior y funciones de conexión detallada".

### Tarea 5: Editor: borne de entrada, ventana del interior e interruptor de modo

**Archivos:**
- Crear: `src/editor/VentanaInterior.tsx`
- Modificar: `src/editor/NodoComponente.tsx`, `src/editor/Editor.tsx`, `src/editor/CableEdge.tsx`, `src/editor/Panel.tsx`, `src/editor/editor.css`, `src/textos.ts`

**Interfaces:**
- Consume: todo lo de la tarea 4 y `avisos` (tarea 2).
- Produce: `VentanaInterior({ componenteId, alCerrar })`. Lee la escena y el resultado por contexto y se cierra sola si el componente ya no existe.

- [ ] **Paso 1:** `NodoComponente`.
  - Si `usaInterior`, renderiza un único `Handle id="entrada"` arriba y centrado. Si no, los bornes de siempre, más `entrada` cuando `necesitaBorneEntrada`.
  - Muestra la insignia `T.editor.sinConectar(n)` si `contarSueltas > 0`.
  - Muestra los `avisos` del resultado en una franja roja bajo el título.
- [ ] **Paso 2:** `Editor`.
  - Las aristas usan `borneParaDibujar` para `sourceHandle` y `targetHandle`.
  - En `onConnect`, si alguno de los dos componentes `usaInterior`, guarda la punta como `"entrada"` y abre la ventana de ese componente (el de destino si los dos tienen interior).
  - `onNodeDoubleClick` abre la ventana si `usaInterior`.
  - Agregar en la barra la casilla "Conexión detallada", que pasa por `aplicar` (se puede deshacer).
  - Los cambios de la ventana van por `aplicar(conectarPunta(...))` y `aplicar(ajustarPunta(...))`.
- [ ] **Paso 3:** `CableEdge`.
  - Si alguna punta está en `"entrada"`, el cable se dibuja con `strokeDasharray="4 4"` y opacidad 0,7.
  - Si la arista se dibuja hacia `entrada` en ambos extremos del mismo nodo, usa el lazo de puente que ya existe.
- [ ] **Paso 4:** `VentanaInterior`.
  - Es un `<div role="dialog" aria-modal="true">` con un título "Interior de {nombre}" y aloja `def.Interior`.
  - Se cierra con el botón Cerrar o con Esc, y devuelve el foco al lienzo.
  - Los atajos de deshacer y rehacer siguen funcionando.
- [ ] **Paso 5:** `Panel` lista los `avisos` del componente o del cable seleccionado.
- [ ] **Paso 6:** correr `npx tsc -b && npx vitest run`. Se espera PASS.
- [ ] **Paso 7:** commit "Editor: ventana de interior y conexión detallada".

### Tarea 6: Interior de la toma y botón para tocar la carcasa

**Archivos:**
- Crear: `src/modulos/electricidad/componentes/InteriorToma.tsx` e `interior.css`
- Modificar: `componentes/vistas.tsx` (toma), `src/modulos/electricidad/index.ts`, `src/textos.ts`

**Interfaces:**
- Consume: `InteriorProps` (tarea 4), `accion("tocar" | "soltar")` y `tocando` (tarea 3).
- Produce: `INTERIORES: Partial<Record<TipoElectrico, ComponentType<InteriorProps>>>`. `index.ts` lo pone en `Interior` de cada definición.

- [ ] **Paso 1:** `InteriorToma`.
  - Dibuja la cara trasera de la toma con tres tornillos rotulados `L`, `N` y `⏚`, puestos como en un tomacorriente de tres patas planas.
  - A un costado van las puntas que entran, cada una con la muestra de color y su `origen`.
  - Para conectar: arrastrar la punta al tornillo, o clic en la punta y clic en el tornillo. Un tornillo con punta floja se ve abierto; el clic lo ajusta con `ajustar(..., false)`, y otro clic lo afloja.
  - "Sacar" devuelve la punta a `"entrada"`.
  - Abajo se ven las medidas y los avisos de la toma en vivo.
- [ ] **Paso 2:** en la vista de la toma en el lienzo, agregar el botón "Tocar la carcasa" (o "Soltar"), con clase `nodrag`, que llama a `accion`.
- [ ] **Paso 3:** registrar `Interior` en `index.ts` y correr `npx tsc -b && npx vitest run`. Se espera PASS.
- [ ] **Paso 4: prueba en el navegador** (`npm run dev`, panel del navegador). Cada caso tiene que dar el resultado indicado:
  1. Tender red → TM → toma: la ventana se abre sola y los cables quedan punteados con "3 sin conectar".
  2. Conectar las tres puntas bien sin ajustar: la toma funciona y, a velocidad ×20, aparece "conexión quemada".
  3. Rearmar todo ajustado: funciona sin avisos y Ctrl+Z deshace el último ajuste con la ventana abierta.
  4. Fase al tornillo ⏚ sin ID y "Tocar la carcasa": aparecen "carcasa con tensión" y la descarga grave. Con ID antes del TM, el ID dispara.
  5. L y N invertidos: funciona con "polaridad invertida".
  6. Apagar "Conexión detallada": la toma muestra L, N y PE, y los cables quedan en su lugar.
  7. Importar una escena exportada antes de este cambio: anda igual.
- [ ] **Paso 5:** commit "Interior del tomacorriente".

### Tarea 7: Cierre

- [ ] **Paso 1:** correr `npm run build && npx vitest run && npm run coverage`. Se espera que el build termine sin errores, que pase todo y que el motor tenga ≥ 90 % de cobertura.
- [ ] **Paso 2:** actualizar `README.md` con un párrafo sobre la conexión detallada y el modo rápido.
- [ ] **Paso 3:** commit "Documentación: conexión detallada".
