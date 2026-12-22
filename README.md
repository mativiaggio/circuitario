# Circuitario

Simulador para practicar instalaciones eléctricas domiciliarias en el navegador, al estilo Packet Tracer: armás el circuito, conectás bornes con cables y ves si funciona.

```
npm install
npm run dev
```

Especificación: [docs/ERS.md](docs/ERS.md) · Diseño: [docs/Diseno.md](docs/Diseno.md)

## Conexión detallada

Con **Conexión detallada** prendida (barra superior), los componentes que tienen interior (por ahora, el tomacorriente) reciben los cables en un único punto de entrada. Al soltar un cable se abre su interior y hay que llevar cada cable a su tornillo y ajustarlo. Los errores se simulan:

- un tornillo flojo se calienta y la conexión se quema;
- la fase en el tornillo de tierra deja la carcasa con tensión, y "Tocar la carcasa" muestra la descarga;
- fase y neutro invertidos funcionan, pero con aviso.

Apagada, la toma muestra sus bornes L, N y PE como cualquier componente.

## Instalación completa

- **Pilar y jabalina**: todo arranca en el pilar (medidor y fusible). La tierra sale de la jabalina, con 5, 10 o 40 Ω.
- **Instrumentos** (barra superior): multímetro, pinza amperimétrica y buscapolo. También miden dentro de cajas y tableros.
- **Caños**: con la herramienta **Caño**, clic en un componente y clic en otro. Los cables entre ellos pasan solos por dentro; el recorrido se cambia desde el panel del cable.
- **Artefactos**: se cablean por sus bornes. Los que tienen motor piden más corriente al arrancar.

La ocupación máxima de los caños (40 %), sus diámetros y la resistencia de tierra del transformador (2 Ω) son criterios del simulador, no valores reglamentarios.
