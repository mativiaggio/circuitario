# Revisión reglamentaria: plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** un botón que revisa lo dibujado contra la AEA 90364-7-770 (2017) y lista cada defecto, su lugar y su arreglo.
**Architecture:** `modeloInstalacion` traduce la escena a circuitos y funciones de conductor. Las reglas son funciones puras sobre ese modelo; los ensayos corren el motor existente sobre copias. El editor muestra un informe genérico del contrato de módulo.
**Tech Stack:** TypeScript estricto, React 19, React Flow 13, Vitest. Sin dependencias nuevas.
**Spec:** docs/superpowers/specs/2026-12-22-revision-reglamentaria-design.md

## Global Constraints
- Motor sin React ni DOM (RNF-06). Textos en `src/textos.ts`, en rioplatense.
- Reglas con palabras propias y número de cláusula; ni texto ni tablas de la AEA (RNF-10).
- El informe nunca dice "aprobada" y siempre aclara que no reemplaza a un matriculado.
- `revisar` no modifica la escena ni el estado de simulación.
- Hay trabajo previo sin commitear en los mismos archivos: no descartarlo, y no hacer commits salvo que Matias lo pida.

## Review Focus
- Cables en anillo o dos pilares: termina y no duplica circuitos (tarea 1).
- Fase y neutro unidos por un cable: informa el cortocircuito, sin funciones contradictorias (tarea 1).
- Carga comandada por contactor o automático de escalera: pertenece al circuito de su térmica de potencia (tarea 1).
- Escenas viejas con `red`, llaves o tomas sueltas: se revisan sin error (tarea 1).
- Escena de 100 componentes: el informe sale en menos de 2 s (tarea 3).

## Archivos
| Archivo | Responsabilidad |
|---|---|
| `src/modulos/tipos.ts` | tipos del informe y `revision?` en `Modulo` |
| `motor/revision/limites.ts` | constantes con su cláusula |
| `motor/revision/modelo.ts` | funciones de conductor, circuitos, bocas |
| `motor/revision/reglas.ts` | controles por inspección |
| `motor/revision/ensayos.ts` | fuga, cortocircuito, caídas |
| `motor/revision/index.ts` | `revisar`, `firma`, orden y agrupación |
| `motor/revision/referencia.test-utils.ts` | instalación correcta de referencia |
| `src/editor/InformeRevision.tsx` | vista del informe |

(`motor/` es `src/modulos/electricidad/motor/`.)

### Task 1: Modelo de la instalación
**Files:** crear `limites.ts`, `modelo.ts`, `referencia.test-utils.ts`, `modelo.test.ts`; modificar `independencia.test.ts` para que recorra subcarpetas (`readdirSync` con `recursive: true`).

**Produces:**
```ts
type Fase = "L" | "L2" | "L3";
type Funcion = { tipo: "fase" | "retorno"; fase: Fase } | { tipo: "neutro" | "tierra" | "ninguna" | "conflicto" };
type TipoCircuito = "iluminacion" | "tomas" | "especial" | "especifico";
interface Circuito {
  numero: number;
  proteccionId: string;               // id expandido de su térmica
  inA: number;
  tipo: TipoCircuito;
  trifasico: boolean;
  fase: Fase;
  cargas: Componente[];               // expandidas
  cables: Cable[];                    // desde la salida de la térmica
  bocas: string[];                    // ids reales, sin repetir
}
interface ModeloInstalacion {
  escena: Escena;                     // expandida, sin conductos
  original: Escena;
  lugar(idExpandido: string): string; // id real para señalar en el plano
  funcion(componenteId: string, borne: string): Funcion;
  circuitos: Circuito[];
  cargasSinTermica: Componente[];
  proteccionesDe(componenteId: string): Componente[]; // de la carga hacia el pilar
  tableroPrincipal: string | null;
  lineaPrincipal: Cable[];            // del pilar a la primera térmica
}
function modeloInstalacion(escena: Escena): ModeloInstalacion;
// referencia.test-utils.ts
function instalacionCorrecta(): Escena;
function cambiar(e: Escena, f: (copia: Escena) => void): Escena; // clona y aplica
```
`instalacionCorrecta`: pilar monofásico, fusible 40; jabalina 10 Ω con cable verde-amarillo de 4 mm²; tablero con general bipolar 25 A, diferencial, descargador, barras y térmicas de 10 A (luces, 1,5 mm²) y 16 A (tomas, 2,5 mm²); una lámpara con su tecla; dos tomas de 10 A; línea principal de 6 mm²; un caño por circuito; colores correctos.

`limites.ts` (valores): admisible con 2 cargados `{1:11, 1.5:15, 2.5:21, 4:28, 6:36}` y con 3 `{1:10, 1.5:14, 2.5:18, 4:25, 6:32}`; reducción 0,8 con 2 circuitos y 0,7 con 3 o más; secciones mínimas 4 / 2,5 / 1,5 / 2,5 / 1 / PE 2,5 / jabalina 4; calibres 16 / 20 / 32 / general 63; 15 bocas; 40 Ω; llenado 0,35; caño compartido 3 circuitos, 36 A, 15 bocas; caída 0,03 / 0,05 / 0,15; empalme 4 (3 con 4 mm²); fuga de ensayo 40 mA.

