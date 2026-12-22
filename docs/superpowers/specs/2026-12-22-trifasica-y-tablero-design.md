# Red trifásica y aparatos de tablero

Aprobado por Matias el 2026-12-22 (en el chat, sobre el resumen). Lo marcado "criterio propio" lo decidió Claude.

## Para qué
Practicar el reparto de circuitos entre fases, la corriente de neutro, la pérdida del neutro, el mando con contactor y la protección contra sobretensiones.

## 1. Motor en fasores
- Cada tensión y corriente tiene parte real e imaginaria. Como todo es resistivo, la matriz es la misma: se resuelve con dos términos independientes.
- Sin fuentes desfasadas la parte imaginaria es exactamente cero y se conserva el valor de siempre, con su signo. Así las escenas monofásicas dan los mismos números.
- La corriente diferencial es el módulo de la suma fasorial; la potencia de los medidores, la parte real de V·I*.

## 2. Pilar trifásico
- Es una opción del pilar (`suministro`: "mono" o "tri"). Bornes L1, L2, L3, N y PE. El borne L1 conserva el id `L`: al cambiar de suministro no se pierden los cables.
- Un fusible por fase, cada uno se saca, se quema y se repone solo. Un solo medidor suma las tres fases.
- Botón para cortar el neutro de la acometida (solo trifásico).

## 3. Sobretensión
- Un artefacto que recibe más de 280 V durante 2 s acumulados y seguidos se quema (criterio propio; la red ajustable llega a 260 V, así que ninguna escena vieja quema nada). Quemado no consume ni funciona, hasta que se cambia con un botón. No se guarda en la escena.
- Se pueden quemar: lámpara, tubo LED, luz de emergencia, timbre, artefactos, calefactor, lo enchufado en una toma y el celular de la toma USB.

## 4. Calefactor trifásico
Tres resistencias en estrella con el centro en el borne N. 6000 W en total por defecto.

## 5. Aparatos de tablero
| Aparato | Módulos | Bornes |
|---|---|---|
| Termomagnético monopolar | 1 | 1 / 2 |
| Termomagnético tetrapolar | 4 | 1, 3, 5, N / 2, 4, 6, N |
| Contactor (4 contactos NA) | 2 | A1, 1, 3, 5, 7 / A2, 2, 4, 6, 8 |
| Automático de escalera | 1 | L, P / N, S |
| Medidor de kWh | 2 | L, N / L, N |
| Descargador | 2 | L, N / PE |

- Tetrapolar: manda el polo más cargado, incluido el neutro; abren los cuatro.
- Contactor: cierra con 170 V o más en la bobina y abre por debajo de 100 V (criterio propio). Cambia una sola vez por paso: si corta su propia bobina, vibra como uno real en vez de trabar el cálculo.
- Automático de escalera: P con fase (a través de un pulsador) arranca o reinicia el tiempo; S entrega la fase de L mientras dura. Sin alimentación vuelve a cero.
- Descargador: protege la fase a la que está conectado; en trifásica va uno por fase (criterio propio). Solo sirve si su PE llega a una jabalina.

## 6. Rayo
Botón en el pilar. Entra por todas las fases con el fusible puesto. Se quema todo artefacto prendido unido a una fase sin descargador útil. Cada rayo gasta el cartucho de los descargadores que actuaron; tras 3 (editable) queda en rojo, deja de proteger y se cambia. Es una regla, no un cálculo de la onda (criterio propio).

## Fuera de alcance
Motores trifásicos, diferencial tetrapolar, desfasaje por cargas inductivas, secuencia de fases.
