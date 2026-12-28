# Estudio de experiencia de usuario e interfaz

## Versión 25: que se sienta fluida

27 cambios de movimiento, gestos y orden, aprobados uno por uno. Los datos de las medidas son de ejemplo y el teléfono se simuló en un
navegador: falta probarlo en un iPhone real.

| Qué | Cambio |
|---|---|
| Entrar y salir | La pantalla anterior se queda hasta que la nueva está lista. La nueva entra desde la derecha y al volver se va por donde llegó |
| Pestañas | Las cinco se conservan como estaban y empiezan a armarse al tocarlas, no al soltar. Tocar la actual sube al inicio. La pastilla se desliza |
| De la tarjeta a la pantalla | El cuerpo, la foto de un amigo y el dibujo de un ejercicio viajan y crecen hasta su lugar nuevo. La tarjeta de la rutina crece al empezar |
| Ventanas | Todas suben desde abajo y se jalan para cerrarlas. Al centro, solo las preguntas cortas |
| Marcar una serie | La palomita sale en el mismo toque; se guarda después |
| Terminar | Su propia pantalla: los números ruedan y los récords entran con un destello verde |
| Días, semanas y meses | Se deslizan de lado y el contenido sigue al dedo. Las flechas se quedan |
| Agua y Sueño | 14 barras que se recorren con el dedo. La tabla queda en *Ver tabla* |
| Progreso | Abre con la semana: el cuerpo y tres números. Sale de inmediato y cada dato llega a su lugar; después de entrenar, los músculos se encienden y los números ruedan. Peso, metas y reportes, a un toque |
| Cuerpo de Progreso | Dibujo nuevo con 69 músculos por separado, en vez de 14 zonas planas. El verde sube sin escalones; al tocar uno dice cuál es y con qué grupo se cuenta |
| Metas | Un solo lugar con dos partes: *Diarias* y *A futuro*. Cada meta enseña su camino |
| Rutinas y ejercicios | Un renglón por ejercicio que se abre y se arrastra. Los músculos se eligen en botones que se deslizan |
| Pesita y avisos | La pesita se queda siempre a la vista y solo la esconde la persona (v26; antes se hacía a un lado sola). Los mensajes salen por arriba del descanso |
| Carga al abrir | Se ve la repetición completa, unos 3 s: baja en gris, toca el pecho y sube llenándose de verde. Un toque la apura y a media rutina va más rápida |
| Animaciones de los ejercicios | Solo se mueven los que están a la vista, seis a la vez como máximo |

**Se decidió así**
- Tocar durante una animación la termina y el toque cuenta: nadie espera a que acabe.
- Una copia guardada nunca se queda vieja: se compara con el servidor al volver, y las pantallas de amigos se vuelven a leer a los 20 s.
- Con *Reducir movimiento* todo queda en un fundido corto. Los gestos siguen funcionando.
- En un iPhone con iOS 17 o anterior las pantallas cambian sin animación; lo demás es igual.

**Medido** con la misma prueba y datos de ejemplo, la v24 y la v25 una tras otra en la misma computadora. Del toque a que se ve el contenido:

| Al tocar | v24 → v25 | Con el procesador 4 veces más lento |
|---|---|---|
| Progreso, recién abierta la app | 0.16 → 0.11 s | 0.9 → 0.35 s |
| Progreso, otra vez | 0.17 → 0.06 s | 0.8 → 0.15 s |
| Volver a Progreso | 0.19 → 0.08 s | 0.7 → 0.23 s |
| Las otras pestañas | 0.04 → 0.08 s | 0.08 → 0.22 s |
| Entrar a Músculos | 0.06 → 0.19 s | 0.11 → 0.37 s |
| Marcar la primera serie | no se midió | 0.38 → 0.18 s |
| Pantalla vacía al cambiar | hasta 0.17 s → nunca | hasta 0.73 s → nunca |

Lo que ya era inmediato tarda unas centésimas más: es la transición, que antes no había.

## Versión 22: ¿cumple con lo necesario?

**Sí.** Lo diario cuesta de uno a tres toques, se lee bien en claro y en oscuro y abre rápido con mala señal. Se corrigieron las
fallas encontradas y se decidieron seis mejoras.

