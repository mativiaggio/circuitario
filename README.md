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
