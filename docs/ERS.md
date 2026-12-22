# ERS — Simulador de instalaciones eléctricas domiciliarias

**Especificación de Requerimientos de Software**
Versión 1.1 · 2026-12-22 (suma la red trifásica, más aparatos de tablero y la revisión reglamentaria) · Basada en `Diseno-simulador-electricidad.md`

> **Cómo usar este documento con Claude:** guardalo en el repositorio como `docs/ERS.md` y pedile a Claude que lo lea antes de cada tarea. Cada requerimiento tiene un ID (`RF-xx`, `RNF-xx`, `CA-xx`) para poder pedir trabajo puntual ("implementá RF-20 a RF-24 con sus pruebas"). La sección 9 propone el orden de construcción.

---

## 1. Introducción

### 1.1 Propósito
Definir qué debe hacer la versión 1 (v1) de una aplicación web para practicar instalaciones eléctricas domiciliarias sin materiales físicos, al estilo de Cisco Packet Tracer: el usuario arma un circuito con componentes, los conecta con cables y ve si funciona.

### 1.2 Alcance
La v1 es un **espacio de trabajo libre en 2D**, monofásico o trifásico, que corre en el navegador, sin servidor ni cuentas. Simula el comportamiento eléctrico real de lo armado (lámparas que prenden, termomagnéticos y diferenciales que disparan). Revisa lo dibujado contra la AEA 90364-7-770. No incluye ejercicios guiados, 3D, motores trifásicos ni otros módulos (gas).

### 1.3 Definiciones

| Término | Significado |
|---|---|
| Escena | Todo lo que hay en el área de trabajo: componentes, posiciones, parámetros y cables. Es un objeto JSON. |
| Componente | Pieza que se coloca en el área de trabajo (lámpara, llave, termomagnético, etc.). |
| Borne | Punto de conexión de un componente. Un cable une dos bornes. |
| Nodo | Conjunto de bornes unidos eléctricamente. Es la unidad del motor eléctrico. |
| Motor | Módulo que calcula tensiones, corrientes y disparos a partir de la escena. |
| Módulo | Paquete que define un tipo de instalación (electricidad en la v1; gas a futuro): sus componentes y su motor. |
| Termomagnético (TM) | Interruptor que corta por sobrecarga (térmico) y por cortocircuito (magnético). |
| Diferencial (ID) | Interruptor que corta cuando la corriente de fase y la de neutro difieren (fuga a tierra). |
| In | Corriente nominal de un termomagnético. |
| MNA | Análisis nodal modificado: método estándar para resolver circuitos. |

### 1.4 Referencias
- Reglamentación AEA 90364 (Asociación Electrotécnica Argentina). **Restricción:** no se copia su texto ni sus tablas (ver RNF-10). La revisión (3.8) usa la parte 7-770, edición 2017.
- React Flow (`@xyflow/react`), licencia MIT.

---

## 2. Descripción general

### 2.1 Perspectiva del producto
Aplicación web estática (HTML, CSS, JS) que se puede alojar gratis. Tiene tres partes independientes:

```
┌────────────────────────────┐
│ Editor (genérico)          │  lienzo, paleta, cables, deshacer, guardado
└──────────┬─────────────────┘
           │ contrato de módulo (sección 5)
┌──────────▼─────────────────┐
│ Módulo electricidad        │  definición de componentes + vistas CSS
│   └── Motor eléctrico      │  TypeScript puro, sin React, con pruebas
└────────────────────────────┘
```

El editor no sabe nada de electricidad. El motor no sabe nada de React.

### 2.2 Funciones principales
1. Colocar componentes desde una paleta en el área de trabajo.
2. Conectar bornes con cables.
3. Accionar llaves y rearmar protecciones.
4. Ver en tiempo real qué prende, qué dispara y qué corriente circula.
5. Guardar, cargar, exportar e importar la escena.
6. Revisar la instalación contra la reglamentación y ver qué corregir.

### 2.3 Usuarios
Personas que estudian electricidad domiciliaria, solas o como complemento de un curso, con conocimiento básico de computación. Primer usuario: el autor del proyecto. Uso en computadora de escritorio o notebook, con mouse.

