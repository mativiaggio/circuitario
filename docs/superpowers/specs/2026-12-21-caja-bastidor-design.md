# Caja con bastidor: teclas y tomas a elección

## Intención

Armar las bocas de la instalación como en la vida real: una caja de embutir con su bastidor y los módulos que el usuario elija (teclas de un punto, teclas de combinación, tomas), dentro de los tamaños estándar. Cablear todo el bastidor por detrás, incluidos los puentes entre módulos.

## Decisiones (del usuario)

- Tamaños: caja rectangular 5×10 con 3 lugares y caja cuadrada 10×10 con 6 lugares (2 columnas de 3).
- Módulos de un lugar: vacío (tapa ciega), tecla de un punto, tecla de combinación, toma. La toma ocupa un lugar.
- En el lienzo, la caja se dibuja como la foto de referencia: placa blanca y teclas basculantes con puntitos en relieve, sin marca.
- Cada tecla se acciona con un clic; la toma se enchufa y se toca la carcasa como hoy.
- Con doble clic se abre el interior: la parte de atrás del bastidor con todos los módulos y sus tornillos. Tecla de un punto: 2 bornes. Tecla de combinación: 3 bornes (común, 1 y 2). Toma: L, ⏚ y N.
- La llave y la toma sueltas pasan a ser cajas ya armadas en la paleta. Las escenas guardadas siguen cargando igual.

## Diseño

- **Parámetros planos** en el componente `caja`: `tamano` ("5x10" | "10x10"), `m1`…`m6` (tipo de módulo), y el estado de cada módulo con prefijo: `m1_cerrada`, `m2_posicion`, `m3_enchufado`, `m3_potencia`, `m3_fugaMa`. No cambia el formato de escena.
- **Bornes dinámicos:** el contrato suma `bornesDe?(componente)` y `camposDe?(componente)`. El editor usa los helpers `bornesDe(def, c)` y `camposDe(def, c)`, que caen en los estáticos. Los ids de los bornes son `m<n>_<borne>` (por ejemplo `m1_A`, `m3_PE`).
- **Motor: expansión.** Antes de resolver, cada caja se expande en subcomponentes ya conocidos (`llave1`, `llaveCombinacion`, `toma`) con id `<caja>/m<n>`. Los extremos de cable se reescriben: `caja.m1_A` pasa a ser `caja/m1.A`. Un extremo en un borne que ya no existe (porque se cambió el módulo) pasa a "entrada", es decir, queda sin conectar. Después de resolver, los resultados de los subcomponentes se juntan en el de la caja:
  - `modulos[m<n>]`;
  - medidas con el prefijo "Lugar n";
  - avisos con el mismo prefijo;
  - `bornesQuemados` devueltos a `m<n>_<borne>`.

  Contactos flojos, quemado, persona y avisos funcionan sin cambios.
- **Acciones de módulo:** se escriben `tocar@m3` y `soltar@m3`. El motor las dirige a `<caja>/m3`.
- **Paleta:** el contrato suma `presets?` (nombre y parámetros) y `oculto?`. Las definiciones viejas quedan ocultas en la paleta.
- **Cambio de módulo:** los cables que estaban en bornes que desaparecen quedan como puntas sueltas y se reconectan en el interior. En el modo rápido se dibujan al borne de entrada.

## Fuera de alcance

Tomas de dos lugares (20 A), otros tamaños de caja y módulos de otro tipo (pulsador, dimmer, USB).
