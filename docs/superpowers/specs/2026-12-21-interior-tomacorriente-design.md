# Interior del tomacorriente: conexión detallada

Fecha: 2026-12-21 · Estado: aprobado en la conversación (enfoque y diseño); las decisiones marcadas *(mía)* quedan para revisar.

## Para qué

Hoy conectar es enganchar un cable a un borne ya rotulado (L, N, PE), y es difícil equivocarse. La idea es practicar el conexionado como en una obra: al llegar con un cable a un componente se abre su interior y hay que llevar cada conductor a su tornillo y ajustarlo. Si se conecta mal, la simulación muestra lo que pasaría de verdad: no funciona, salta una protección, se calienta y quema una conexión o hay un accidente.

Se empieza por el tomacorriente. Después siguen lámpara y llaves, y por último TM e ID.

## Objetivos

- El tomacorriente tiene en el lienzo un solo punto de entrada. Un cable que llega ahí queda **suelto** (sin conectar eléctricamente) hasta que se conecta por dentro.
- Ventana **"Interior del tomacorriente"**:
  - Se abre al soltar un cable sobre la toma o con doble clic sobre ella.
  - Muestra los tres tornillos y las puntas de los cables que llegan, cada una con su color y su origen.
  - Se lleva cada punta a un tornillo arrastrando, o con clic en la punta y clic en el tornillo, que es la alternativa accesible.
  - Se pueden poner dos cables en el mismo tornillo, sacar un cable y apretar o aflojar un tornillo.
- Consecuencias simuladas:
  - **Tornillo equivocado:** sale solo de la física actual. Fase con neutro produce un cortocircuito y fase en tierra hace disparar el ID.
  - **Tornillo flojo:** tiene resistencia de contacto, se calienta con la corriente y, si pasa un umbral, se **quema**. La conexión se abre y aparece el aviso "conexión quemada: riesgo de incendio".
  - **Carcasa con tensión:** el borne de tierra de la toma (la carcasa del artefacto) queda a más de 50 V respecto de tierra. Aparece un aviso en el nodo.
  - **Accidente:** botón "Tocar la carcasa". Mientras está tocada, una persona (1000 Ω) une la carcasa con tierra.
    - Se informa la corriente que pasa por la persona, con una gravedad según umbrales fisiológicos generales (no AEA).
    - Esa corriente no vuelve por el neutro, así que un ID sano dispara.
  - **Fase y neutro invertidos:** la toma funciona, pero aparece el aviso "polaridad invertida".
- Modo rápido: un interruptor de escena "Conexión detallada", prendido por defecto. Apagado, la toma muestra sus tres bornes rotulados como hoy.
- Compatibilidad: las escenas guardadas siguen andando sin cambios.

## No objetivos

- Interior de otros componentes (es la etapa siguiente).
- Pelado del cable, sección incorrecta en el borne, cables cruzados dentro de la caja.
- Reglas AEA (RNF-10 sigue vigente: textos propios).

## Anti-objetivos

- Que el modo detallado vuelva tediosa la práctica de circuitos. Por eso el modo rápido sigue existiendo.
- Que el editor deje de ser genérico. El interior lo dibuja el módulo; el editor solo pone la ventana y la lista de puntas.

## Enfoques considerados

1. **La punta del cable apunta al tornillo interno (elegido).** `ExtremoCable.borne` guarda el tornillo real (`L`, `N`, `PE`) o `"entrada"` si está suelto, y se agrega `flojo?: boolean`.
   - El motor ya entiende los bornes L/N/PE, y las escenas viejas quedan como "conectadas y firmes" sin migración.
   - En el lienzo, toda punta de un componente con interior se dibuja hacia su único punto de entrada.
2. **Tabla de conexiones interna en el componente** (`componente.interior[cableId] = tornillo`). Duplica información con el cable y obliga a migrar escenas. Descartado.
3. **El interior como una sub-escena con su propio grafo.** Es muy flexible para componentes futuros (por ejemplo, el cableado interno de un tablero), pero es mucho más trabajo del que pide la toma. Queda como posible evolución.

## Diseño

**Escena**
- `ExtremoCable` agrega `flojo?: boolean`. Si falta, el tornillo está firme.
- `borne: "entrada"` significa punta suelta.
- `config.conexionDetallada?: boolean`; si falta, vale `true`.
- La validación acepta `"entrada"` y `flojo`.

**Contrato de módulo**
- `DefinicionComponente.Interior?: ComponentType<InteriorProps>`.
- `InteriorProps` incluye:
  - `componente`;
  - `puntas`: `{ cableId, extremo, color, origen, borne, flojo }[]`;
  - el resultado de simulación;
  - `conectar(cableId, extremo, borne | "entrada")`;
  - `ajustar(cableId, extremo, flojo)`;
  - `accion`.
- Si un componente tiene `Interior` y la conexión detallada está activa, el editor muestra un único borne `entrada` y abre la ventana.

**Editor**
- Mapea los bornes internos a `entrada` para dibujar.
- Los cables con alguna punta suelta se dibujan punteados.
- La toma muestra la marca "n sin conectar".
- La ventana es modal: se cierra con Esc o con el botón Cerrar.
- Cada cambio pasa por deshacer y rehacer.

**Motor**
- Un cable con una punta en `"entrada"` no entra al circuito y su medida es "Sin conectar".
- Una punta floja agrega una resistencia de contacto en serie con el cable.
- El estado de la simulación guarda, por cada punta, la temperatura del contacto y si está quemado.
  - La temperatura sube con I²·R y se enfría con una constante de tiempo.
  - Al superar el umbral, el contacto se quema y la punta queda abierta hasta que se vuelva a conectar en la ventana, lo que la deja como nueva.
- La persona es una rama de 1000 Ω entre el PE de la toma y la referencia de tierra. El estado `tocando` es una acción de simulación: no se guarda en la escena.
- Avisos de la toma: carcasa con tensión, polaridad invertida, conexión quemada y descarga a la persona.

## Decisiones mías para revisar

- *(mía)* Los tornillos tienen las marcas que trae el aparato real: **L, N y ⏚**. El desafío es reconocer qué cable es cuál por su color y ajustar bien, no adivinar tornillos sin marcar.
- *(mía)* Al llevar una punta a un tornillo queda **floja**, y hay que hacer clic en el tornillo para apretarlo, como en la realidad. Una toma armada sin apretar los tornillos se termina quemando.
- *(mía)* Valores iniciales en `config.ts`:
  - resistencia de contacto flojo: 0,3 Ω;
  - modelo térmico: R_th 10 K/W, constante de tiempo 20 s, umbral de quemado +50 K, que con 1000 W quema en unos 35 s y con una lámpara de 60 W nunca;
  - carcasa peligrosa: más de 50 V;
  - persona: 1000 Ω.
- *(mía)* Gravedad de la descarga:
  - menos de 0,5 mA: no se siente;
  - de 0,5 a 10 mA: se siente;
  - de 10 a 30 mA: no puede soltarse;
  - más de 30 mA: riesgo de fibrilación.

  Son umbrales fisiológicos de divulgación general, con texto propio.

## Lo que queda para quien lo construya

El dibujo exacto del interior, los estilos, los textos de los avisos (en `textos.ts`) y cómo ordenar las pruebas, siempre que se cubra cada consecuencia con una prueba del motor.