### 2.4 Restricciones
- Todo 2D. Componentes construidos con HTML y CSS; solo los cables son SVG. Sin imágenes externas.
- Sin servidor, sin base de datos, sin cuentas.
- Idioma de la interfaz: español (Argentina).
- Desarrollo con asistencia de IA y un solo desarrollador: código simple y cubierto por pruebas.

### 2.5 Suposiciones
- Red monofásica de 220 V o trifásica de 3×380/220 V, 50 Hz, esquema con neutro puesto a tierra en el transformador y jabalina local (TT).
- Se trabaja con valores eficaces y cargas resistivas. El único desfasaje es el de 120° entre las fases de la red: no se simulan cargas inductivas ni armónicos.

---

## 3. Requerimientos funcionales

### 3.1 Área de trabajo

| ID | Requerimiento |
|---|---|
| RF-01 | La pantalla tiene tres zonas: paleta (izquierda), área de trabajo (centro) y panel de propiedades y estado (derecha). En tablet y celular la paleta y el panel se abren por encima del área de trabajo, de a uno por vez. |
| RF-02 | El área de trabajo permite desplazarse (arrastrar el fondo) y hacer zoom (rueda del mouse o dos dedos), con botón para ajustar la vista al contenido. |
| RF-03 | El usuario agrega un componente arrastrándolo desde la paleta al área de trabajo, o tocándolo en la paleta. |
| RF-04 | El usuario mueve un componente arrastrándolo; los cables conectados lo siguen. |
| RF-05 | El usuario selecciona un componente o cable con un clic. La selección se ve resaltada. |
| RF-06 | La tecla Supr (o Delete) y el botón Borrar del panel borran lo seleccionado. Borrar un componente borra sus cables. |
| RF-07 | Deshacer (Ctrl+Z) y rehacer (Ctrl+Y y Ctrl+Shift+Z) cubren agregar, mover, borrar, conectar y cambiar parámetros. Mínimo 50 pasos. |
| RF-08 | Botón "Nueva escena" que vacía el área de trabajo, con confirmación si hay cambios sin guardar. |

### 3.2 Cables

| ID | Requerimiento |
|---|---|
| RF-10 | El usuario crea un cable arrastrando desde un borne hasta otro borne. Soltar fuera de un borne cancela. También puede tocar un borne y después el otro. |
| RF-11 | Un borne admite varios cables (se comporta como empalme). |
| RF-12 | No se permite un cable de un borne a sí mismo ni un cable duplicado entre los mismos dos bornes. |
| RF-13 | Cada cable tiene color (marrón, rojo, negro, celeste, verde-amarillo) y sección (1; 1,5; 2,5; 4; 6 mm²). Valores por defecto: marrón y 2,5 mm². El color es solo visual. |
| RF-14 | El largo del cable se calcula desde la distancia en pantalla entre sus bornes multiplicada por una escala (por defecto 1 px = 0,02 m), editable en la configuración de la escena. |
| RF-15 | Los cables se dibujan en SVG encima del área de trabajo, con el color elegido. |

### 3.3 Componentes de la v1

Todos los componentes son bloques HTML/CSS con bornes visibles y etiquetados. Los parámetros se editan en el panel derecho al seleccionar el componente.

| ID | Componente | Bornes | Parámetros (valor por defecto) | Interacción |
|---|---|---|---|---|
| RF-20 | Red monofásica | L (fase), N (neutro), PE (tierra) | ninguno | — |
| RF-21 | Termomagnético bipolar | L_in, N_in, L_out, N_out | In: 10 / 16 / 20 / 25 A (16); curva B / C (C) | Clic en la palanca: abre o rearma |
| RF-22 | Diferencial bipolar | L_in, N_in, L_out, N_out | sensibilidad 30 mA (fija en v1) | Clic en la palanca: abre o rearma; botón "Test" que provoca un disparo |
| RF-23 | Lámpara | A, B | potencia: 10 a 200 W (60 W) | — |
| RF-24 | Llave de un punto | A, B | — | Clic: abre o cierra |
| RF-25 | Llave combinación | C (común), 1, 2 | — | Clic: alterna C–1 y C–2 |
| RF-26 | Toma con artefacto | L, N, PE | artefacto enchufado sí/no (sí); potencia 0 a 5000 W (1000 W); fuga a tierra 0 a 100 mA (0) | Clic en el enchufe: enchufa o desenchufa |
| RF-27 | Bornera | 4 bornes unidos entre sí | — | — |

