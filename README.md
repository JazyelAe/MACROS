# Macros

PWA personal para iPhone que reúne entrenamiento, macros, agua, sueño y metas.
HTML, CSS y JavaScript sin framework, Firebase (plan gratuito Spark), Google Apps Script y GitHub Pages. **Costo cero.**

- Requerimientos: [docs/REQUERIMIENTOS.md](docs/REQUERIMIENTOS.md)
- Arquitectura: [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md)
- Plan por fases: [docs/PLAN.md](docs/PLAN.md)
- Estudio de experiencia de usuario: [docs/ESTUDIO-UX.md](docs/ESTUDIO-UX.md)
- Seguridad: [docs/SEGURIDAD.md](docs/SEGURIDAD.md)

## Estado
| Fase | Contenido | Estado |
|---|---|---|
| 1 | Base, instalación, cuenta, invitaciones, perfil, sin conexión, actualización | ✅ |
| 2 | Entrenamiento (rutinas, heavy duty, descanso, historial, récords, calculadora). Importar de Hevy: pendiente de un CSV real | ✅ |
| 3 | Macros: buscador (160 alimentos USDA en español), alimentos propios, recetas, escáner de código de barras, recientes/favoritos, repetir comida, ajuste adaptativo semanal | ✅ |
| 4 | Agua (meta por peso, botones de vaso, deshacer, racha) y sueño (dormir/desperté, siestas, deuda, regularidad) | ✅ |
| 5 | Metas (peso, % grasa, fuerza, frecuencia, volumen, cardio, habilidades), hitos, fases encadenadas, revisión semanal | ✅ |
| 6 | Reportes semanales/mensuales/anuales con comparación y gráfica, PDF, respaldo JSON/CSV y restauración | ✅ |
| 7 | Pulido, documentación y pruebas de extremo a extremo de todas las fases | ✅ |
| 8 | Asistente con IA, plan por etapas, *Mi semana* y avisos al teléfono (se activan en el servidor, paso 6) | ✅ |
| 9 | Subir una rutina en PDF, Word o foto; revisión de seguridad, velocidad y experiencia de uso | ✅ |
| 10 | Los 254 ejercicios redibujados con su movimiento, avisos de amigos que llevan a la interacción y widgets para teléfono y reloj | ✅ |
| 11 | Pantalla de carga con el press de banca, burbuja del entrenamiento en curso y cambio de nombre de usuario cada 15 días | ✅ |
| 12 | Fluidez: 27 mejoras de movimiento, gestos y orden ([estudio](docs/ESTUDIO-UX.md)) | ✅ |
| 13 | Los 254 ejercicios con cada músculo a la vista y encendido al trabajar, sobre negro o blanco según el tema; sonido al terminar el descanso; resumen del año con música | ✅ |
| 14 | Respaldo automático de los martes, control de quién tiene acceso y *Amigos* al instante | ✅ |
| 15 | Cardio con cronómetro y sus datos, dentro del entrenamiento o aparte; sonido al completar una serie | ✅ |
| 16 | Android igual que iPhone y guías de primera vez en cada pantalla | ✅ |

Pendiente (v2 o a la espera de datos): importar de Hevy (falta un CSV real), editar rutinas desde el chat, paleta INAOE (opcional), comparación agrupada y exportar imagen.

## Uso: guías de primera vez
La primera vez que alguien abre cada pantalla, la app oscurece todo menos el botón que toca usar y dice qué hacer. Tocar lo iluminado funciona de verdad; al volver, la guía sigue donde iba. *Saltar* cierra la de esa pantalla y *No mostrar más guías*, todas. Salen solas en cuentas de menos de 30 días; a cualquiera, con *Configuración → App → Ver las guías otra vez*. Se recuerdan por teléfono: en uno nuevo vuelven a salir.

## Uso: entrenamiento
1. **Entreno → Ajustes**: escribe tu plantilla heavy duty (porcentajes y repeticiones de aproximación, % del back-off), tu rango de repeticiones, descansos por tipo de serie, incrementos y discos. Los valores que trae son genéricos.
2. **Entreno → + Nueva rutina**: nombre, días de la semana y ejercicios (254 con dibujos animados, filtros y selección múltiple; escribe *Smith* para ver los de esa máquina). Cada uno puede ser *Heavy duty* (aproximaciones + serie al fallo + back-off; el 2.º ejercicio del mismo músculo usa la variante corta) o *Libre* (n series). Elige una superserie (A a E) para encadenarlos. Cada ejercicio es un renglón: tócalo para abrirlo, y deja el dedo encima y arrástralo para cambiarlo de lugar.
   - **¿Ya la tienes en un archivo?** *Entreno → Subir*: un PDF, un Word (.docx), un texto o hasta 3 fotos. La app arma las rutinas con su nombre, días, ejercicios, series, repeticiones, peso, RIR, descansos, superseries y notas, y te las enseña para corregir antes de guardar. Lo que no quedó claro sale marcado. Un ejercicio que no está en la biblioteca se crea con su músculo y equipo.
   - **Se lee en tu teléfono.** Con *Leer con IA* encendido (se puede apagar), las fotos y lo que no se entendió se mandan a Groq; un archivo que se leyó bien no se manda. Son 8 lecturas con IA al día.
   - **Ordenarlas**: en *Mis rutinas*, abre una y usa *Mover* ↑ ↓.
   - Lo que indique la rutina aparece en cada ejercicio al entrenar y su descanso es el que corre. Para cambiarlo: *Editar rutina*, abre el ejercicio y toca el renglón de series y repeticiones.
3. **Hoy → Empezar entrenamiento**: cada ejercicio es una tabla. Toca el peso o las reps y escribe; toca *Anterior* para copiar la vez pasada; **✓** marca la serie y arranca el descanso. Toca el número de la serie para cambiar su tipo (A aproximación, F fallo, D drop, B back-off), anotar el RIR o quitarla. **⋯** mueve, reemplaza o quita el ejercicio. Al cambiar el peso de la serie al fallo se recalculan las demás.
4. Si cierras la app a media sesión, al abrirla vuelve a la sesión. Funciona sin conexión y se sincroniza después.
   - **Burbuja**: si te cambias de pantalla sin terminar, la pesita se vuelve una burbuja con un aro que marca el descanso y tus series. Tócala y se abre completa: ahí registras la serie que toca (peso, repeticiones, *Serie hecha*), ajustas el descanso y, con el botón de arriba, te deslizas entre *Entrenamiento* y *Asistente*. En una superserie va alternando. Se arrastra a donde no estorbe; suéltala en la ✕ y se guarda en la orilla.
   - **Al salir de la app**: ningún teléfono deja que una app web dibuje encima de las demás. Lo más cercano es un aviso que se pone solo al salir a media rutina, sin sonar, y se quita al volver: tócalo y regresas a tu serie. En Android trae un botón por modo. Se ofrece la primera vez que abres la burbuja y se apaga en *Perfil → Configuración → Avisos*. Lo pone tu teléfono, así que sale también sin internet.
   - **Fin del descanso**: con la app abierta suena un acorde que sube, encima de tu música, también en audífonos. Al marcar una serie suena otro, corto y más suave. Si usas otra app o bloqueas el teléfono, llega un aviso con sonido y te dice qué sigue. Se ofrece en tu primer descanso y se cambia en *Perfil → Configuración → Avisos*, donde también puedes oír los dos sonidos y apagarlos.
