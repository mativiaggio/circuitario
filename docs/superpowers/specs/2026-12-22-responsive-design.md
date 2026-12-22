# Barra, paneles y uso en tablet y celular: diseño

Aprobado el 2026-12-22.

**Para qué:** armar y editar instalaciones desde cualquier equipo, no solo mirarlas. Hoy la app exige 1000 px de ancho y a 1280 px la barra ya se parte en dos renglones.

## Barra superior
Un solo renglón. A la vista: deshacer, rehacer, pausa, velocidad y **Revisar instalación** como botón principal. En un menú: nueva, exportar, importar, mostrar corriente y conexión detallada. Las herramientas pasan a una tira flotante sobre el plano.

## Paneles
- **Componentes:** buscador (sin distinguir acentos), grupos plegables, íconos reconocibles, cable nuevo fijo abajo.
- **Propiedades:** nombre y avisos arriba, mediciones, ajustes, descripción plegada y Borrar fijo al pie.
- En escritorio los dos se pueden ocultar.

## Según la pantalla

| Forma | Cuándo | Componentes | Propiedades |
|---|---|---|---|
| escritorio | desde 1100 px | fijo a la izquierda | fijo a la derecha |
| tablet | 700 a 1099 px | cajón | cajón que aparece al seleccionar |
| celular | menos de 700 px, o acostado (alto hasta 480 px) | hoja desde abajo | hoja a media altura |

En celular hay una barra inferior: Agregar, Cable, Herramientas y Propiedades. Se abre un panel por vez. En tablet y celular no hay fondo que bloquee el plano. Acostado, la hoja va contra la derecha para dejar plano a la vista.

## Táctil
Botones de 44 px, más área de toque en los bornes, cable arrastrando o tocando un borne y después otro, botón Soltar en cada herramienta, nada que dependa de pasar el mouse, interior a pantalla completa y botón "Abrir el interior" (alternativa al doble clic).

## Límites
Mismos colores y mismos dibujos de los aparatos. Sin dependencias nuevas. El motor no se toca. El editor sigue sin saber de electricidad: los íconos de los componentes los da el módulo.

## Alternativas descartadas
- Una versión móvil aparte: duplica el mantenimiento.
- Achicar todo solo con CSS: los paneles seguirían tapando el plano.