**Método:** 38 vistas en oscuro y en claro (390 × 664, letra normal) y en claro con la letra más grande (320 × 568), con datos de ejemplo,
midiendo contraste, tamaño de toque, nombres para lector de pantalla, textos cortados y tiempo de respuesta. Se simuló el teléfono en un navegador:
no participaron otras personas ni se probó en un iPhone real.

| Tarea, desde Hoy | Toques |
|---|---|
| Registrar un vaso de agua, empezar la rutina de hoy, marcar una serie igual a la anterior | 1 |
| Marcar una serie con otro peso, registrar el peso (antes 3) | 2 |
| Agregar una comida reciente, repetir una comida anterior | 3 |

| Criterio | Se pide | v21 | v22 |
|---|---|---|---|
| Contraste del texto | 4.5:1 (WCAG AA) | 1 falla: «cumplida» en claro, 4.3 | Sin fallas |
| Campos con nombre | Todos | 14 sin nombre | Todos |
| Tamaño de toque | 44 pt; mínimo 28 (Apple) y 24 px (WCAG 2.2) | Desde 18 de alto | 40 o más con la letra normal |
| Títulos completos | Sin cortes | 2 cortados | Ninguno |
| Aviso mientras carga | Siempre | Fondo vacío en Sueño, Agua, Reportes y Metas | Animación a los 0.25 s |
| Pantalla de 320 px y letra más grande | Todo se lee | «Anterior» ilegible en las series | Se lee |
| Respuesta al toque (procesador 4 veces más lento) | 200 ms o menos (INP) | No se midió | 8 de 10 acciones; agregar comida 224 ms y la primera serie marcada 296 ms |

### Corregido

![Antes y ahora](ux/v22-antes-ahora.webp)

- **«Desperté» siempre cuenta.** Cerrar «¿Cómo dormiste?» tocando fuera perdía la noche; ahora equivale a omitir la calidad.
- **Back-off sin signo.** El teclado numérico del iPhone no trae «−», así que el porcentaje no se podía cambiar.
- **Errores en español.** Los del navegador (*Load failed*, *Cannot read…*) se traducen; el detalle queda en la consola.
- **Zonas de toque** ampliadas con espacio invisible: nada cambia de lugar.
- **Nombres** en los campos de Ajustes, la calculadora, las ventanas y los días de la semana.
- **Versión real** en Configuración, igual a la del service worker (lo cuida una prueba).
- **Verde del modo claro** un poco más oscuro (`#097046`): la etiqueta «cumplida» no llegaba al contraste mínimo.
- Fechas como se dicen, plurales correctos y textos del respaldo sin tecnicismos.

### Seis mejoras y qué se decidió

![Propuestas](ux/v22-propuestas.webp)

La imagen es la propuesta original; la columna *Decisión* dice cómo quedó.

| # | Mejora | Por qué | Decisión |
|---|---|---|---|
| 1 | Ordenar las rutinas | El orden es el de creación y no se puede cambiar; «Subir rutina» puede crear varias a la vez | Hecha: *Mover* ↑ ↓ en cada rutina |
| 2 | Quitar el botón del asistente en formularios | Al abrir, tapa algún control en 15 de 30 pantallas, y ahí no hace falta | No se quita: se usa para pedir consejos al entrenar. Se esconde a un lado como barrita y ahora también está en el entrenamiento |
| 3 | Metas con su avance | La lista solo dice el tipo; Progreso ya muestra si vas bien | Hecha |
| 4 | Escribir el peso directo | La ventana empieza en la fecha, que casi nunca cambia: baja de 3 a 2 toques | Hecha |
| 5 | Historial sin repetir «Normal» | La palabra se repite en cada serie y no dice nada | Se queda como está |
| 6 | «Al día» solo con el punto verde | El texto importa cuando hay algo pendiente, sin conexión o con error | Se queda el texto, y ahora dice «En línea» |

### Se queda como está

- **Cinco pestañas y la tabla de series:** lo más usado ya está a un toque.
- **Blanco, negro y gris, con verde solo para lo hecho:** el color ya significa algo.
- **Días del calendario de 41 pt:** siete columnas de 44 no caben en 390 px.

### Por comprobar en un iPhone real

El teclado no debe tapar la serie que se edita ni impedir marcar ✓ a la primera; VoiceOver en Hoy y en un entrenamiento; el gris de
*Anterior* con la luz del gimnasio.