Representación del estado (actualizada en cada paso de simulación):

| ID | Requerimiento |
|---|---|
| RF-30 | La lámpara muestra su brillo de forma proporcional a la potencia que recibe, y se considera **encendida** si recibe al menos el 50 % de su potencia nominal. |
| RF-31 | Llaves, TM e ID muestran su posición (abierto/cerrado) en la palanca. Un TM o ID disparado se muestra distinto de uno abierto a mano, e indica la causa ("sobrecarga", "cortocircuito", "fuga a tierra"). |
| RF-32 | Mientras un TM acumula sobrecarga, muestra una barra de progreso hacia el disparo. |
| RF-33 | El panel derecho muestra, del elemento seleccionado, la tensión entre sus bornes y la corriente que lo atraviesa. Un cable seleccionado muestra su corriente. |
| RF-34 | Opción "Mostrar corriente" que anima o colorea los cables con corriente mayor a 1 mA. |

### 3.4 Simulación

| ID | Requerimiento |
|---|---|
| RF-40 | La simulación corre siempre que la app está abierta; cualquier cambio en la escena se refleja en menos de 100 ms. |
| RF-41 | El tiempo simulado avanza en pasos de 0,1 s. Hay controles de pausa y velocidad (×1, ×5, ×20) para no esperar disparos lentos. |
| RF-42 | Si el motor no puede resolver la escena, la app no se rompe: muestra un aviso y deja todos los valores en cero. |

### 3.5 Guardado

| ID | Requerimiento |
|---|---|
| RF-50 | La escena se guarda sola en el navegador (localStorage) tras cada cambio, y se recupera al volver a abrir la app. |
| RF-51 | "Exportar" descarga la escena como archivo `.json`; "Importar" la carga desde un archivo. |
| RF-52 | Un archivo inválido o de otra versión muestra un mensaje claro y no borra la escena actual. |
| RF-53 | El estado de disparo de TM e ID, los artefactos quemados, los cartuchos gastados, los contadores y el tiempo simulado no se guardan: al cargar, todo arranca rearmado y sano. Las posiciones de llaves sí se guardan. |

### 3.6 Instalación completa

| ID | Requerimiento |
|---|---|
| RF-60 | **Jabalina** con caja de inspección (la tapa se abre) y resistencia de puesta a tierra editable, con botones de 5, 10 y 40 Ω. |
| RF-61 | Los aparatos con carcasa muestran la **tensión de contacto** y pueden tener una **falla** (la fase toca la carcasa). Más de 50 V marca peligro. |
| RF-62 | **Multímetro**: tensión y continuidad entre dos bornes. La continuidad solo se mide sin tensión; con tensión avisa y no mide. |
| RF-63 | **Pinza amperimétrica**: corriente del cable enganchado. **Buscapolo**: enciende si el borne tiene fase. |
| RF-64 | Los instrumentos se toman de la barra superior, de a uno, y también miden dentro de cajas y tableros. Esc suelta el instrumento. |
| RF-65 | **Pilar** con medidor de energía (kWh) y toma primaria con fusible de 25, 40 o 63 A, que se saca, se pone y se repone. No trae tierra propia: se conecta a la jabalina. Reemplaza a la Red en la paleta; las escenas viejas con Red siguen funcionando. |
| RF-66 | **Artefactos** con potencia editable: bomba, ventilador, heladera, aire, termotanque y pava. Los que tienen motor piden una corriente de arranque de varias veces la normal. |
| RF-67 | **Tubo LED con driver** (funciona con tensión baja y se apaga de golpe) y **luz de emergencia** (batería que se carga con tensión, enciende al cortarse y tiene botón de prueba). |
| RF-68 | **Caños** entre componentes, con diámetro y largo en metros. Los cables van solos por el recorrido más corto; desde el panel se elige otro recorrido o ir por fuera. |
| RF-69 | El largo de un cable en caño es el del recorrido, y de ahí sale su caída de tensión. |
| RF-70 | Cada caño muestra su ocupación. Pasado el 35 % (AEA 90364-7-770, 770.10.3.8.4) avisa, pero deja seguir. |
| RF-71 | **Caja de paso o de derivación**: de 0 a 5 conexiones, con empalmes o con borneras, que se cablean por dentro. |