5. **Terminar** guarda el resumen, los récords y la memoria de cada ejercicio, y te lo enseña en su propia pantalla, con *Publicar* a la mano. La próxima vez verás "Antes" y una sugerencia de doble progresión.

### Cardio
- **Dentro del entrenamiento**: *+ Cardio* y elige entre caminadora, correr, caminar, bicicleta fija o de calle, elíptica, escaladora, remadora, cuerda, natación u otro. *Empezar* echa a andar el cronómetro y al pausarlo se llenan los minutos; también los puedes escribir. Según la actividad anotas distancia, km/h, inclinación, nivel, pisos, metros o saltos y, si quieres, pulso, calorías y esfuerzo. Con los minutos y la velocidad, la app calcula la distancia.
- **En una rutina**: agrégalo como cualquier ejercicio (filtro *Cardio*) y pon cuántos minutos toca. Al subir una rutina en archivo, «Caminadora 30 min» cae solo en su lugar.
- **Aparte**: *Entreno → Cardio → +*. Con cronómetro (sigue aunque cierres la app) o a mano, también de días pasados. Tocando *Cardio* ves los minutos de la semana, cuánto falta para tu meta y lo de los últimos 90 días; toca uno para corregirlo o borrarlo.
- Suma a tu meta de cardio y a los reportes. No cuenta como series, volumen ni racha, y tus amigos solo ven el tiempo y la distancia de lo que publiques.

Limitaciones honestas: fuera de la app, el iPhone la duerme y el aviso del descanso lo manda el servidor: necesita internet, puede llegar uno o dos segundos tarde y sirve para descansos de hasta 5 minutos. Con el iPhone en silencio, el sonido puede no oírse por la bocina. Una PWA no lee Apple Salud.

## Uso: comida y macros
1. **Progreso → Metas → Diarias** (también desde *Perfil → Configuración*): proteína, carbohidratos y grasa. Las calorías son P×4 + C×4 + G×9 (o un valor fijo). Ahí mismo: meta de agua y horas de sueño.
2. **Comida → + Comida**: busca (“tortilla”, “pollo”…), toca el alimento, elige gramos o la porción y **Agregar**. Sigue agregando a la misma comida; **Listo** al terminar.
3. **Recientes** recuerda la última cantidad: + Comida → alimento → Agregar (3 toques). Marca ☆ para Favoritos.
4. **Escanear** (en Hoy y en Comida): apunta la cámara a la etiqueta. Si el producto no está en tus alimentos se busca en Open Food Facts y se guarda como tuyo; si no existe, lo capturas una vez (por 100 g o por porción). Sin cámara puedes escribir el código.
5. **Mis alimentos y recetas**: crea recetas con ingredientes crudos, porciones y (opcional) el peso cocido.
6. **Otro día**: desliza la pantalla de lado o usa las flechas. **Repetir comida** copia una comida de otro día. Toca una comida para cambiar hora, moverla al día anterior o borrarla; toca un alimento para cambiar gramos o quitarlo.
7. **Ajuste adaptativo**: con 14 días de registros (comida ≥5 días/semana, peso ≥4 días/semana) y una meta de peso activa, Hoy te propone una vez por semana subir o bajar calorías (máximo ±150, nunca bajo 1,500). Tú decides.

## Uso: foto de la comida
La puede usar cualquiera con acceso, desde la v35. Para dejarla solo al administrador: `FOTOS_PARA_TODOS = false` en `apps-script/Macros.gs`.

1. **La tarjeta**: *Configuración → Foto de comida* la baja para imprimir. Al 100 %, en cartulina opalina **mate**; o en PVC tamaño credencial (CR80), también mate. El marco negro debe medir 80 × 48 mm; si tu impresora lo cambió, escribe ahí cuánto mide.
2. **Tus trastes**: mide una vez el vaso, el plato y el tazón que más usas. Con eso las bebidas y las sopas salen mejor.
3. **Tomarla**: *Hoy* o *Comida → Foto*. Una desde arriba con la tarjeta junto al plato y, si quieres, otra de lado para las alturas. Si usas báscula de cocina, que se lea el número: es lo más exacto.
4. **Aclarar**: el asistente enseña lo que vio y pregunta solo lo que cambia la cuenta. Contesta, toca un renglón para corregirlo y *Agregar al día*. El agua se va a tu agua.
5. **Si no contestas**, queda *por aclarar*: no cuenta en tus macros, sale en Hoy y en la pesita, y puede avisarte a las 4 y a las 9 de la noche.
6. **Aprende**: recuerda cuánto te sirves de cada cosa y cuánto se equivoca la foto contigo. Mejora desde la tercera vez que registras un alimento.
- **Límites**: 12 fotos al día por persona y, entre todos, más o menos una por minuto y unas 30 al día (son los topes gratuitos de la IA). Si sale «La IA está ocupada», la foto se queda en el teléfono y se lee después con *Leerla ahora*. Es una estimación: el aceite, el azúcar y lo que queda tapado no se ven. La foto va a Groq para leerla y Macros no la guarda.

## Uso: agua, sueño, peso y metas
- **Agua** (Hoy): un toque por vaso; *Deshacer* durante 5 s. La meta es ml por kg de tu último peso + extra los días con entrenamiento (o una meta fija). Toca *Agua* para ver la racha y 14 barras: desliza el dedo sobre ellas para ver cada día; la tabla está en *Ver tabla*.
- **Sueño** (Hoy): *Dormir* y al levantarte *Desperté* (aunque la app se haya cerrado). La noche cuenta para el día en que despiertas. Toca *Sueño* para agregar o corregir noches y siestas, y ver tu deuda de 14 días, tu regularidad y las barras. Los días sin registro no cuentan como 0.
- **Peso** (Hoy, o *Progreso → Tu cuerpo* con su gráfica): opcionalmente % de grasa de tu báscula. Se usa la tendencia, no el pesaje suelto.
- **Metas** (*Progreso → Metas → A futuro*): cada una enseña su camino, con lo planeado, lo tuyo y el punto de hoy. Para crear una elige tipo, inicio, objetivo y fechas; la app calcula hitos semanales y avisa si el ritmo es arriesgado. *+ Fase siguiente* encadena otra meta que empieza cuando termina la actual. Las habilidades usan plantillas editables por niveles. Cada semana Hoy te muestra la revisión de las metas atrasadas o adelantadas con opciones (mover fecha, replanear, ±100 kcal) o *Ninguna*.