Criterios: [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [tamaño mínimo de toque](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html),
[accesibilidad de Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility), [INP](https://web.dev/articles/inp) y
[heurísticas de Nielsen](https://www.nngroup.com/articles/ten-usability-heuristics/).

---

# Estudios anteriores

Quedan como registro de por qué la app es como es.

**Alcance:** entrenamiento, selector de ejercicios, Hoy y Comida, en pantalla de iPhone (390 × 664 puntos útiles).
**Método:** revisión heurística de las pantallas publicadas, recorrido de tareas, medición de tamaños y contraste sobre el CSS, y comparación del *flujo* con el de las apps de registro de pesas en tabla. No hubo prueba con más usuarios: la evidencia directa es tu reporte después de usarla.
Todas las capturas usan datos de ejemplo.

## Resumen

| # | Hallazgo | Gravedad | Qué cambió |
|---|---|---|---|
| 1 | Para editar una serie había que tocarla y abrir un panel; peso y reps parecían texto, no campos | Alta | Tabla con peso y reps siempre editables |
| 2 | Cada serie abierta ocupaba media pantalla y se perdía de vista el resto | Alta | Una fila de 56 puntos por serie |
| 3 | El contorno de los campos casi no se veía (1.5:1; se recomienda 3:1) | Alta | 3.6:1 |
| 4 | El selector solo tenía nombres; no se sabía qué ejercicio era cuál | Alta | Dibujo animado, ficha y filtros |
| 5 | El lector de códigos existía, pero a tres toques y sin pista en la pantalla principal | Alta | Botón **Escanear** en Hoy y en Comida |
| 6 | Títulos de 35 px junto a notas de 12 px: grande y amontonado a la vez | Media | Escala más corta y pareja |
| 7 | Todas las barras de macros eran del mismo azul | Media | Un color por macro |
| 8 | "Terminar" quedaba hasta abajo, después de todos los ejercicios | Media | Barra fija con duración, volumen, series y Terminar |
| 9 | El editor de rutinas apretaba siete controles junto al nombre | Media | Nombre y dibujo arriba, opciones abajo |
| 10 | Los ejercicios se agregaban de uno en uno | Media | Selección múltiple |

## 1. Registrar series

| Antes | Después |
|---|---|
| ![Antes](ux/antes-sesion.png) | ![Después](ux/despues-sesion.png) |

**Problema.** La acción más repetida de la app dependía de un modo oculto: tocar la fila, esperar a que se abriera el panel, editar y luego buscar el ✓ de la fila, no del panel.

**Diseño nuevo.** Cada ejercicio es una tabla: *Serie, Anterior, peso, Reps, ✓*.

- **Escribir:** toca el número. Se selecciona completo, así que lo que escribas lo reemplaza.
- **Repetir lo de la vez pasada:** toca *Anterior* y se copia. Si dejas la fila vacía y marcas ✓, también usa esos valores.
- **Marcar:** ✓ pinta la fila de verde, suma el volumen y arranca el descanso (−15, +15, Saltar).
- **Tipo de serie, RIR y quitar:** toca el número de la serie. A = aproximación, F = fallo, D = drop, B = back-off; las normales se numeran.
- **Peso corporal:** el peso vacío vale 0. Antes no dejaba marcar unas dominadas sin escribir un peso.
- **Opciones (⋯):** ver movimiento, discos, mover, reemplazar o quitar el ejercicio.

Se conserva lo propio de Macros: cálculo heavy duty al cambiar el peso tope, sugerencia de progresión, superseries, y registro sin conexión.

## 2. Elegir ejercicios

![Selector](ux/despues-selector.png)

- Cada ejercicio alterna entre su posición inicial y final. Tocar ⓘ lo abre en grande con tus récords.
- Filtros por músculo y equipo; arriba salen los que usaste hace poco.
- Se marcan varios y se agregan juntos.

**De dónde salen los dibujos.** Se compararon cuatro caminos:

| Fuente | Resultado |
|---|---|
| free-exercise-db (fotos) | Descartada: su propio README avisa que no se asuma que las fotos son de dominio público |
| APIs de GIF con llave | Descartadas: la llave quedaría pública en el repositorio y no funcionarían sin conexión |
| wger | No se pudo revisar desde el entorno de desarrollo |
| **Everkinetic (dibujos)** | **Elegida:** licencia CC BY-SA 4.0, posición inicial y final de cada ejercicio |

Los archivos van dentro de la app (cerca de 1 MB en total), así que no dependen de ningún servicio.
**Actualización (v18):** los 254 dibujos ya son propios, de un solo estilo y con el músculo que trabaja en color. Lo que sigue describe la primera versión.

**Límite:** 46 de los 56 ejercicios tienen dibujo. Faltan sentadilla búlgara, empuje de cadera, remo en máquina, elevación lateral en polea, aperturas posteriores en máquina, jalón a la cara, elevación de piernas colgado, plancha, curl de muñeca y muscle-up. Cinco dibujos muestran una variante cercana y la ficha lo dice.

## 3. Texto y espacio

| Uso | Antes | Después |
|---|---|---|
| Cifra principal | 35 px | 28 px |
| Título de pantalla | 26 px | 20 px |
| Título de tarjeta | 17 px | 18 px |
| Texto | 17 px | 16 px |
| Texto secundario | 11.5 a 14.5 px (cinco tamaños) | 13 px |
| Etiqueta mínima | 11.5 px | 12 px (el RIR en la fila, 11 px) |

Los campos no bajan de 16 px porque con menos iOS hace zoom al escribir. Los botones miden al menos 44 puntos de alto.

## 4. Color y contraste

| Par | Antes | Después | Mínimo WCAG AA |
|---|---|---|---|
| Texto / tarjeta | 13.7 | 15.1 | 4.5 |
| Texto secundario / tarjeta | 6.3 | 9.0 | 4.5 |
| Contorno de campo / tarjeta | **1.5** | 3.6 | 3 |
| Texto de una serie hecha | 5.8 | 9.6 | 4.5 |

- **Vidrio solo en lo que flota** (barra superior, pestañas y descanso). Las tarjetas ahora son opacas.
- **Macros:** proteína azul, carbohidratos naranja, grasa verde azulado. Los tres pasan la validación para daltonismo, y siempre llevan su nombre al lado.
- **Series:** aproximación ámbar, fallo rojo, drop morado, back-off turquesa. La letra dice lo mismo que el color.
- La paleta sigue siendo provisional hasta tener la del INAOE.

## 5. Lector de códigos de barras

| Antes | Después |
|---|---|
| ![Antes](ux/antes-hoy.png) | ![Después](ux/despues-hoy.png) |

Nunca se quitó: estaba en *Comida → + Comida → Escanear código*. Ahora es un toque desde **Hoy** o **Comida**. Si la cámara falla o no das permiso, se puede escribir el código.

## Por comprobar en un iPhone real

1. Que el teclado numérico no tape la fila que editas.
2. Que tocar ✓ con el teclado abierto marque a la primera.
3. Que la cámara del teléfono lea un código real (la lectura ya se probó con una cámara simulada).
4. Que el gris de *Anterior* se lea bien con la luz del gimnasio.

## Modo claro, paletas y tamaño de letra

Se probaron seis paletas sobre las pantallas reales de Hoy y de series. En las seis el texto se lee bien
(más de 15:1 el principal y más de 5.7:1 el secundario), así que la elección se hizo por **confusión de colores**:
qué tanto se distingue el color de los botones de los colores que ya significan algo (hecho, error, tipos de serie),
también con daltonismo. Se mide como distancia de color; por debajo de 8 dos colores se confunden.

| Paleta | Texto del botón | Distancia mínima | Se confunde con | Decisión |
|---|---|---|---|---|
| Cielo (azul) | 6.0:1 | 11.8 | nada | **Recomendada** |
| Grafito (negro) | 15.1:1 | 14.4 | nada | Incluida: mayor contraste |
| Uva (morado) | 7.2:1 | 9.6 | nada | Incluida: la más distinta |
| Petróleo | 6.3:1 | 6.7 | serie back-off | Descartada |
| Bosque (verde) | 6.5:1 | 4.2 | serie hecha | Descartada |
| Arena (naranja) | 5.8:1 | 1.9 | aviso y aproximación | Descartada |

![Paletas claras](ux/paletas-claras.png)

- La barra superior es oscura también en claro, porque la app instalada pinta la hora y la batería en blanco.
- Macros en claro: #257de0, #e05a14 y #009a80, validados para daltonismo y con 3:1 o más sobre blanco.
- El tamaño normal bajó de 16 a 15 px. Hay cinco: 14, 15, 16, 18 y 20 px. Los campos nunca bajan de 16 px
  (Safari haría zoom al escribir) y el texto mínimo es de 11 px.
- Tema, paleta y tamaño se guardan en el dispositivo, no en la cuenta.
- axe-core: sin fallas WCAG A/AA en 23 vistas por 4 temas (92 revisiones).

## Diseño final: papel y negro total

Tras ver los renders se eligió un solo diseño en blanco, negro y gris, que sustituye a las paletas anteriores
(la comparación de arriba queda como registro) y al azul noche.

- **Claro:** el mismo diseño que el oscuro con los colores al revés: fondo blanco y tarjetas gris muy claro (desde la v20; antes eran líneas finas sin tarjetas).
- **Oscuro, negro total:** fondo #000, tarjetas #111 y botones blancos.
- **Macros:** tres tonos (negro, #5e5e5e y #8f8f8f en claro; blanco, #c4c4c4 y #8f8f8f en oscuro), de 3:1 o más
  contra el fondo y siempre con nombre y valor escritos, porque el tono solo no basta para identificarlos.
- **Verde solo para "hecho":** serie marcada, ejercicio completo, descanso terminado, meta de agua cumplida,
  metas en regla y datos al día. Ámbar y rojo quedan solo para avisos y errores.
- Los reportes se imprimen en claro con cualquier tema.
- axe-core: sin fallas WCAG A/AA en 23 vistas por 2 temas (46 revisiones).

![Diseño final](ux/papel-negro.png)

## Vidrio líquido y verde más claro

- **Flotan y desenfocan de verdad:** barra inferior, descanso, mensajes y aviso de versión (relleno del 30 al 38 %).
- **Botones:** mismo relleno translúcido y canto brillante, sin desenfoque propio. Detrás solo hay color liso, así que se
  vería igual, y decenas de filtros harían lento el deslizamiento.
- **Palomita hecha:** verde claro (#97e9bf en claro, #8debbd en oscuro) con la ✓ en verde muy oscuro.
- **Revisado en WebKit** (WebKitGTK 2.52, misma familia de motor que Safari): 13 vistas por 2 temas. El contraste de los
  textos sobre las barras, medido en píxeles mientras el contenido pasa por debajo, nunca baja de 5.2:1.
- Con "Reducir transparencia", o sin soporte de desenfoque, las barras se vuelven sólidas.
- Límite: la refracción del vidrio de iOS (la imagen que se dobla en el borde) no existe en Safari para páginas web.

![Vidrio](ux/vidrio.png)

## Reagrupar sin quitar

Cada pantalla deja a la vista lo que se usa a diario y pone el detalle a un toque. No se eliminó ninguna función.

- **Hoy:** macros en tres columnas, sueño y peso en un renglón cada uno, y los avisos en un solo renglón de sugerencias.
- **Entreno:** la rutina de hoy en grande; las demás en renglones que se abren, con botón para empezar.
- **Comida:** cada comida es un renglón con su total; al tocarla salen los alimentos.
- **Progreso:** una gráfica que cambia entre peso, grasa y músculo, y todos los historiales juntos.
- **Perfil:** tu cuerpo arriba y los ajustes en tres grupos.
- **Encabezado:** se desliza con la página en vez de quedar fijo; las pantallas interiores llevan botón Volver.
- **Carga:** press de banca de frente; la barra sube con el avance real (inicio, sesión, perfil, primera pantalla).

![Pantallas](ux/reagrupado.png)

Por comprobar en un iPhone real: el difuminado bajo la hora, la altura de la barra de abajo mientras carga y la
velocidad del lector de fotos.

## Asistente (v21)
- **Botón** de 60 px sobre la barra, en la zona del pulgar. Se esconde al bajar para no tapar contenido y cada pantalla deja espacio al final.
- **Número** en lugar de tarjetas o globos: avisa sin interrumpir y se borra al abrir *Mi semana*.
- **Nada se guarda sin confirmar** y siempre hay *Deshacer*: un error de la IA cuesta un toque, no un dato equivocado.
- **Lo que no es seguro se marca** (*supuesto*, *estimado*, *aprox.*) con palabra y color.
- Toques de 44 px o más. El teclado no sale al abrir y se cierra al enviar; el encabezado se encoge al escribir. Si falla la red, el mensaje se queda en la caja.
- **Ícono**: contorno LED verde sobre negro. En modo claro, dentro de la app, la pesa es negra y plana.