### 3.7 Red trifásica y aparatos de tablero

| ID | Requerimiento |
|---|---|
| RF-72 | **Pilar trifásico**: opción del pilar, con bornes L1, L2, L3, N y PE, un fusible por fase y un medidor que suma las tres. 380 V entre fases y 220 V entre fase y neutro. |
| RF-73 | **Neutro cortado**: un botón del pilar trifásico corta el neutro de la acometida. La fase menos cargada sube por encima de 220 V. |
| RF-74 | Un artefacto que recibe más de 280 V durante 2 s **se quema**: deja de andar hasta que se lo cambia con un botón. |
| RF-75 | **Calefactor trifásico**: tres resistencias en estrella, potencia total de 1500 a 15000 W (6000 W), con encendido, fuga y falla. |
| RF-76 | **Termomagnético monopolar** (1 módulo): corta solo la fase. **Tetrapolar** (4 módulos): si salta un polo, abren los cuatro. |
| RF-77 | **Contactor** (2 módulos): bobina A1/A2 de 220 V y cuatro contactos que se cierran con tensión en la bobina. |
| RF-78 | **Automático de escalera** (1 módulo): al pulsar, deja la luz prendida de 1 a 10 minutos simulados. Volver a pulsar reinicia el tiempo. |
| RF-79 | **Medidor de kWh de riel** (2 módulos): suma la energía del circuito que alimenta, con botón para ponerlo en cero. |
| RF-80 | **Descargador** (2 módulos) y botón **Sobretensión (rayo)** en el pilar. Sin descargador conectado a esa fase y a tierra se queman los artefactos prendidos. El cartucho se gasta después de unos rayos (3 por defecto), queda en rojo y se cambia. |

### 3.8 Revisión reglamentaria

| ID | Requerimiento |
|---|---|
| RF-81 | El botón **Revisar instalación** controla todo lo dibujado contra la AEA 90364-7-770 (2017) y muestra un informe en el lugar del panel derecho. |
| RF-82 | Cada defecto dice qué pasa, dónde, cómo se arregla, su nivel (grave, a corregir o recomendación) y la cláusula, si la tiene. Lo repetido aparece una vez, con todos sus lugares. |
| RF-83 | Controles por inspección: protecciones, secciones, circuitos, puesta a tierra, colores, caños, uniones y conexiones. |
| RF-84 | Ensayos sobre una copia de la instalación, sin importar cómo estén las llaves: fuga a tierra, cortocircuito en la carga más lejana y entre tableros, y caída de tensión con la demanda de cada circuito, también al arrancar motores. |
| RF-85 | **Ver en el plano** selecciona y centra lo que hay que corregir. Si la instalación cambia, el informe avisa que quedó viejo; accionar una llave no lo envejece. |
| RF-86 | El informe lista lo que está bien y lo que no se pudo revisar. Nunca da la instalación por aprobada y aclara que no reemplaza a un matriculado. |

---

## 4. Modelo de datos

