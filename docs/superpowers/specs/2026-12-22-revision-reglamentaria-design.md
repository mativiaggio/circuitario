# Revisión reglamentaria de la instalación

Alcance elegido por Matias el 2026-12-22 en el chat: **solo lo dibujado**, sobre el resumen del informe, los dos tipos de control y sus reglas. Lo marcado "criterio propio" lo decidió Claude y se puede cambiar.

## Para qué
Practicar y saber si lo armado, además de funcionar, estaría bien hecho en una casa real de Argentina (el para qué es lectura de Claude, no lo dijo Matias).

**Objetivo:** un botón revisa todo y dice cada defecto, dónde está, por qué importa y cómo se arregla.
**No es objetivo:** revisar mínimos por superficie o ambiente, ni corregir solo.
**Sería un fracaso:** que dé por aprobada una instalación, que acuse un defecto falso o que calle algo que no pudo mirar.

## Fuente
AEA 90364-7-770, edición 2017 (viviendas unifamiliares de hasta 63 A), leída en su texto. Queda por confirmar en aea.org.ar que no haya una edición o fe de erratas posterior. RNF-10: las reglas van con palabras propias y el número de cláusula; no se copian texto ni tablas. Los pocos valores necesarios para calcular van en un archivo de constantes.

## Enfoques considerados
| Enfoque | A favor | En contra |
|---|---|---|
| **A. Reglas sueltas sobre un modelo común de la instalación, más ensayos con el motor existente (elegido)** | Cada regla se prueba sola; los ensayos usan la misma física que ya ve el usuario | Hay que armar primero el modelo (circuitos y función de cada conductor) |
| B. Sumar avisos al paso de simulación | Poco código nuevo | Se recalcula 10 veces por segundo y mezcla física con norma; no permite ensayos |
| C. Que una IA lea la escena | Texto flexible | Rompe RNF-09 (sin servidores) y no es verificable |

## Qué ve el usuario
Botón **Revisar instalación** en la barra. El informe ocupa el lugar del panel derecho. Al tocar algo del plano se ve su panel, para corregirlo, con un botón para volver al informe.

```
Revisión de la instalación                    [Cerrar]
2 graves · 1 a corregir · 1 recomendación · 14 bien

GRAVE  El cable no soporta la térmica
       Circuito 2 (tomas): cable de 1,5 mm², que admite 15 A,
       con una térmica de 20 A.
       Cómo se arregla: poné cable de 2,5 mm² o una térmica de 10 A.
       AEA 90364-7-770 · 770.15.2.1     [Ver en el plano]

▸ Qué se controló y está bien (14)
▸ Qué no se pudo revisar (6)
```

- **Niveles:** *grave* (riesgo de electrocución o incendio), *a corregir* (no cumple, sin riesgo inmediato), *recomendación* (buena práctica; nunca dice que la norma lo exige).
- Un defecto repetido aparece una vez, con todos sus lugares.
- **Ver en el plano** selecciona y centra los componentes, cables o caños.
- Si la instalación cambia, el informe avisa que quedó viejo y ofrece revisar de nuevo. Prender una luz o mover una palanca no lo envejece.
- Sin defectos dice "No se encontraron defectos en lo que se pudo revisar", nunca "aprobada". Siempre aclara que no reemplaza a un matriculado.
- Sin pilar o sin circuitos, explica qué falta para poder revisar.

## Cómo se entiende la instalación
La revisión trabaja sobre una copia de la escena con cajas y tableros expandidos. No toca la escena, los disparos ni el tiempo.

- **Función de cada conductor:** se recorre desde el pilar y la jabalina. Cables, empalmes, protecciones, medidor y protector de tensión conservan la función (fase 1, 2 o 3, neutro, tierra). Pasando una llave, un dimmer, un pulsador, un contactor o la salida del automático de escalera, la fase pasa a ser **retorno**.
- **Circuito terminal:** todo lo que cuelga de una térmica sin otra térmica más abajo.
- **Tipo de circuito** (criterio propio, según lo que alimenta): con alguna luz, iluminación, aunque lleve también tomas o artefactos de hasta 10 A; solo tomas de 10 A, tomas generales; toma o consumo de más de 10 A, uso especial; solo artefactos fijos, uso específico.
- **Boca:** cada luz, artefacto fijo o caja con tomas. Las cajas solo con llaves y las de paso no cuentan.
- **Tablero principal:** el primero que se alcanza desde el pilar.

