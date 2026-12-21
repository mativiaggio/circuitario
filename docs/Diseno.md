# Simulador de instalaciones eléctricas (Packet Tracer para electricidad) — Diseño

Fecha: 2026-12-21 · Estado: borrador para aprobación

## 1. Intención y por qué

Una app web para aprender electricidad domiciliaria practicando, sin comprar tableros, cables, tomas ni llaves. Es una herramienta de estudio personal que complementa cursos, en el espíritu de Packet Tracer: armás, conectás y ves si funciona. El primer usuario es el autor; después puede servirle a otras personas que estudian. No es un SaaS.

Hoy no existe nada equivalente para Argentina: las apps de simulación de cableado que se encontraron son móviles, en inglés y no se basan en la AEA 90364. (Búsqueda rápida, no exhaustiva.)

## 2. Objetivos

- Espacio de trabajo libre en 2D donde se arrastran componentes y se conectan bornes con cables.
- Lo armado se comporta como en la realidad: la lámpara prende, el termomagnético salta con sobrecarga o cortocircuito, el diferencial salta con una fuga a tierra. Un error de cableado se nota solo.
- Funciona en el navegador, sin instalar nada y sin cuenta.
- Arquitectura preparada para sumar otros módulos (gas, por ejemplo) reutilizando el editor.

## 3. No objetivos de la v1

- Corriente trifásica.
- Revisión completa contra la AEA (ver 6.4).
- 3D de cualquier tipo (decisión: todo 2D).
- Celulares y pantallas táctiles como objetivo de diseño.
- Cuentas de usuario, servidor, pagos.
- Ejercicios guiados (decisión: primero espacio libre; el modelo de datos no debe impedirlos más adelante).
- El módulo de gas.

## 4. Anti-objetivos (aunque "ande", sería un fracaso)

- Que la app muestre una lámpara prendida con un circuito que en la realidad no funcionaría, o al revés. La credibilidad del comportamiento es el producto.
- Que copie texto o tablas de la reglamentación AEA (ver 5).
- Que el editor quede atado a la electricidad y haya que reescribirlo para el gas.

## 5. Restricciones

- **Normativa:** la AEA 90364 es un documento con derechos de autor, que la AEA vende y cuya reproducción prohíbe. No se copia texto ni tablas. Las reglas se escriben con palabras propias, como datos, y citan la sección de origen. Confirmar con la AEA los límites de uso antes de publicar. (El autor del diseño no es abogado.)
- **Gráficos:** los componentes se construyen con HTML y CSS (cajas, bornes, interruptores y entradas de formulario estilizados), sin imágenes externas, así que no hay problemas de licencia de imágenes. Solo los cables son SVG, en una capa sobre el lienzo. Decisión del usuario: no dibujar SVG a mano.
- **Presupuesto:** sin costo de infraestructura. Debe poder alojarse como sitio estático.
- **Desarrollo:** el proyecto se construye con ayuda de IA y un solo desarrollador, así que el código debe ser simple y estar cubierto por pruebas.

## 6. Enfoques considerados

### 6.1 Motor de simulación (decidido: B)

- **A. Lógica de continuidad:** cada pieza tiene estado y la lámpara prende si hay camino cerrado. Rápido, pero no es física real; sobrecarga y cortocircuito son casos especiales, y no sirve de base para cálculos.
- **B. Solver eléctrico sencillo (ELEGIDO):** la instalación se trata como resistencias en corriente alterna a 220 V con fase, neutro y tierra como nodos, y se calculan tensiones y corrientes. Los errores de cableado aparecen solos y la base sirve para las reglas AEA posteriores.
- **C. Reutilizar un simulador existente (Falstad/CircuitJS):** descartado por licencia GPL y porque está pensado para electrónica.

### 6.2 Dimensión

- Elegido: **editor 2D**. Descartados: vista 3D de solo lectura y edición completa en 3D (costo alto, conectar bornes pequeños con cámara móvil es incómodo).

### 6.3 Plataforma

- Elegido: **web**. No requiere instalación, se comparte con un link. Una app de escritorio solo sumaría uso sin internet y se puede agregar luego envolviendo la web.

### 6.4 Reglas AEA en la v1

Decisión del diseño: la v1 no incluye revisión contra la AEA. El motor ya calcula corrientes y tensiones, por lo que las reglas se podrán sumar después como datos propios con cita de sección.

## 7. Diseño

### 7.1 Partes

1. **Núcleo del editor (genérico):** lienzo con zoom y desplazamiento, paleta, arrastrar y soltar, conexión de bornes con cables, selección, borrado, deshacer y rehacer, guardado. Los componentes son elementos HTML posicionados en el lienzo y los cables son una capa SVG encima. Propuesta del diseño: usar React Flow (MIT) para el lienzo, que ya resuelve zoom, arrastre y conexión entre bornes; la alternativa es construirlo a mano.
2. **Módulo de electricidad:** define los componentes (con sus SVG y sus bornes) y el motor de simulación.
3. **Contrato entre ambos:** un módulo declara sus tipos de componente (nombre, bornes, parámetros editables, dibujo) y una función `simular(escena) → resultado` que devuelve, por componente, el estado (prendido, disparado, corriente, tensión) y por cable la corriente. El editor solo dibuja ese resultado. Así el gas puede ser otro módulo.