```ts
// Escena serializable. Es lo único que se guarda.
interface Escena {
  version: 1;
  modulo: "electricidad";
  config: { escalaMetrosPorPx: number };        // por defecto 0.02
  componentes: Componente[];
  cables: Cable[];
  conductos?: Conducto[];                       // caños; las escenas viejas no lo traen
}

interface Componente {
  id: string;                                   // único en la escena
  tipo: string;                                 // "red" | "termomagnetico" | "diferencial" | "lampara" | "llave1" | "llaveCombinacion" | "toma" | "bornera"
  x: number; y: number;                         // posición en el área de trabajo, en px
  parametros: Record<string, number | string | boolean>;
}

interface Cable {
  id: string;
  desde: { componenteId: string; borne: string };
  hasta: { componenteId: string; borne: string };
  color: "marron" | "rojo" | "negro" | "celeste" | "verdeAmarillo";
  seccionMm2: 1 | 1.5 | 2.5 | 4 | 6;
  ruta?: string[];                              // caños por donde va; ausente = automático, [] = por fuera
}

interface Conducto {
  id: string;
  desde: string; hasta: string;                 // ids de componentes
  parametros: Record<string, number | string | boolean>;  // diametro, largo (m; 0 = según el dibujo)
}
```

El estado de simulación (disparos, energía térmica acumulada, tiempo) vive aparte, en memoria, y no forma parte de la escena.

---

## 5. Contrato de módulo

El editor solo conoce esta interfaz. Un futuro módulo de gas implementa la misma.

```ts
interface DefinicionComponente {
  tipo: string;
  nombre: string;                               // texto de la paleta
  bornes: { id: string; etiqueta: string; lado: "arriba" | "abajo" | "izquierda" | "derecha" }[];
  parametrosPorDefecto: Record<string, number | string | boolean>;
  editorParametros: CampoParametro[];           // qué mostrar en el panel derecho
  Vista: React.ComponentType<VistaProps>;       // bloque HTML/CSS del componente
}

interface Modulo<EstadoSim, Resultado> {
  id: string;
  componentes: DefinicionComponente[];
  estadoInicial(escena: Escena): EstadoSim;
  // Avanza dt segundos y devuelve el estado nuevo y lo que hay que mostrar. Función pura.
  paso(escena: Escena, estado: EstadoSim, dt: number): { estado: EstadoSim; resultado: Resultado };
  // Acciones del usuario sobre el estado (rearmar, test del diferencial).
  accion(estado: EstadoSim, componenteId: string, accion: string): EstadoSim;
  conducto?: DefinicionConducto;                // si el módulo tiene caños
  instrumentos?: Instrumento[];                 // multímetro, pinza, buscapolo
  medir?(escena: Escena, estado: EstadoSim, instrumento: string, modo: string | undefined, puntas: PuntaMedicion[]): Lectura;
  // Revisión reglamentaria, si el módulo la tiene. No modifica la escena ni usa el estado.
  revision?: {
    revisar(escena: Escena): InformeRevision;   // hallazgos, lo que está bien y lo que no se pudo revisar
    firma(escena: Escena): string;              // cambia solo si el informe puede cambiar
  };
}
```

Las acciones que cambian la **escena** (abrir una llave, enchufar) se guardan como parámetros del componente y pasan por deshacer/rehacer. Las que cambian el **estado de simulación** (rearmar, test) no.

---

## 6. Motor eléctrico

TypeScript puro en `src/modulos/electricidad/motor/`, sin dependencias de React ni del DOM.

### 6.1 Construcción del circuito
1. Se agrupan en un mismo nodo los bornes unidos por la bornera y los bornes internos que el componente une (por ejemplo, el TM cerrado une L_in con L_out a través de su resistencia interna).
2. Cada cable es una resistencia entre los nodos de sus bornes: `R = ρ · L / S`, con ρ = 0,0175 Ω·mm²/m (cobre), L en metros (RF-14) y S en mm². Largo mínimo 0,1 m.
3. Elementos:

| Elemento | Modelo |
|---|---|
| Red | Fuente ideal de 220 V con resistencia interna de 0,2 Ω en L y 0,2 Ω en N. El nodo de referencia (0 V) es el neutro del transformador. El borne PE se une a la referencia por 10 Ω (jabalina más puesta a tierra del transformador). |
| TM cerrado | 0,005 Ω por polo. Abierto o disparado: sin conexión. |
| ID cerrado | 0,005 Ω por polo. Abierto o disparado: sin conexión. |
| Lámpara | `R = 220² / P` entre A y B. |
| Llave cerrada | 0,001 Ω. Abierta: sin conexión. |
| Llave combinación | 0,001 Ω entre C y la vía activa; la otra vía sin conexión. |
| Toma con artefacto enchufado | `R = 220² / P` entre L y N (si P > 0). Si la fuga es > 0: resistencia `220 / I_fuga` entre L y PE. Desenchufado: nada. |

| Pilar | Como la Red, sin PE: la fase pasa por el fusible. |
| Tierra del transformador | 2 Ω entre la referencia y la tierra lejana. |
| Jabalina | Su resistencia, entre PE y la tierra lejana. |
| Falla a carcasa | Resistencia baja entre L y PE del aparato. |
| Carcasa | 10 MΩ a la tierra lejana (aislación); 1000 Ω más si una persona la toca. |
| Motor al arrancar | `R / arranque` durante el arranque. |
| Pilar trifásico | Tres fuentes a 0°, −120° y +120°, cada una con su fusible. Con el neutro cortado, N queda sin conexión a la referencia. |
| Calefactor trifásico | `R = 220² / (P/3)` entre cada fase y N. |
| TM mono y tetrapolar, medidor de riel | 0,005 Ω por polo. |
| Contactor | Bobina de 4 W entre A1 y A2; 0,001 Ω por contacto cerrado. Cierra con 170 V o más y abre con menos de 100 V. |
| Automático de escalera | 1 W entre L y N; entrada de mando de 220 kΩ entre P y N; 0,001 Ω entre L y S mientras cuenta. |
| Artefacto quemado | Sin carga; la fuga y la falla a la carcasa siguen. |

4. Para evitar sistemas sin solución por nodos flotantes, cada nodo tiene una conductancia de 1e-9 S a la referencia (gmin). Un nodo flotante queda en ≈ 0 V.

### 6.2 Resolución
- Método MNA con eliminación de Gauss con pivoteo parcial (sin librerías). Las escenas son chicas (< 300 nodos).
- Las magnitudes son fasores. Con cargas resistivas la matriz es real: se resuelve la parte real y, si hay fuentes desfasadas, también la imaginaria.
- Salida: tensión de cada nodo, corriente de cada cable y de cada elemento, potencia en cada carga.

### 6.3 Termomagnético
Corriente de referencia: la del polo de fase (L_in → L_out). En el tetrapolar, la del polo más cargado.

- **Disparo magnético (instantáneo):** si `I ≥ k · In`, con k = 5 para curva B y k = 10 para curva C → dispara en ese paso, causa "cortocircuito".
- **Disparo térmico (aproximación didáctica, no curva IEC exacta):**
  - Si `I ≤ 1,13 · In`: la energía acumulada `E` baja a razón de `dt / 30` (se enfría), sin bajar de 0.
  - Si `I > 1,13 · In`: `E += dt / t_disp(I)`, con `t_disp(I) = 40 / ((I / In)² − 1)` segundos.
  - Si `E ≥ 1` → dispara, causa "sobrecarga".
  - Al rearmar, `E` vuelve a 0.
- Las constantes (1,13; 40; 30; k) van en un archivo de configuración del motor, para ajustarlas sin tocar la lógica.

### 6.4 Diferencial
- `I_dif = |I_L − I_N|` medida en sus polos, como fasores.
- Si `I_dif ≥ 0,030 A` → dispara en ese paso, causa "fuga a tierra".
- El botón Test lo dispara con causa "prueba".

### 6.5 Ciclo de un paso
1. Construir y resolver el circuito con el estado actual.
2. Evaluar TM, ID, protectores, contactores y automáticos de escalera con lo obtenido. Un contactor cambia a lo sumo una vez por paso.
3. Si alguno dispara o cambia: actualizar el estado y **volver a resolver** en el mismo paso, hasta que no haya disparos nuevos (máximo 10 iteraciones).
4. Devolver el resultado final.

---

## 7. Requerimientos no funcionales