## Controles por inspección
| Id | Controla | Nivel | Cláusula |
|---|---|---|---|
| cortocircuito | Fase, neutro y tierra (o dos fases) no están unidos entre sí por un cable o una llave | grave | 770.19.3.1 |
| proteccion-circuito | Toda carga tiene una térmica aguas arriba, además del fusible del pilar | grave | 770.16.5.3 |
| cable-termica | In de la protección ≤ corriente admisible del cable, con reducción por circuitos en el mismo caño | grave | 770.15.2.1 |
| consumo-termica | Consumo de lo conectado ≤ In | a corregir | 770.15.2.1 |
| seccion-minima | Principal 4; seccional 2,5; iluminación 1,5 (2,5 si lleva tomas); tomas y demás 2,5; llaves, retornos y mandos 1, salvo que alimenten tomas; protección igual a la fase, 2,5 mm² como mínimo | a corregir | 770.11 |
| calibre-circuito | Iluminación ≤ 16 A, tomas generales ≤ 20 A, especiales ≤ 32 A | a corregir | 770.6.6 |
| bocas | Hasta 15 por circuito | a corregir | 770.6.6 |
| diferencial | Toda carga detrás de un diferencial de 30 mA | grave | 770.14.2.3 |
| corte-bipolar | Sin térmicas monopolares | grave | 770.16.5.1 |
| cabecera | Térmica general bipolar (tetrapolar en trifásica) en el tablero principal, hasta 63 A, con el neutro pasando por ella | a corregir | 770.16.5.3 |
| cabecera-seccional | Cada tablero seccional tiene un interruptor de cabecera | a corregir | 770.16.5.4 |
| paralelo | Ninguna protección queda salteada y ningún circuito se une con otro después de su térmica | grave | 770.16.5.1 |
| jabalina | Existe, está unida y tiene 40 Ω o menos | grave | 770.14.4.1 |
| cable-tierra | Cable a la jabalina de la sección de la línea principal, 4 mm² como mínimo | a corregir | 770.14.4.4 |
| masas | Tomas y artefactos con borne PE unido a tierra | grave | 770.14.4.6 |
| colores | Neutro solo celeste; tierra solo verde-amarillo; ninguno de los dos para fases o retornos; en trifásica, color de cada fase | a corregir | 770.10.3.8.5 |
| polaridad | Fase, neutro y tierra en su borne en cada toma y aparato | grave | 770.19.3.1 |
| cable-pelado | Sin conductores al aire | grave | 770.10.3.8.3 |
| sin-canalizar | Cables entre componentes por dentro de un caño | a corregir | 770.10.1 |
| cano-lleno | Hasta 35 % de la sección interior, y 15 mm de interior para líneas principales y seccionales | a corregir | 770.10.3.8.4 |
| cano-compartido | Especiales y específicos en caño propio; hasta tres generales juntos, de la misma fase, 36 A y 15 bocas en total | a corregir | 770.10.3.8.2 |
| uniones | Hasta 4 cables en un empalme (3 si son de 4 mm²); con 6 mm², bornera | a corregir | 770.10.3.8.3 |
| llave-neutro | La llave corta la fase, no el neutro | recomendación | no figura en la 770 |
| conexion-floja | Tornillos ajustados y puntas conectadas | grave | 770.19.3.1 |
| descargador | Descargador presente y a tierra | recomendación | 770.15.4 (depende de la zona) |

## Ensayos
Se hacen de a uno, con todas las protecciones cerradas y rearmadas, y las fugas y fallas dibujadas en cero.

| Id | Ensayo | Defecto | Cláusula |
|---|---|---|---|
| ensayo-fuga | Fuga entre fase y tierra en cada toma y artefacto | No salta un diferencial: grave | 770.19.3.1 |
| ensayo-corto | Cortocircuito en la punta de cada circuito y de cada tramo entre térmicas | La térmica del circuito no corta al instante: grave | 770.15.2.2.4 |
| caida-tension | Caída desde el tablero principal, con todo prendido y la demanda del circuito (2200 VA, 3300 en especiales) en la toma más lejana | Más de 3 %, o 5 % si alimenta solo motores: a corregir | 770.15.6 |
| caida-arranque | Motores arrancando, en circuitos solo de motores | Más de 15 %: a corregir | 770.15.6 |

La fuga de ensayo es de 40 mA nominales: con 30 mA justos, la resistencia de la jabalina baja la corriente y daría un falso defecto (criterio propio).

## Qué se declara sin revisar
Mínimos por ambiente y grado de electrificación; alturas y zonas de baño; IP, tipo y norma de los materiales; poder de corte; capacidad del diferencial, que la app no tiene como dato; identificación de retornos con cintas; protección propia de los motores.

**Cargas trifásicas:** la app no tiene diferencial tetrapolar, así que nadie puede dibujarlas bien. No se cuentan como defecto: se listan acá, con el motivo.

## Decisiones para mirar
1. **1,5 mm² con térmica de 16 A da grave.** El cable admite 15 A en caño a 40 °C. Es lo que pide la norma, aunque sea una combinación muy vista.
2. En llaves y retornos se admite 1 mm² (770.11) y se compara el cable con el consumo, no con la térmica: si no, las dos exigencias se contradicen.
3. **El aviso de caño lleno pasa de 40 % a 35 %**, para que el dibujo y el informe digan lo mismo. Cambia RF-70.
4. La línea principal se compara con el menor entre el fusible del pilar y la térmica general.
5. Los diámetros de cable del simulador pasan a ser los máximos de norma: los caños se llenan antes que en la versión anterior.
6. Un artefacto dibujado con falla o fuga no es un defecto de la instalación; se menciona en lo que no se pudo revisar.

## Partes
- `motor/revision/`: puro, sin React ni DOM. Modelo, constantes, reglas, ensayos e informe.
- Contrato de módulo: `revision?: { revisar(escena), firma(escena) }`, opcional. El editor muestra el informe sin saber de electricidad.
- Textos en `src/textos.ts`. Sin dependencias nuevas.
- ERS: requerimientos RF-81 a RF-86, criterios CA-23 a CA-28, y salen de "fuera de alcance".

## Cómo se comprueba
Una instalación de referencia correcta da cero defectos. Por cada control hay una prueba que rompe solo eso y espera ese defecto y ningún otro. La revisión no modifica la escena.
