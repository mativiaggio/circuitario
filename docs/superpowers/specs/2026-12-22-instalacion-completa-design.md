# Instalación completa: tierra y medición, acometida, cargas y canalización

Aprobado por Matias el 2026-12-22 (en el chat, sobre el resumen; lo marcado "criterio propio" lo decidió Claude).

## Para qué
Practicar como en una obra: medir, provocar fallas y entender por qué salta cada protección.

## Enfoques considerados (cables y caños)
- **Elegido: recorrido automático.** Se unen dos bornes como siempre; si hay caños entre los dos componentes, el cable toma el camino más corto. Se puede cambiar desde el panel.
- A mano, caño por caño: más parecido a la obra, muchos más clics. Descartado.

## 1. Tierra y medición
- Nodo de tierra lejana en el motor: el neutro del transformador va a esa tierra por 2 Ω (criterio propio) y cada jabalina por su resistencia. La Red vieja conserva 10 Ω en total. Así la tensión de contacto depende de la jabalina: 220·Rj/(Rj+2).
- `jabalina`: caja de inspección con tapa; 5, 10 o 40 Ω con un clic, o de 1 a 200 Ω en el panel.
- Falla franca (fase a la carcasa) en tomas y artefactos, con la tensión de contacto en las mediciones.
- Instrumentos en la barra: multímetro (tensión y continuidad), pinza amperimétrica (un cable) y buscapolo (un borne). También con el interior de una caja o tablero abierto. La continuidad se niega a medir si hay tensión. No se guardan en la escena ni pasan por deshacer.

## 2. Acometida
- `pilar`: medidor de kWh, toma primaria con fusible (25, 40 o 63 A; se saca, se quema por sobrecarga o cortocircuito y se repone), tensión de red ajustable y borne PE sin tierra propia: hay que ponerle una jabalina.
- Selectividad (criterio propio): si una protección de adentro abre, el fusible no se quema en ese mismo instante.
- La Red queda oculta, para escenas viejas.

## 3. Cargas
- Bomba (1500 W, arranque ×10 durante 0,5 s: salta un B10 y no un C10), ventilador, heladera, aire, termotanque y pava. Bornes L, N y PE; encendido, potencia, fuga y falla. Con tensión baja el motor no arranca y sigue pidiendo la corriente de arranque.
- Tubo LED con driver: brillo constante mientras le alcance la tensión.
- Luz de emergencia: batería; prende sola al cortarse la luz; botón de prueba.
- Sigue valiendo la ERS: cargas resistivas, sin desfasajes.

## 4. Canalización
- `cajaDerivacion`: de paso (sin conexiones) o de derivación, con empalmes o borneras adentro.
- Caños (`escena.conductos`): unen dos componentes; diámetro y largo en metros (0: según el dibujo). El largo del cable es la suma de sus caños, y de ahí sale la caída de tensión.
- Ocupación máxima 40 % de la sección interior, con diámetros aproximados (criterio propio, RNF-10). Si se pasa, avisa y deja seguir.
- Dentro de un caño no se pela ni se empalma un cable.

## Fuera de alcance
Enchufar los artefactos nuevos en una toma (la toma sigue con su artefacto genérico), corriente máxima admisible del cable, trifásica.