| ID | Requerimiento |
|---|---|
| RNF-01 | Stack: TypeScript (modo estricto), Vite, React, `@xyflow/react` para el lienzo, Vitest para pruebas. Sin otras dependencias de ejecución salvo justificación. |
| RNF-02 | Sitio estático: `npm run build` genera una carpeta lista para alojar en GitHub Pages, Netlify o similar. |
| RNF-03 | Navegadores: últimas dos versiones de Chrome, Firefox, Edge y Safari, en escritorio, tablet y celular. Ancho mínimo 360 px. Con pantalla táctil, los controles de la interfaz miden 44 px como mínimo y nada depende de pasar el mouse por encima. |
| RNF-04 | Rendimiento: un paso del motor con 100 componentes y 200 cables tarda menos de 16 ms en una notebook común. |
| RNF-05 | El motor tiene pruebas unitarias para cada elemento y para todos los criterios de aceptación de la sección 8. Cobertura del motor ≥ 90 %. |
| RNF-06 | El motor no importa nada de `react`, `@xyflow/react` ni del DOM (verificable con una regla de lint o una prueba). |
| RNF-07 | Interfaz en español rioplatense; textos centralizados en un archivo para facilitar cambios. |
| RNF-08 | Accesibilidad básica: los controles accionables (llaves, palancas, botones) son elementos `button` o `input` con etiqueta, operables con teclado. |
| RNF-09 | Sin telemetría ni llamadas a servidores externos. |
| RNF-10 | No se incluye texto ni tablas de la reglamentación AEA. |

---

## 8. Criterios de aceptación

Cada uno se implementa como prueba automática del motor (construyendo la escena en código) salvo que diga lo contrario.

| ID | Escena | Resultado esperado |
|---|---|---|
| CA-01 | Red → TM 16 A → llave de un punto → lámpara 60 W → retorno a N | Llave cerrada: lámpara encendida, corriente ≈ 0,27 A. Llave abierta: apagada, 0 A. |
| CA-02 | Circuito de combinación: L → C de llave 1; vías 1 y 2 de llave 1 a vías 1 y 2 de llave 2; C de llave 2 → lámpara → N | Las 4 combinaciones de posiciones alternan encendido/apagado; mover cualquiera de las dos llaves cambia el estado. |
| CA-03 | TM 16 A curva C con toma de 4500 W (≈ 20,5 A) | No dispara antes de 20 s simulados; dispara antes de 120 s; causa "sobrecarga". |
| CA-04 | TM 16 A con toma de 3000 W (≈ 13,6 A) | No dispara tras 3600 s simulados. |
| CA-05 | Cable directo de L_out a N_out del TM | Dispara en el primer paso; causa "cortocircuito". |
| CA-06 | Red → ID → TM → toma 1000 W con fuga de 50 mA, PE de la toma unido a PE de la red | ID dispara en el primer paso; causa "fuga a tierra"; el TM no dispara. |
| CA-07 | Igual que CA-06 con fuga de 10 mA | El ID no dispara. |
| CA-08 | Lámpara con un solo borne conectado a L | Apagada; el motor no tira error. |
| CA-09 | Escena vacía y escena con componentes sin cables | El motor devuelve resultado válido, todo en 0. |
| CA-10 | Rearmar un TM disparado por cortocircuito sin quitar el cortocircuito | Vuelve a disparar en el siguiente paso. |
| CA-11 | (prueba de serialización) Exportar e importar una escena con todos los tipos de componente | La escena importada es idéntica a la original. |
| CA-12 | (prueba manual o e2e) Armar CA-01 en la interfaz con mouse | Se ve la lámpara prender y apagar al hacer clic en la llave. |
| CA-13 | Falla a carcasa con jabalina de 5, 10 y 40 Ω, sin ID | La tensión de contacto es ≈ `220·R/(R+2)` y el TM no salta al instante. |
| CA-14 | Igual que CA-13, con ID | El ID dispara en el primer paso y la carcasa queda sin tensión. |
| CA-15 | Bomba de 1500 W que arranca con TM de 10 A | Con curva B dispara; con curva C no. |
| CA-16 | Un cable tendido entre dos cajas unidas por caños | Va por el camino más corto y su resistencia usa el largo de los caños. |
| CA-17 | Pilar trifásico sin carga | 220 V entre cada fase y N; ≈ 381 V entre fases. |
| CA-18 | Tres cargas iguales, una por fase; después se saca una | Neutro ≈ 0 A; después, igual a la corriente de una fase. |
| CA-19 | Fases con cargas distintas y neutro cortado | La menos cargada recibe más de 280 V y se quema; con el neutro sano, no. |
| CA-20 | Calefactor trifásico con tetrapolar y cortocircuito en una fase | Abren los cuatro polos. |
| CA-21 | Contactor comandado por una tecla y por el automático de escalera | Los contactos siguen a la bobina; la luz dura lo configurado. |
| CA-22 | Rayo sin descargador, con descargador a tierra y con descargador sin jabalina | Se quema lo prendido; no se quema nada; se quema igual. |
| CA-23 | Instalación de referencia correcta, monofásica y trifásica | El informe no tiene defectos; con la calefacción trifásica, avisa que esas cargas no se revisaron. |
| CA-24 | Cable de 1,5 mm² con TM de 16 A | Defecto grave, con cláusula, arreglo y los cables. |
| CA-25 | La referencia con un solo defecto, para cada control | Aparece ese defecto y ninguno ajeno. |
| CA-26 | 1,5 mm² a 80 m con TM de 25 A curva C | El ensayo de cortocircuito falla. |
| CA-27 | 1,5 mm² a 40 m con una toma | El ensayo de caída de tensión falla. |
| CA-28 | Revisar una escena de solo lectura | No la modifica ni tira error. |

