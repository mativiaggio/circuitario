# Circuitario

Simulador para practicar instalaciones eléctricas domiciliarias en el navegador, al estilo Packet Tracer: armás el circuito, conectás bornes con cables y ves si funciona.

```
npm install
npm run dev
```

Especificación: [docs/ERS.md](docs/ERS.md) · Diseño: [docs/Diseno.md](docs/Diseno.md)

## Conexión detallada

Con **Conexión detallada** prendida (menú de la barra superior), los componentes que tienen interior (por ahora, el tomacorriente) reciben los cables en un único punto de entrada. Al soltar un cable se abre su interior y hay que llevar cada cable a su tornillo y ajustarlo. Los errores se simulan:

- un tornillo flojo se calienta y la conexión se quema;
- la fase en el tornillo de tierra deja la carcasa con tensión, y "Tocar la carcasa" muestra la descarga;
- fase y neutro invertidos funcionan, pero con aviso.

Apagada, la toma muestra sus bornes L, N y PE como cualquier componente.

## Tablet y celular

Se puede armar y editar en cualquier pantalla desde 360 px de ancho.

- **Agregar**: tocá un componente de la lista y aparece en el centro del plano.
- **Conectar**: arrastrá de un borne a otro, o tocá los dos.
- **Interior**: tocá el componente y elegí **Abrir el interior** en Propiedades.

En escritorio, los dos paneles se ocultan con los botones de las puntas de la barra.

## Instalación completa

- **Pilar y jabalina**: todo arranca en el pilar (medidor y fusible). La tierra sale de la jabalina, con 5, 10 o 40 Ω.
- **Instrumentos** (tira de herramientas): multímetro, pinza amperimétrica y buscapolo. También miden dentro de cajas y tableros.
- **Caños**: con la herramienta **Caño**, clic en un componente y clic en otro. Los cables entre ellos pasan solos por dentro; el recorrido se cambia desde el panel del cable.
- **Artefactos**: se cablean por sus bornes. Los que tienen motor piden más corriente al arrancar.

Los diámetros de los caños y la resistencia de tierra del transformador (2 Ω) son criterios del simulador, no valores reglamentarios.

## Revisar la instalación

**Revisar instalación** controla lo dibujado contra la AEA 90364-7-770 (2017). Por cada defecto dice dónde está, cómo se arregla y qué cláusula mirar. También hace ensayos de fuga, cortocircuito y caída de tensión sobre una copia.

Es para practicar: no conoce ambientes, alturas ni materiales, y no reemplaza a un matriculado.

## Trifásica y aparatos de tablero

- **Pilar trifásico** (3×380/220 V): bornes L1, L2, L3, N y PE, con un fusible por fase. Un pilar ya puesto se cambia desde su panel, en **Suministro**.
- **Cortar el neutro**: con las fases desparejas, la menos cargada sube de tensión y quema lo que tenga prendido. Lo quemado se cambia con un clic.
- **Sobretensión (rayo)**: quema lo que esté prendido en cada fase sin descargador. El descargador necesita tierra, protege solo su fase y se le gasta el cartucho.
- **En el riel**: termomagnéticos de 1, 2 y 4 polos, contactor, automático de escalera, medidor de kWh y descargador. Se ponen con el **+** de un lugar libre del tablero.

Los umbrales son criterios del simulador: un artefacto se quema con más de 280 V durante 2 segundos y un cartucho aguanta 3 rayos (se puede cambiar).