- **Peso, grasa y músculo**: escríbelos en *Perfil → Configuración (botón de arriba a la derecha) → Tu cuerpo* o en *Progreso → Registrar*. Llena solo lo que tengas.
- **Subir estudio** (*Perfil → Configuración*): un PDF, un Word (.docx) o una foto. La app busca peso, % de grasa, músculo, grasa visceral y la fecha, te enseña la frase de donde salió cada valor y tú corriges antes de guardar. Se guarda **con la fecha del estudio** y sale como rombo en las gráficas de *Progreso*. El archivo se lee en el teléfono: no se envía ni se guarda. La primera vez necesita internet para bajar el lector (unos 8 MB); después funciona sin conexión. En fotos puede confundir un número: compáralos.
- *Hoy → Sugerencias* junta el ajuste de calorías, la revisión de metas y el recordatorio de respaldo.

## Uso: calendario, perfil y amigos
- **Calendario** (Entreno): cada día entrenado lleva el gris y las siglas de su rutina. Toca un día para ver lo que hiciste y desliza de lado para cambiar de mes. Se distinguen seis grises; de la séptima rutina en adelante el día va con borde punteado y sus siglas.
- **Tu perfil** (Perfil): foto, nombre de usuario único, una frase, lo que publicas, calendario y récords. Se crea la primera vez que entras. Tus ajustes están en el botón de arriba a la derecha.
- **Nombre de usuario**: en *Editar perfil*. Dice al momento si está libre y pregunta antes de cambiarlo. Se cambia **una vez cada 15 días** (el primer cambio, cuando quieras); durante ese tiempo tu nombre anterior queda apartado para que nadie se haga pasar por ti, y a tus amigos les sale en *Novedades*.
- **Publicar**: al terminar un entrenamiento (o desde el historial) toca *Publicar*; el texto y hasta 3 fotos son opcionales. Tus amigos ven los ejercicios con todas sus series; tus notas no se publican. Las fotos se reducen en el teléfono y pierden su ubicación antes de subir.
- **Al abrir *Amigos*** sale de inmediato lo último que viste, también sin internet. Lo nuevo entra solo, arriba y ya con su foto. Si ya ibas bajando no se mueve nada: sale un botón, *2 nuevas*, y entran al subir. La primera vez en un teléfono espera a internet.
- **Lo que publican tus amigos** (*Amigos*): cada ejercicio con cuántas series llevó; si hay fotos, deslízalas: la segunda es la lista. Toca el entrenamiento para verlo completo y, ahí, un ejercicio para desplegar su animación y *Mi estadística*: tu mejor peso junto al suyo y cómo has subido, que solo ves tú. Las publicaciones de antes de la v29 solo guardaban la mejor serie: se completan solas cuando su dueño abre la app.
- **Amigos**: toca el número de *amigos* en tu perfil para ver la lista; al abrir a cada quien puedes compararte. Se agregan con tu código o con tu enlace (*Perfil → Mi código*): que lo escaneen, o tócalo en *Compartir* para mandarlo por mensaje. Te llega una solicitud y tú decides. En el iPhone un enlace abre Safari y no la app instalada: ahí se copia, y en Macros se toca *Mi código → Pegar un enlace*. *Cambiar mi código* deja inservibles el QR y el enlace anteriores; quitar a alguien corta el acceso de los dos.
- **Foto de perfil**: al elegirla la mueves y la acercas para recortarla. Toca la tuya o la de un amigo para verla en grande.
- **Mis récords** (arriba en tu perfil): los 3 que elijas, con lo que subieron en 30 días.
- **Racha**: cada día que entrenas suma y la llama enciende a los 3 días; crece a los 7, 30 y 100. Los descansos de tus rutinas no la rompen: se rompe si te saltas un día que tocaba, salvo que lo cambies por el de antes o el de después. Sin días asignados puedes descansar hasta 2 seguidos. Abajo están la cuadrícula de 4 meses y el resumen del mes.
- **Músculos de la semana** (Progreso): cuerpo de frente y de espalda con 69 músculos por separado, cada uno más verde con más series. El que ayuda cuenta media serie. Toca uno para saber cuál es, con qué grupo se cuenta y qué ejercicios lo trabajaron. La app cuenta 14 grupos: los músculos sin número propio (infraespinoso, serrato, tibial…) se pintan con el suyo, y el cuello se queda en gris porque no hay ejercicios que lo trabajen; desliza de lado para ir a otra semana; también sale en el reporte semanal. **Solo lo ves tú.**
- **Qué ven tus amigos**: tu perfil, tus publicaciones, tu calendario, tu racha, tus récords y cuánto entrenaste cada día (series, volumen y minutos). **Nunca** tu peso, comidas, sueño, estudios, músculos ni notas.
- **Comparar**: tabla por ejercicio y duelo uno a uno. *Fuerza total* usa kilos (1RM estimado o mejor peso). *Fuerza relativa* usa puntos DOTS (peso corporal y sexo) y solo aparece quien la activa: con los puntos y los kilos alguien podría calcular su peso aproximado. Solo se comparan los ejercicios de la biblioteca que tengan peso.
- **Novedades** (la campana de tu perfil): a quién le gustó lo que publicaste, quién comentó, te respondió donde comentaste o aceptó tu solicitud, y en qué entrenamiento; también quién cambió de nombre de usuario. Tócala y llegas directo: la publicación se abre con ese comentario, o con quiénes le dieron Me gusta, resaltado. Con verlas basta: el número se quita solo.
- **Al teléfono**: actívalo desde *Novedades* o en *Perfil → Configuración → Avisos*, aparte del resumen de la semana. Tocar el aviso abre lo mismo. Si alguien quita y vuelve a dar Me gusta, no suena dos veces.
- Lo social no va en el respaldo. Al eliminar la cuenta se borra todo, incluidos tus comentarios en publicaciones de otros.

- **Reportar y bloquear**: los tres puntos en un perfil, una publicación, un comentario o una solicitud. Al bloquear dejan de ser amigos y esa persona ya no puede buscarte; no se le avisa. *Configuración → Personas bloqueadas* las desbloquea. Los reportes le llegan al administrador en *Invitaciones y acceso*, donde puede quitar lo reportado.