---

## 9. Orden de construcción sugerido

Cada hito termina con sus pruebas pasando.

1. **Proyecto base:** Vite + React + TypeScript + Vitest, estructura de carpetas (abajo). → `npm test` y `npm run build` funcionan.
2. **Modelo de datos y serialización** (sección 4, RF-51/52). → CA-11.
3. **Solver MNA** genérico con resistencias y fuente. → pruebas de ley de Ohm, divisor de tensión, nodo flotante.
4. **Motor eléctrico estático:** construcción del circuito desde la escena (6.1). → CA-01, CA-02, CA-08, CA-09.
5. **Protecciones en el tiempo** (6.3 a 6.5). → CA-03 a CA-07, CA-10.
6. **Editor:** lienzo con React Flow, paleta, mover, conectar, borrar (RF-01 a RF-15).
7. **Vistas CSS de los componentes** y panel de propiedades (RF-20 a RF-34).
8. **Bucle de simulación** conectado al editor, pausa y velocidad (RF-40 a RF-42).
9. **Deshacer/rehacer y guardado automático** (RF-07, RF-50, RF-53). → CA-12.

### Estructura de carpetas

```
src/
  editor/                 # genérico: lienzo, paleta, panel, deshacer, guardado
  modulos/
    tipos.ts              # contrato de módulo (sección 5)
    electricidad/
      componentes/        # definiciones + vistas CSS de cada componente
      motor/
        solver.ts         # MNA genérico
        circuito.ts       # escena → circuito
        protecciones.ts   # TM e ID
        config.ts         # constantes físicas (sección 6)
        paso.ts
        revision/         # revisión reglamentaria: modelo, límites, reglas, ensayos e informe
        *.test.ts
  escena/                 # tipos, validación, serialización
  textos.ts
docs/
  ERS.md
```

---

## 10. Fuera de alcance (posibles versiones futuras)

- En la revisión: mínimos por ambiente, grado de electrificación, distancias y poder de corte.
- Ejercicios guiados: escena inicial + criterios de aprobación.
- Motores trifásicos, diferencial tetrapolar y cargas inductivas.
- Enchufar los artefactos (heladera, pava, etc.) en una toma: hoy se cablean por sus bornes.
- Módulo de gas, usando el mismo editor.
- Versión de escritorio envolviendo la web.