- [ ] Pruebas en `modelo.test.ts`:
  - referencia: 2 circuitos, tipos `iluminacion` y `tomas`, 1 y 2 bocas, `cargasSinTermica` vacío.
  - tras la tecla el borne es `{tipo:"retorno", fase:"L"}`; el neutro de la lámpara, `neutro`.
  - llaves abiertas y térmicas bajas: mismo modelo que cerradas.
  - llaves de combinación y cruce: ambas vías son retorno.
  - toma directa al pilar: está en `cargasSinTermica`.
  - caja con dos tomas: una boca. Caja solo con teclas: ninguna.
  - contactor: la carga queda en el circuito de sus contactos, no en el de la bobina.
  - trifásica: tres circuitos monofásicos dan fases `L`, `L2`, `L3`; el calefactor da `trifasico: true`.
  - anillo de cables y dos pilares: termina, sin circuitos repetidos.
  - cable entre fase y neutro: función `conflicto`.
  - escena vieja con `red` y `toma` sueltas: no lanza.
- [ ] Correr `npx vitest run src/modulos/electricidad/motor/revision`: falla por módulo inexistente.
- [ ] Implementar. Unir bornes por cables, borneras y polos (todos cerrados) y etiquetar cada conjunto desde pilar o `red` y jabalina; después propagar por los contactos de mando como retorno. Si a un conjunto llegan dos funciones activas distintas, es `conflicto`.
- [ ] Volver a correr: pasa.

### Task 2: Controles por inspección
**Files:** crear `reglas.ts`, `reglas.test.ts`; modificar `src/modulos/tipos.ts`, `src/textos.ts`, `motor/config.ts` (`ocupacionMaximaCano: 0.35`), `canalizacion.test.ts` si un valor queda entre 35 y 40 %.

**Consumes:** `ModeloInstalacion`, `limites.ts`, `ocupacion()` y `rutasDeCables()` existentes.
**Produces:**
```ts
// src/modulos/tipos.ts
type NivelHallazgo = "grave" | "corregir" | "recomendacion";
type LugarRevision = { componenteId: string } | { cableId: string } | { conductoId: string };
interface Hallazgo {
  id: string; nivel: NivelHallazgo; titulo: string; detalles: string[];
  arreglo: string; referencia?: string; lugares: LugarRevision[];
}
interface InformeRevision {
  hallazgos: Hallazgo[]; correctos: string[];
  sinRevisar: { que: string; motivo: string }[];
  impedimento?: string;               // sin pilar o sin circuitos
}
// Modulo: revision?: { revisar(escena: Escena): InformeRevision; firma(escena: Escena): string };
// reglas.ts
interface Defecto { detalle: string; lugares: LugarRevision[]; nivel?: NivelHallazgo }
interface Regla { id: string; nivel: NivelHallazgo; clausula?: string; aplica(m: ModeloInstalacion): boolean; revisar(m: ModeloInstalacion): Defecto[] }
const REGLAS: Regla[];                // los 22 ids de la tabla del diseño, en ese orden
```
Textos en `T.electricidad.revision.reglas[id] = { titulo, bien, arreglo }`.

- [ ] Prueba base: sobre `instalacionCorrecta()` ninguna regla da defectos.
- [ ] Una prueba por regla: cambio mínimo sobre la referencia y `ids con defecto` igual al esperado. Valores límite:
  - `cable-termica`: 1,5 mm² con 16 A falla y con 10 A pasa; 2,5 con 20 A pasa; dos circuitos juntos con 2,5 y 20 A falla (16,8 A); retorno de 1 mm² con 10 A pasa.
  - `consumo-termica`: 4500 W en 16 A.
  - `calibre-circuito`: tomas con 25 A. `bocas`: 15 pasa, 16 falla.
  - `diferencial`: tomas conectadas antes del diferencial; calefactor trifásico no da defecto.
  - `corte-bipolar`: monopolar. `cabecera`: sin general; en trifásica, general bipolar.
  - `jabalina`: 40 Ω pasa, 41 falla, ausente falla. `cable-tierra`: 2,5 mm².
  - `masas`: toma sin PE. `colores`: neutro marrón; celeste como fase. `polaridad`: L y N cruzados.
  - `cano-lleno`: 35 % pasa, más falla. `cano-compartido`: una toma de 20 A con otro circuito.
  - `uniones`: 5 cables de 2,5; 4 de 4 mm²; 2 de 6 mm² en empalme; en bornera pasa.
  - `sin-canalizar`: cable con `ruta: []`; los puentes dentro de una caja o tablero no cuentan.
  - `cable-pelado`, `llave-neutro`, `conexion-floja` (floja y punta suelta), `descargador` ausente y sin tierra, `proteccion-circuito`, `seccion-minima`.