## Uso: asistente
- **Abrirlo**: botón redondo con la pesa, abajo a la derecha. Está siempre a la vista, también al entrenar: nunca se esconde solo.
- **Esconderlo**: deslízalo a la derecha y queda una barrita en el borde, que se enciende en verde si hay algo nuevo. Jálala a la izquierda, o tócala, para sacarlo. Se queda como lo dejes, aunque cierres la app. También se cambia en *Perfil → Configuración → Apariencia y letra*.
- **Entrenando**: pregúntale si subes el peso, cuánto descansar o con qué cambiar un ejercicio. Contesta con tus series de hoy, lo que pide tu rutina y lo de la vez pasada.
- **Comida**: escribe lo que comiste como te salga, una comida o el día completo ("desayuné 3 huevos con 2 tortillas, a las 3 comí…"). Sale una tabla con cada alimento y **nada se guarda hasta que toques *Agregar***. Toca un renglón para cambiar gramos o alimento, y la hora para moverla; *Corregir* lo hace por escrito. Después de guardar puedes *Deshacer*.
- **De dónde salen los macros**: la IA solo identifica el alimento y la cantidad; los números son de la tabla de la app. *supuesto* = no lo dijiste y se asumió. *estimado* = no está en la tabla y el valor es aproximado.
- **Hora**: si no la dices, usa la de ahora o la de costumbre en esa comida, marcada *aprox.*
- **Cambios**: "pesé 79.4", "sube mi proteína a 160", "dormí de 11 a 6", "mi meta es 75 kg". Ves el antes y el después y confirmas. No acepta metas de menos de 1,500 kcal.
- **Plan por etapas**: "quiero bajar grasa y luego subir músculo" arma etapas con fecha. Al terminar una, *Mi semana* propone la siguiente con sus calorías.
- **Mi semana**: números, logros, qué mejorar y lo que toca decidir. El número verde avisa que hay algo nuevo. No usa IA: son reglas de la app, y funciona aunque el chat no esté activado.
- **Avisos**: un resumen los domingos entre 7 y 8 p. m., aunque la app esté cerrada. Se activan en *Mi semana* o en *Perfil → Configuración → Avisos*. Nunca muestran tu peso ni tu grasa. En el iPhone requieren iOS 16.4 o posterior y la app instalada.
- **Límites**: 15 mensajes al día por persona (las lecturas de rutinas se cuentan aparte). Solo habla de comida, entrenamiento, cuerpo, sueño y metas. No es consejo médico.
- **Qué sale del teléfono**: tu mensaje, la lista de alimentos (con los tuyos) y un resumen (tu día, tus metas, último peso, sueño y semana; si estás entrenando, también esas series), sin tu nombre ni tu correo, van a Groq para responder. Lo que escribas en el mensaje va tal cual.

## Uso: widgets
- *Perfil → Configuración → Widgets → Crear mi widget*. Enseña tus kcal, proteína, agua y el entreno de hoy. La pantalla detecta tu teléfono y da los pasos de tu reloj; arriba se puede cambiar.
- **Por qué hacen falta otras apps**: una app web no puede poner widgets por sí sola, ni en iPhone ni en Android. Se usan apps gratuitas de la tienda, que leen tus números con una dirección secreta.