La escena (componentes, posiciones, parámetros, cables) es un objeto de datos serializable a JSON, independiente de cómo se dibuje.

### 7.2 Componentes de la v1

| Componente | Bornes | Parámetros editables |
|---|---|---|
| Red monofásica 220 V, 50 Hz | fase, neutro, tierra | ninguno |
| Termomagnético | entrada y salida (fase y neutro) | corriente nominal (10, 16, 20 A), curva |
| Diferencial | entrada y salida (fase y neutro) | sensibilidad 30 mA |
| Lámpara | dos bornes | potencia |
| Llave de un punto | dos bornes | estado (abierta o cerrada) |
| Llave combinación | común y dos vías | posición |
| Toma con artefacto | fase, neutro, tierra | potencia del artefacto, fuga opcional a tierra |
| Cable | une dos bornes | color y sección |

Los colores de cable pueden ser solo informativos en la v1; el motor no los usa.

### 7.3 Motor eléctrico

- Cada borne conectado es un nodo. Los cables son resistencias pequeñas calculadas según sección y largo (el largo se estima por la longitud dibujada con una escala fija y editable). Las llaves cerradas son resistencias muy bajas y las abiertas son circuito abierto.
- Las cargas (lámpara, artefacto) son resistencias equivalentes calculadas desde la potencia a 220 V.
- Se trabaja con valores eficaces (RMS), como si fuera corriente continua equivalente. No se simula fase ni armónicos.
- La red incluye una impedancia de fuente pequeña pero no nula, para que un cortocircuito dé una corriente alta finita y no un error numérico.
- El sistema se resuelve con el método de nodos (análisis nodal modificado). Si el sistema es singular o hay nodos flotantes, se tratan como sin tensión y no como error.
- **Termomagnético:** salta según una curva simplificada de tiempo y corriente. Por debajo de la nominal no salta; en sobrecarga moderada salta tras un tiempo; en cortocircuito salta de inmediato. Se simula en pasos de tiempo para que la demora se vea.
- **Diferencial:** salta si la diferencia entre la corriente de fase y la de neutro supera su sensibilidad, que ocurre con fugas a tierra.
- Cuando algo salta, se reevalúa el circuito y se muestra el estado. Rearmar es una acción del usuario.

### 7.4 Interfaz

```
[Paleta]        [Área de trabajo]                [Panel]
 termomagnético  red → tablero → circuitos       Estado de cada componente
 diferencial     [llave]──[lámpara]               (corriente, tensión, disparos)
 toma, llave...  cables entre bornes
```

Interacción: arrastrar desde la paleta, conectar de borne a borne, clic en una llave para accionarla, clic en un termomagnético o diferencial disparado para rearmarlo, panel con los parámetros del componente seleccionado.

### 7.5 Decisiones técnicas (calls del diseño, no acordadas con el usuario)

- TypeScript con Vite. Interfaz con React, componentes en HTML y CSS, cables en SVG, y React Flow para el lienzo (call del diseño, ver 7.1). Motor como módulo de TypeScript puro, sin dependencias de la interfaz, probado con pruebas unitarias.
- Guardado en el navegador (localStorage) y exportar e importar archivo JSON.
- Sitio estático.

## 8. Criterios de éxito (cada uno es una prueba automática)

1. Red, termomagnético, llave y lámpara: con la llave cerrada la lámpara prende; abierta, no.
2. Llave combinación: dos llaves combinación controlan una lámpara desde dos lugares, con las cuatro combinaciones de posición correctas.
3. Sobrecarga: artefactos cuya suma de corriente supera la nominal hacen saltar el termomagnético después de una demora.
4. Cortocircuito: fase unida a neutro hace saltar el termomagnético de inmediato.
5. Fuga a tierra de más de 30 mA hace saltar el diferencial; una menor, no.
6. Lámpara conectada a un solo borne o sin retorno no prende.
7. Guardar y recargar devuelve exactamente la misma escena.

## 9. Pendiente para quien construya

- Valores exactos de la curva del termomagnético (se pueden aproximar con una curva genérica).
- Escala de largo de cables y resistencia por sección (valores físicos estándar del cobre).
- Aspecto visual de los componentes en CSS (simples, esquemáticos, con bornes bien visibles).
- Detalles de interacción (atajos, cómo se enrutan visualmente los cables).

## 10. Notas

- Las reglas AEA y el origen de los símbolos quedan para una etapa posterior; no bloquean la v1.
- El diseño no define ejercicios guiados, pero la escena serializable permite agregarlos como "escena inicial más criterio de aprobación".
