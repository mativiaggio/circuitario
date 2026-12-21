# Tablero a medida y protector de tensión

## Intención

Armar el tablero eléctrico como en la vida real: colocar el gabinete vacío con sus rieles DIN y elegir en cada lugar libre qué aparato va (termomagnético, diferencial, protector de tensión, barras de neutro y de tierra), para después cablearlo por dentro. Sumar el protector de tensión y una red cuya tensión se pueda variar para verlo actuar.

## Decisiones (aprobadas por el usuario)

- **Red:** tensión variable de 150 a 260 V desde el panel, con botones rápidos "baja" (170 V), "normal" (220 V) y "alta" (255 V).
- **Protector de tensión:** módulo DIN con display de tensión y luces ON, BAJA y ALTA, y bornes N/L de entrada y de salida.
  - Corta por encima de 245 V o por debajo de 180 V.
  - Reconecta solo cuando la tensión vuelve al rango, después de una espera de 30 s.
  - Los dos umbrales y la espera son parámetros; los valores por defecto son los de un aparato comercial típico, no de la AEA.
- **Tablero:** 1, 2 o 3 filas de 12 módulos.
  - Anchos: termomagnético bipolar, diferencial y protector de tensión ocupan 2 módulos cada uno; la barra de neutro y la de tierra ocupan 2 módulos (4 bornes).
  - Un clic en "+" elige el aparato, entre los que entran a partir de ese lugar. Con "⋯" se cambia o se saca.
  - En el lienzo, las palancas, el botón de prueba y el display funcionan. Con doble clic se abre el interior con todos los bornes.
- Los termomagnéticos, diferenciales y protectores sueltos quedan para escenas viejas y salen de la paleta.

## Diseño

- **Contenedores genéricos en el motor:** cada contenedor (caja o tablero) lista sus módulos con lugar, tipo, bornes y parámetros. La expansión y el plegado de resultados que hoy usa la caja pasan a ser genéricos.
  - Bornes con la forma `<lugar>_<borne>`; por ejemplo, `f1c3_L_in`.
  - Acciones con la forma `nombre@lugar`.
  - El estado inicial de las protecciones se arma sobre la escena expandida.
- **Parámetros planos del tablero:**
  - `filas`;
  - `f<fila>c<columna>`: el aparato que empieza en ese lugar;
  - `f<fila>c<columna>_<parámetro>`: los parámetros de cada aparato, por ejemplo `f1c1_in` o `f1c1_cerrado`.

  Un aparato que se superpone con otro o que no entra en la fila se ignora.
- **Protector en el motor:** guarda un estado propio con estos campos:
  - si está cortado;
  - la causa del corte (alta, baja o sin tensión);
  - cuánto le falta para reconectar.

  Mide la tensión entre L y N de entrada. Mientras no está cortado, une la entrada con la salida, igual que los polos de un termomagnético.

## Fuera de alcance

Termomagnéticos monopolares o tetrapolares, contactores, temporizadores y medidores de energía.