| Aparato | App | Qué se pone |
|---|---|---|
| iPhone (inicio y bloqueo) | [Scriptable](https://apps.apple.com/app/scriptable/id1405459188), gratis | Un widget ya diseñado: se copia el código y se pega |
| Apple Watch | [Complica](https://apps.apple.com/app/complica/id6769922711), gratis con 2 datos | Un dato en la carátula |
| Android | [KWGT](https://play.google.com/store/apps/details?id=org.kustom.widget), gratis con anuncios en su app | Un texto por dato, con la fórmula que se copia |
| Galaxy Watch (Wear OS) | [Complica](https://play.google.com/store/apps/details?id=com.tridana.complica), gratis con 2 datos | Un dato en la carátula |

- Se ponen al día cada 15 minutos, más o menos: lo decide el teléfono.
- **Privacidad**: la dirección solo enseña números del día, metas y el nombre de la rutina que toca; nunca tu nombre, tu peso ni lo que comiste. Quien la tenga puede verlos, así que no la compartas. *Dejar de usar widgets* la apaga, y crear otra invalida la anterior.

## Uso: reportes
Progreso → Reportes. Se generan solos al abrir la app cuando cierra una semana (lunes a domingo), un mes o un año; si corriges un día pasado, ese periodo se recalcula. Cada reporte compara contra el periodo anterior y trae una gráfica de los últimos 8. **Exportar PDF** abre la hoja de impresión de iOS: pellizca la vista previa hacia afuera y comparte/guarda el PDF.

**La última rep** es el resumen del año, con música. Sale solo del **30 de diciembre al 10 de enero**: se ofrece una vez al abrir la app y queda una tarjeta en *Hoy*. Son hasta once pantallas: días entrenados y tu mejor racha, el peso que moviste, tu ejercicio y tu músculo del año, récords, mejor mes, lo que comiste y qué tipo de atleta fuiste; al final, una tarjeta para compartir (nunca lleva tu peso, calorías ni sueño). Toca a la derecha para adelantar, a la izquierda para regresar y deja el dedo para detenerlo. Salen solo las pantallas que tienen datos suficientes, y hacen falta tres entrenamientos en el año. El administrador puede ver el suyo antes en *Perfil → Configuración → Invitaciones*.

## Instalar en el iPhone
1. Abre `https://jazyelae.github.io/MACROS/` en **Safari**.
2. Toca **Compartir** → **Agregar a inicio** → **Agregar**.
3. Abre **Macros** desde el ícono y **entonces** crea tu cuenta o inicia sesión.
   Safari y la app instalada no comparten sesión ni datos: si inicias sesión en Safari, tendrás que hacerlo otra vez en la app.
4. Escribe tu código de invitación.

## Instalar en Android
El enlace de la app abre los pasos según el navegador; el inicio de sesión sale después.
1. Abre `https://jazyelae.github.io/MACROS/` en **Chrome**.
2. Si aparece **Instalar Macros**, tócalo. Si no (Chrome lo ofrece después de un toque y unos 30 segundos), toca **⋮** → **Instalar y crear acceso directo** → **Instalar**. En versiones anteriores dice *Agregar a la pantalla principal*.
3. Abre **Macros** desde el ícono y crea tu cuenta o inicia sesión.

En Samsung Internet y Firefox los pasos cambian y la app los dice. Dentro de Instagram o Facebook no se puede instalar: ahí ofrece copiar el enlace para abrirlo en Chrome. Si llegaste con el enlace de un amigo, su invitación sale al abrir la app ya instalada.

## Seguridad: qué es público y qué no
- La configuración web de Firebase (`js/config.js`) **es pública por diseño**: solo identifica el proyecto. Cualquiera la ve al abrir la app.
- Lo que protege tus datos son las **reglas de Firestore** (`firestore.rules`): solo tú, con sesión iniciada y con invitación aceptada, puedes leer o escribir `users/<tu uid>`. Las reglas también validan cada campo.
- **Secretos de verdad**: la clave JSON de la cuenta de servicio y la clave de Groq. Viven **solo** en Propiedades del script de Apps Script. Nunca las subas al repo (`.gitignore` ya bloquea los nombres típicos).
- Sin Cloud Functions no se puede impedir que alguien cree una cuenta de Firebase Auth, pero sin invitación no puede leer ni guardar nada.
- Qué se revisó, qué se corrigió y qué queda en tus manos: [docs/SEGURIDAD.md](docs/SEGURIDAD.md).

---

## Guía de configuración (Windows / PowerShell)

Necesitas: cuenta de Google, cuenta de GitHub, [Git para Windows](https://git-scm.com/download/win) y [Node.js LTS](https://nodejs.org/).

### 1. Repositorio y GitHub Pages
1. En GitHub crea el repositorio **público** `macros` (vacío).
2. Clónalo y entra a la carpeta:
   ```powershell
   cd $HOME\Documents
   git clone https://github.com/JazyelAe/MACROS.git
   cd MACROS
   ```
3. Cuando el código esté en `main`: GitHub → **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
   La URL será `https://jazyelae.github.io/MACROS/` (tarda 1–2 minutos).

### 2. Proyecto de Firebase (nuevo, separado de otras apps)
1. Entra a <https://console.firebase.google.com> → **Agregar proyecto** → nombre `macros` (o el que quieras). Google Analytics: **no** es necesario. Queda en plan **Spark** (gratis, sin tarjeta).
2. **Authentication → Comenzar → Método de acceso → Correo electrónico/contraseña → Habilitar → Guardar.**
3. **Authentication → Configuración → Dominios autorizados → Agregar dominio →** `jazyelae.github.io`.
4. **Firestore Database → Crear base de datos →** modo **producción**, ubicación `nam5 (us-central)` (no se puede cambiar después).
5. **Configuración del proyecto (⚙) → Tus apps → Web (`</>`) →** apodo `macros` → Registrar. Copia los valores `apiKey`, `authDomain`, `projectId` y `appId` en `js/config.js`:
   ```powershell
   notepad js\config.js
   ```

### 3. Publicar las reglas de Firestore
Opción A (consola): **Firestore → Reglas**, pega el contenido de `firestore.rules` → **Publicar**.

Opción B (PowerShell):
```powershell
npm install
npx firebase login
npx firebase deploy --only firestore:rules --project <tu-project-id>
```

### 4. Backend de invitaciones (Apps Script)
1. **Firebase → ⚙ → Cuentas de servicio → Generar nueva clave privada.** Se descarga un `.json`. **No lo pongas en la carpeta del repo.**
2. Abre <https://script.google.com> → **Nuevo proyecto** → nómbralo `Macros backend`.
3. Pega el contenido de `apps-script/Macros.gs` en `Código.gs`.
4. **Configuración del proyecto (⚙) → Mostrar el archivo de manifiesto "appsscript.json"** → reemplázalo con `apps-script/appsscript.json`.
5. **Configuración del proyecto → Propiedades del script → Agregar:**
   - `SERVICE_ACCOUNT` = todo el contenido del `.json` del paso 1 (ábrelo con `notepad` y copia todo).
   - `FIREBASE_API_KEY` = el `apiKey` de `js/config.js`.
   - `ADMIN_EMAIL` = tu correo (con el que te registrarás en la app).
6. **Implementar → Nueva implementación → Aplicación web**. Ejecutar como: **Yo**. Acceso: **Cualquier usuario** → Implementar → autoriza. Copia la **URL** (termina en `/exec`) en `APPS_SCRIPT_URL` dentro de `js/config.js`.
7. Prueba: en el editor elige la función `probarConfiguracion` → **Ejecutar**. El registro debe decir "Token OK".
8. Borra el `.json` descargado cuando termines (ya está guardado en Apps Script).

Cuando cambies `Macros.gs`: **Implementar → Administrar implementaciones → ✏ → Versión: Nueva → Implementar** (la URL no cambia).

### 5. Publicar y crear tu cuenta de administrador
```powershell
git add .
git commit -m "Configura Firebase y Apps Script"
git push
```
1. Instala la app en el iPhone (sección de arriba) y **crea tu cuenta** con el correo de `ADMIN_EMAIL`. Te pedirá un código: déjala en esa pantalla.
2. En Apps Script elige `hacerAdminInicial` → **Ejecutar**.
3. En la app toca **"Ya me dieron acceso: comprobar"**. Entrarás como admin.
4. Para invitar a alguien: **Perfil → Configuración → Invitaciones y acceso (admin) → Crear código**. El código se muestra una sola vez.
5. Para sacar a alguien: en la misma pantalla, **Personas con acceso → Quitar**. Al abrir la app ya no entra (si la tiene abierta, puede tardar hasta una hora), sus amigos dejan de verle y se apagan sus avisos y widgets. Sus datos no se borran: con **Devolver**, o con un código nuevo, regresa con los mismos amigos.
6. En Apps Script elige `instalarRespaldos` → **Ejecutar**, una sola vez: programa la copia de los martes a las 3 a. m. Para no esperar al martes, ejecuta también `respaldosSemanales`.

**Aviso de privacidad.** Quien crea su cuenta debe aceptarlo, y todos lo leen en *Configuración → Aviso de privacidad*. En *Configuración → Invitaciones y acceso* escribe quién responde por los datos, su correo y su domicilio: la ley mexicana lo pide y no debe ir en el código, que es público. El texto está en `js/privacidad.js`; si cambias qué datos se usan o a dónde van, cámbialo y sube `VERSION_AVISO`: a quien ya lo había aceptado se le vuelve a enseñar.

### 6. Activar el asistente y los avisos (opcional)
1. **Clave de la IA**: entra a <https://console.groq.com>, crea tu cuenta (plan gratis, sin tarjeta) y en **API Keys → Create API Key** copia la clave.
2. **Clave de avisos**: Firebase → ⚙ **Configuración del proyecto → Cloud Messaging → Certificados push web → Generar par de claves**. Copia la que se muestra (es pública).
3. Apps Script: pega el `Macros.gs` y el `appsscript.json` nuevos y guarda.
4. **⚙ → Propiedades del script → Agregar**: `GROQ_API_KEY` = la del paso 1; `VAPID_PUBLICA` = la del paso 2.
5. Elige la función `instalarAvisosSemanales` → **Ejecutar** y autoriza. Una sola vez.
6. **Implementar → Administrar implementaciones → ✏ → Versión: Nueva → Implementar**.
   Para que recuerde las comidas por aclarar, ejecuta una vez `instalarRecordatorios`.
7. En el iPhone: abre el asistente → *Mi semana* → **Activar avisos** → **Enviar prueba**.

---

## Desarrollo local
```powershell
npm install
npm test               # pruebas de lógica y del backend (simulador de Apps Script)
npm run test:reglas    # reglas de Firestore en el emulador (requiere Java 11+)
```
Probar la app contra los emuladores (sin tocar tu proyecto real):
```powershell
npx firebase emulators:start --only auth,firestore --project demo-macros
# en otra terminal:
npm run servir
# abre http://localhost:3000/?emu=1
```
Pruebas de extremo a extremo (Chromium tamaño iPhone, con conexión y sin conexión), con lo anterior corriendo:
```powershell
npx playwright install chromium   # solo la primera vez
node pruebas/e2e/fase1.mjs docs/capturas
node pruebas/e2e/fase2.mjs docs/capturas
node pruebas/e2e/fase3.mjs docs/capturas   # macros (Open Food Facts simulado solo en la prueba)
node pruebas/e2e/fase4.mjs docs/capturas   # agua y sueño
node pruebas/e2e/fase5.mjs docs/capturas   # metas y ajuste adaptativo
node pruebas/e2e/fase6.mjs docs/capturas   # reportes y respaldo
node pruebas/e2e/ux.mjs docs/capturas      # selector con dibujos, tabla de series y atajos del escáner
node pruebas/e2e/escaner.mjs docs/capturas # lector con cámara simulada (video con un EAN-13)
node pruebas/e2e/apariencia.mjs docs/capturas # tema y tamaño de letra
node pruebas/e2e/alertas.mjs docs/capturas # preguntas de la app y barra de vidrio
node pruebas/e2e/musculos.mjs docs/capturas # músculos de la semana, racha y récords del perfil
node pruebas/e2e/social.mjs docs/capturas   # dos personas: QR con cámara simulada, feed, comparar y borrado
node pruebas/e2e/amigos.mjs docs/capturas   # publicación con fotos, entrenamiento completo, estadística, enlace y publicaciones de antes
node pruebas/e2e/instante.mjs docs/capturas  # Amigos al instante: lo guardado, lo nuevo, señal lenta, sin internet y lo que se borra
node pruebas/e2e/acceso.mjs docs/capturas    # quitar y devolver el acceso, y la copia de los martes, con el servidor de verdad contra los emuladores
node pruebas/e2e/asistente.mjs docs/capturas # chat con servidor simulado, confirmaciones, plan y Mi semana
node pruebas/e2e/estudios.mjs docs/capturas  # estudios en PDF, Word y foto
node pruebas/e2e/rutinas.mjs docs/capturas   # subir rutina: archivos reales y servidor de IA simulado
node pruebas/e2e/bordes.mjs docs/capturas    # casos límite: cambio de día, pantalla de 320 px, letra grande
node pruebas/e2e/velocidad.mjs                # abre con lo guardado en el teléfono y se actualiza sola
node pruebas/e2e/arranque.mjs                 # abre rápido con mala señal; dos teléfonos y permisos retirados
node pruebas/e2e/seguridad.mjs                # intentos de ataque: enlaces, datos de amigos y respaldos preparados
node pruebas/e2e/actualizacion.mjs
node pruebas/e2e/guia.mjs docs/capturas       # guías de primera vez: cada pantalla, pantalla chica, saltar, apagar y repetir
node pruebas/e2e/iguales.mjs docs/capturas    # la misma cuenta en Android y en iPhone: cada pantalla tiene lo mismo
node pruebas/e2e/instalar.mjs docs/capturas   # el enlace en Android, iPhone y computadora: pasos para instalar e invitación que espera
node pruebas/e2e/version.mjs                  # Configuración › Buscar actualizaciones: al día, nueva, sin internet y descarga que falla
node pruebas/e2e/carga.mjs                    # pantalla de carga: negra al abrir, con la repetición completa, y del color del tema adentro
node pruebas/e2e/burbuja.mjs                  # burbuja del entrenamiento
node pruebas/e2e/descanso.mjs                 # sonido al terminar el descanso y aviso fuera de la app
node pruebas/e2e/cardio.mjs docs/capturas     # cardio aparte y en el entrenamiento: cronómetro, historial, rutina y burbuja
node pruebas/e2e/resumen.mjs                  # resumen del año: fechas, invitación, recorrido e imagen ($env:CANAL='msedge' para revisar también la música)
node pruebas/e2e/navegar.mjs                  # cambio de pantalla, regresar donde ibas y tocar durante la animación
node pruebas/e2e/ventanas.mjs                 # ventanas que suben, se jalan y se van; señal al tocar
node pruebas/e2e/lados.mjs docs/capturas      # deslizar días, semanas y meses; Metas, Ejercicios y pantallas vacías
node pruebas/e2e/historia.mjs docs/capturas   # tarjeta a pantalla, editor que se arrastra, Progreso y camino de la meta
node pruebas/e2e/terminar.mjs docs/capturas   # empezar y terminar un entrenamiento; barras de Agua y Sueño
node pruebas/e2e/serie.mjs                    # la serie responde en el mismo toque, también en un teléfono lento
node pruebas/e2e/detalles.mjs                 # números que ruedan, «En línea», unidades y respaldo
node pruebas/e2e/pesita.mjs                   # la pesita siempre a la vista: solo tú la escondes
```
- `npm run servir` levanta la app con la misma política de seguridad que en producción; con `node tools/servir.mjs 3000 --como-pages` responde como GitHub Pages (comprimido y con caché), para medir velocidad.
- `js/vendor/firebase.js` es el SDK de Firebase empaquetado (sin CDN, funciona sin conexión). Para actualizarlo: `npm run vendor`. También genera `js/vendor/avisos.js` (Cloud Messaging), que se carga solo al activar los avisos.
- El cuerpo de Progreso (`img/cuerpo`, 1 MB, y `js/cuerpo-mapa.js`) se rehace con `python tools/cuerpo/exportar.py` (numpy y pillow, unos 4 minutos). Si cambia, súbele el número a `CACHE_IMG` en `sw.js`.
- La pantalla de carga son cuadros ya dibujados, sobre negro y sobre blanco (`img/carga`, 2.2 MB). Se rehacen con `node tools/carga/figura.mjs <carpeta>` y `node tools/carga/cuadros.mjs <carpeta>` en una computadora con tarjeta gráfica.
- Los íconos se generan con `npm run iconos` desde el dibujo de `js/ui/pesa.js`.
- `js/vendor/zxing.js` es el lector de códigos de barras y QR (y el generador de QR) ZXing (Apache-2.0), se carga solo al usarlo: `npm run vendor:zxing`.
- `js/vendor/lector/` son copias sin cambios de PDF.js y Tesseract.js con español (Apache-2.0, licencias en la carpeta); se descargan solo al subir el primer estudio: `npm run vendor:lector`.
- `datos/alimentos.json` se genera desde el CSV *SR Legacy* de USDA FoodData Central (dominio público) con `node tools/alimentos-usda.mjs <carpeta-del-csv>`; la lista curada en español está en `tools/alimentos-lista.mjs`.
- **Cada vez que cambies un archivo de la app, sube `VERSION` en `sw.js` y `VERSION_APP` en `js/config.js`** (una prueba cuida que sean iguales). La app mostrará "Nueva versión disponible" (nunca durante un entrenamiento).
- **Módulo nuevo**: agrégalo a `APP_SHELL` en `sw.js`.
- **Botón o pantalla que cambia**: revisa su guía en `js/guias.js`; un paso cuyo botón ya no existe se salta sin avisar, y `guia.mjs` lo detecta.

## Respaldo
Perfil → Configuración → **Respaldo**:
- **Copias automáticas**: cada martes a las 3 a. m. (con unos 15 minutos de margen) el servidor guarda una copia de los datos de cada persona, aunque no abra la app. Se conservan las últimas 8 y, si nada cambió, no se repite. *Restaurar* enseña primero qué se recupera. Viven en la misma base de Firebase: protegen de un borrado o un error, no de perder la cuenta de Google. Para eso es el archivo de abajo, que *Hoy* te recuerda una vez al mes.
- **Respaldo completo (JSON)**: todo (perfil, entrenos, rutinas, días, alimentos, recetas, metas, reportes). En el iPhone se abre *Compartir* → **Guardar en Archivos** (por ejemplo, iCloud Drive).
- **Tablas (CSV)**: diario, comidas y series, para Excel o Numbers (con acentos correctos).
- **Restaurar**: elige el JSON; primero ves cuántos datos se recuperan, se reemplazan o ya son iguales. No duplica (cada dato conserva su identificador) y no borra lo que no esté en el respaldo. Sirve también para pasar tus datos a otra cuenta.

## Lista de prueba en el iPhone real
Lo que no se puede probar en un navegador de computadora:
1. Instalar desde Safari (Compartir → Agregar a inicio) y abrir desde el ícono: sin barra de Safari, iconos y color correctos.
2. **Escáner**: Hoy → Escanear. Debe pedir permiso de cámara una vez; apunta a un código EAN de un producto: suena un pitido y abre la cantidad. Prueba también un producto que no exista (te pide capturarlo).
3. **Modo avión**: abre la app, registra agua, una comida desde Recientes y una serie; quita el modo avión y verifica que el indicador pase de "pendientes" a "En línea".
4. **Fin del descanso**: con música en tus audífonos marca una serie y espera: el sonido se oye encima y la música no se pausa. Repite con el iPhone en silencio. Luego acepta el aviso, marca otra serie y bloquea el teléfono: al terminar debe llegar con sonido y decir qué sigue. Si vuelves antes de que termine, no debe llegar. Al marcar cada serie debe oírse un acorde suave, también sobre la música.
5. **Sueño**: toca *Me voy a dormir*, cierra la app (deslizar hacia arriba) y al día siguiente *Desperté*.
6. **Respaldo**: descarga el JSON, guárdalo en Archivos y restáuralo: la vista previa debe decir "Iguales".
7. **PDF**: abre un reporte → Exportar PDF → en la vista previa, pellizca hacia afuera → Compartir → Guardar en Archivos.
8. **Actualización**: tras publicar una versión nueva, al volver a la app aparece "Nueva versión disponible" (no durante un entrenamiento). Si no sale, Configuración › Buscar actualizaciones la baja en ese momento.
9. **Código a mano**: Escanear → Escribir el código. La cámara se oculta y el campo queda arriba, con el teclado debajo.
10. **Estudio**: Perfil → Configuración → Subir estudio → Tomar foto. Compara los números, guarda y revisa que el rombo salga en *Progreso → Tu cuerpo* en la fecha del estudio. Repite en modo avión.
11. **Carga**: cierra la app por completo y ábrela: sobre negro, también en tema claro, se ve la repetición completa (baja en gris, toca el pecho y sube pintándose) en unos 3 segundos. Toca la pantalla: se apura. A media rutina va más rápida. Con mala señal o la primera vez en un teléfono, el último tramo sube lento hasta que termina. Ya adentro, en tema claro las cargas van sobre blanco: se nota al leer una rutina o al entrar a la cuenta.
12. **Vidrio**: desliza Hoy: el contenido se ve pasar detrás de la barra de abajo. Con *Reducir transparencia* activado en iOS la barra es sólida.
13. **Preguntas**: en un entrenamiento toca Descartar: sale una tarjeta de la app, no la alerta del sistema. Cancelar o tocar fuera no borra nada.
14. **Amigos**: con dos teléfonos, uno abre *Perfil → Mi código* y el otro *Mi código → Escanear*. Debe sonar el pitido y llegar la solicitud. Acéptala y publiquen un entrenamiento con una foto de la cámara y otro con tres de la galería.
15. **Asistente**: escribe una comida, revisa la tabla, agrégala y deshaz. Con el teclado abierto se ven el último mensaje y la caja de escribir; al enviar, el teclado se cierra.
16. **Avisos**: *Mi semana → Activar avisos → Enviar prueba*, cierra la app y bloquea el teléfono: debe llegar. Al tocarlo abre *Mi semana*.
17. **Ícono nuevo**: iOS suele conservar el anterior. Si no cambia, quita la app de la pantalla de inicio y agrégala otra vez desde Safari (tendrás que iniciar sesión; tus datos están en la nube).

18. **Subir rutina**: *Entreno → Subir* con un PDF y con una foto de tu rutina. Revisa los ejercicios marcados, guarda y empieza el entrenamiento: deben verse las series, las repeticiones y el descanso que indica.
19. **Pesita del asistente**: no se esconde sola al bajar, al entrenar ni al cambiar de pantalla. Deslízala a la derecha y queda una barrita, que se enciende en verde y late cuando hay algo que ver en *Mi semana*. Sácala jalando desde el borde: no debe cambiar de pantalla, que es lo que hace iOS al deslizar desde ahí. Pruébalo también entrenando, con el descanso corriendo.
20. **Mala señal**: con la app ya usada una vez, ábrela con una sola raya de señal o en el gimnasio: al terminar la repetición de la carga (unos 3 segundos) ya deben estar tus datos.
21. **Versión**: *Perfil → Configuración*, hasta abajo, dice la versión instalada.
22. **Avisos de amigos**: actívalos en *Configuración → Avisos*, bloquea el teléfono y pide a un amigo que comente una publicación tuya. Al tocar el aviso debe abrirse esa publicación con el comentario resaltado, con la app cerrada y también abierta.
23. **Ejercicios**: toca un ejercicio y pasa el dedo de lado a lado sobre la figura: el movimiento va con tu dedo. Revisa uno de tus rutinas en modo avión. Cambia de tema en *Configuración → Apariencia y letra*: el fondo de los dibujos cambia también.
24. **Widget**: *Configuración → Widgets*, sigue los pasos, registra agua y revisa que cambie en unos 15 minutos. Hazlo también en el reloj.
25. **Barras de desplazamiento**: desliza en todas las pantallas; no deben verse.
26. **Burbuja**: empieza una rutina, marca una serie y ve a *Hoy*. Arrástrala, ábrela, registra una serie en modo avión y desliza el botón de arriba. No debe cambiar de pantalla al jalarla desde la orilla.
27. **Aviso al salir**: abre la burbuja y acepta el aviso. Sal de la app a media rutina: debe aparecer uno para volver, y quitarse al regresar. Repite con el teléfono bloqueado y en modo avión.
28. **Nombre de usuario**: *Editar perfil*, cámbialo y pide a un amigo que revise sus *Novedades*.
29. **Cambiar de pantalla**: entra a *Agua* desde Hoy y regresa deslizando desde la orilla izquierda. Debe verse una sola animación, la del iPhone, y quedar donde ibas. Repite con la flecha ‹.
30. **Cuerpo**: en *Progreso* los músculos se encienden al entrar y el dibujo crece al pasar a *Músculos*. Toca varios, también los chicos: el nombre debe ser el que tocaste. Pruébalo en modo avión, en claro y con *Exportar PDF* de un reporte semanal, que siempre sale sobre blanco.
31. **Deslizar de lado**: en *Comida* cambia de día con el dedo, desde el centro de la pantalla: el día siguiente llega pegado. Suelta a medias: regresa. Prueba también *Músculos* y el calendario.
32. **Ventanas**: abre *Registrar* en Hoy y jálala hacia abajo desde cualquier parte. Con el teclado abierto debe quedar justo encima de él.
33. **Series**: marca una. La palomita, el renglón verde y el descanso deben salir en el mismo instante.
34. **Ordenar**: en el editor de una rutina deja el dedo sobre un ejercicio y arrástralo. No debe salir el menú de copiar ni moverse la pantalla.
35. **Reducir movimiento**: actívalo en *Ajustes → Accesibilidad → Movimiento*: los cambios de pantalla quedan en un fundido corto.
36. **Resumen del año** (del 30 de diciembre al 10 de enero): al abrir la app sale el letrero; toca *Ver mi año*. Debe sonar aun con el iPhone en silencio, cambiar de pantalla con la música y no bloquearse a la mitad. Sal de la app y regresa: pide un toque y sigue. En la última, *Compartir* abre el menú del iPhone con la imagen.
37. **Enlace**: *Mi código → Compartir* y mándalo por WhatsApp a otro iPhone con Macros. Al tocarlo abre Safari con los pasos: *Copiar enlace*, abre Macros y *Pegar un enlace* (el iPhone pide permiso para pegar). Debe salir la invitación con su nombre.
38. **Fotos y series de un amigo**: en *Amigos* desliza la foto con el dedo: debe quedarse en cada lámina, sin mover la página ni regresar de pantalla. Abre el entrenamiento, despliega dos ejercicios y toca *Mi estadística*.
39. **Sin marco blanco**: *Rutina → Agregar ejercicios*, *Registrar* y cualquier otra ventana: al abrir, ningún botón debe salir con un cuadro alrededor.
40. **Copia de los martes**: después de un martes, *Configuración → Respaldo* debe enseñar la copia con su fecha. Toca *Restaurar* y revisa la tabla; si todo sale en *Iguales*, no hay nada que recuperar.
41. **Amigos al instante**: abre *Amigos* con datos móviles y con el modo avión: debe salir de golpe lo último que viste. Pide a un amigo que publique mientras tú vas bajando: no debe moverse nada y debe salir *1 nueva*.
42. **Foto de la comida**: *Configuración → Foto de comida → Probar con una foto* con la tarjeta impresa: debe decir que la encontró y a qué distancia. Después toma una comida desde *Hoy → Foto*, contesta y agrégala. Compara unas 20 con una báscula antes de confiar en ella.
43. **Por aclarar**: toma una foto y cierra la app sin contestar. Debe salir en Hoy al abrirla, con lo que ya habías contestado.
44. **Bloquear**: con dos teléfonos, bloquea al otro desde los tres puntos de su perfil. Deja de verse en los dos y su solicitud ya no llega.
45. **Android**: manda `https://jazyelae.github.io/MACROS/` por WhatsApp a un Android sin Macros y tócalo: deben salir los pasos, no el inicio de sesión. Instálala, ábrela desde su ícono y confirma que ya no los muestra. Repite con tu enlace de amigo: al abrir la app instalada debe salir tu invitación.

## Créditos de datos
- Alimentos base: USDA FoodData Central, *SR Legacy* (dominio público). Nombres en español propios de esta app.
- Productos escaneados: [Open Food Facts](https://world.openfoodfacts.org) (licencia ODbL). Lo que se consulta se guarda en tu cuenta marcado como "Open Food Facts".
- Resumen del año: la música es original (`audio/resumen`) y los dibujos, propios. Su letra es [Archivo](https://github.com/Omnibus-Type/Archivo), con licencia SIL Open Font 1.1 ([fuentes/LICENCIA-Archivo.txt](fuentes/LICENCIA-Archivo.txt)); se guarda en la app para que se vea sin internet.
- Cuerpo de Progreso: propio, dibujado con código (`tools/cuerpo`). Dibujos de ejercicios y pantalla de carga: propios, generados con una figura en 3D hecha para esta app (`tools/figuras` y `tools/carga`). Detalle en [img/ejercicios/LICENCIA.md](img/ejercicios/LICENCIA.md).
- Lector de estudios: PDF.js y Tesseract.js (Apache-2.0). Lector de códigos: ZXing (Apache-2.0). Firebase JS SDK (Apache-2.0).
