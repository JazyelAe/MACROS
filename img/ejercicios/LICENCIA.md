# Dibujos de ejercicios

Los 254 dibujos son propios: una figura en 3D armada músculo por músculo, en estilo *Tinta*, con el músculo que trabaja en verde fuerte y los que ayudan en verde claro. No usan imágenes ni modelos de nadie más.

| Carpeta | Qué es |
|---|---|
| `img/mini` | Miniatura fija de 160 px, para las listas |
| `img/anim` | El movimiento en 16 cuadros de 120 px, uno debajo de otro, para las listas |
| `img/ejercicios` | El movimiento en 16 cuadros de 440 px, para la ficha del ejercicio |

Se generan con `node tools/figuras/generar.mjs` (todos, unos 20 minutos) o con sus nombres sin el `b-` (`node tools/figuras/generar.mjs press-banca curl-barra`). Hace falta una tarjeta gráfica y Python con Pillow. Antes de generar, `node tools/figuras/revisar.mjs` busca fallas en todas las posturas: brincos, manos que no alcanzan y pies bajo el piso.

Hasta la v17, 152 eran adaptaciones de [Everkinetic](https://github.com/everkinetic/data) (CC BY-SA 4.0). Ya no forman parte de la app; siguen en el historial del repositorio con esa misma licencia.