- [ ] Correr: falla. Implementar regla por regla. Correr: pasa. Si un cambio dispara otra regla que realmente corresponde, se deja asentada en la prueba, no se silencia.

### Task 3: Ensayos e informe
**Files:** crear `ensayos.ts`, `index.ts`, `ensayos.test.ts`, `revision.test.ts`; modificar `src/modulos/electricidad/index.ts`.

**Consumes:** `paso`, `resolver`, `estadoInicial` de `paso.ts`; `Regla`, `Defecto`.
**Produces:** `ENSAYOS: Regla[]` (ids `ensayo-fuga`, `ensayo-corto`, `caida-tension`, `caida-arranque`), `revisar(escena)`, `firma(escena)`.

- Preparación común: térmicas y diferenciales cerrados, fusibles puestos, neutro sano, llaves de un punto cerradas, `fugaMa: 0`, `falla: false`. Las cargas con llave se ensayan aunque la llave esté abierta.
- Fuga: `fugaMa: 40` en una carga por vez y un `paso` con `dt = 0`. Corto: cable agregado de 6 mm² entre L y N de la carga más lejana de cada circuito. Caídas: `resolver` sin protecciones, con motores en marcha o arrancando; si el circuito tiene llaves de combinación, se prueba cada posición hasta que la carga reciba tensión.
- `firma`: JSON de componentes, cables, conductos y escala, sin los parámetros de uso (`cerrado`, `cerradoL2`, `cerradoL3`, `cerrada`, `cerrada1`, `cerrada2`, `posicion`, `nivel`, `abierta`, `sonido`, `celular`, con o sin prefijo de lugar).
- `revisar`: orden grave, a corregir, recomendación; un `Hallazgo` por regla con todos sus detalles y lugares sin repetir; las reglas que aplican y no fallan van a `correctos`; las que no aplican no se cuentan.

- [ ] Pruebas de ensayos: la referencia no tiene defectos; sin diferencial falla `ensayo-fuga`; toma sin PE falla `ensayo-fuga`; 80 m de 1,5 mm² con térmica 25 A curva C falla `ensayo-corto`; 40 m de 1,5 mm² con 2000 W supera el 3 %; bomba sola con 4 % pasa; lámpara con dos llaves de combinación en cualquier posición se ensaya.
- [ ] Pruebas del informe:
  - referencia: `hallazgos` vacío; `sinRevisar` no vacío.
  - escena vacía y pilar solo: `impedimento` definido, sin hallazgos.
  - la escena congelada con `Object.freeze` profundo no lanza y queda igual.
  - prender una luz no cambia `firma`; cambiar una sección o mover una caja sí.
  - el calefactor trifásico aparece en `sinRevisar` y no en `diferencial`.
  - 100 componentes: menos de 2000 ms.
- [ ] Correr: falla. Implementar. Correr: pasa. `npm run coverage`: motor en 90 % o más.

### Task 4: Informe en la interfaz
**Files:** crear `src/editor/InformeRevision.tsx`; modificar `Editor.tsx`, `editor.css`, `textos.ts`.

**Consumes:** `modulo.revision`, `InformeRevision`, `LugarRevision`.
**Produces:** `InformeRevision(props: { informe: InformeRevision; viejo: boolean; alRevisar(): void; alCerrar(): void; alVer(lugares: LugarRevision[]): void })`.

- [ ] Botón "Revisar instalación" en la barra, solo si `modulo.revision` existe. Guarda `{ informe, firma }`; `viejo` es `firma !== modulo.revision.firma(escena)`.
- [ ] El informe reemplaza al `Panel` mientras está abierto. Los niveles llevan palabra además de color; "bien" y "sin revisar" son `<details>`; el resumen se anuncia con `role="status"`.
- [ ] `alVer` selecciona nodos y arcos y llama a `flow.fitView({ nodes, maxZoom: 1 })`; para un cable o caño, centra sus dos componentes. Un lugar que ya no existe se ignora.
- [ ] "Nueva escena" e "Importar" cierran el informe.
- [ ] `npm run build` pasa. En la app: referencia importada sin defectos; romper la sección, revisar, "Ver en el plano", corregir, ver el aviso de informe viejo, revisar de nuevo; teclado y 1280 × 720.

### Task 5: Documentación
**Files:** `docs/ERS.md`, `README.md`.
- [ ] ERS: quitar la revisión de 1.2 y de la sección 10; RF-70 pasa a 35 % con cita; agregar `revision?` al contrato (sección 5); RF-81 botón e informe, RF-82 inspección, RF-83 ensayos, RF-84 ver en el plano, RF-85 informe viejo, RF-86 lo no revisado; CA-23 a CA-28: referencia sin defectos, 1,5 mm² con 16 A, sin diferencial, jabalina de 41 Ω, corto en línea larga, revisión que no modifica la escena.
- [ ] Texto del caño en `textos.ts`: sacar "no un valor reglamentario" y nombrar el límite del 35 %.
- [ ] `npm test`, `npm run coverage` y `npm run build` completos.
