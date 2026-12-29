# Dibujos de ejercicios

Los 254 dibujos son propios: una figura en 3D armada músculo por músculo, en estilo *Fibras*, con cada músculo visible y encendido en verde el que trabaja. No usan imágenes ni modelos de nadie más. Cada archivo está dos veces: sobre negro y, con `-claro`, sobre blanco.

| Carpeta | Qué es |
|---|---|
| `img/mini` | Miniatura fija de 192 px, para las listas |
| `img/anim` | El movimiento en 20 cuadros de 150 px, uno debajo de otro, para las listas |
| `img/ejercicios` | El movimiento en 48 fotos de 560 px, para la ficha y la burbuja: un paquete `.bin` con el índice y las fotos WebP |

Se generan con `node tools/figuras/generar.mjs` (todos, unas 3 horas) o con sus nombres sin el `b-` (`node tools/figuras/generar.mjs press-banca curl-barra`). Hace falta una tarjeta gráfica y Python con Pillow. Antes de generar, `node tools/figuras/revisar.mjs` busca fallas en todas las posturas (brincos, huesos que se voltean, manos que no alcanzan y pies bajo el piso) y `node tools/figuras/atraviesa.mjs`, barras que se meten en el cuerpo.

Hasta la v17, 152 eran adaptaciones de [Everkinetic](https://github.com/everkinetic/data) (CC BY-SA 4.0). Ya no forman parte de la app; siguen en el historial del repositorio con esa misma licencia.
