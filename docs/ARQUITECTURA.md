# Macros — Arquitectura

## 1. Vista general

```
 iPhone (PWA instalada)                         Nube (gratis)
 ┌───────────────────────────────┐             ┌──────────────────────────────┐
 │ index.html + módulos ES (js/) │──Auth──────▶│ Firebase Auth (correo)       │
 │ Service worker (sw.js)        │──Firestore─▶│ Firestore users/{uid}/...    │
 │ Firestore caché persistente   │             └──────────────────────────────┘
 │  (IndexedDB, cola de escritura)│             ┌──────────────────────────────┐
 │ Borrador de entreno (IndexedDB)│──POST──────▶│ Apps Script (Web App)        │
 │ Datos estáticos: ejercicios,   │  idToken    │  - aceptar invitación        │
 │  alimentos USDA (JSON)         │             │  - crear/revocar invitaciones│
 └───────────────────────────────┘             │  - (v2) push FCM             │
            │ GET                               │  Cuenta de servicio en       │
            ▼                                   │  Propiedades del script      │
 Open Food Facts (código de barras)             └──────────────────────────────┘
```

- **Sin framework ni compilación en tiempo de ejecución**: HTML, CSS y módulos ES. El SDK de Firebase se empaqueta una vez desde npm en `js/vendor/firebase.js` (`npm run vendor`): mismo origen, versión fija, sin depender de un CDN y disponible sin conexión.
- **GitHub Pages** en `https://<usuario>.github.io/macros/`. Todas las rutas son relativas.

### Por qué la configuración web de Firebase puede ir en el repo
`apiKey`, `projectId`, etc. **no son secretos**: identifican el proyecto, igual que una URL. Cualquiera que abra la app los ve. Lo que protege los datos son las **reglas de Firestore** (solo el dueño autenticado y miembro accede a `users/{uid}`) y los **dominios autorizados** de Auth. Lo que sí es secreto (la clave de la cuenta de servicio) vive solo en Propiedades del script de Apps Script.

## 2. Módulos (`js/`)

| Módulo | Responsabilidad |
|---|---|
| `config.js` | firebaseConfig, URL de Apps Script, versión. |
| `fechas.js` | Fecha local MX, semana ISO lunes–domingo, IDs de periodo. *(puro, con pruebas)* |
| `unidades.js` | kg↔lb, redondeo por incremento, calculadora de discos. *(puro)* |
| `fuerza.js` | 1RM Epley, plantilla heavy duty, doble progresión, récords. *(puro)* |
| `rutina.js` | Renglones de una rutina → rutinas con ejercicios, series, repeticiones, peso, descanso, superseries y dudas; también arma y valida lo que va y viene de la IA. *(puro)* |
| `nombres-ejercicio.js` | Nombre escrito como sea (español, inglés, abreviado) → ejercicio de la biblioteca, o músculo y equipo para crearlo. *(puro)* |
| `plan.js` | Lo que una rutina indica por serie y cómo se dice en texto. *(puro)* |
| `lectura.js` | Lecturas para mostrar: primero lo guardado en el teléfono; si el servidor trae algo distinto, la pantalla se repinta. |
| `estudio.js` | Texto de un estudio → peso, grasa, músculo, visceral y fecha, con la frase de origen y si es seguro. *(puro)* |
| `leer-archivo.js` | PDF, .docx, foto o texto → texto, en el teléfono (para rutinas, con columnas y varias fotos). Las fotos se leen dos veces a distinto tamaño; un número que no coincide queda como dudoso. |
| `nutricion.js` | Sumas de macros, meta kcal, recetas por porción, gasto adaptativo, tendencia de peso. *(puro)* |
| `sueno.js` | Asignación de noche al día de despertar, deuda 14 días, regularidad. *(puro)* |
| `agua.js` | Meta diaria, ritmo, racha. *(puro)* |
| `metas.js` | Hitos semanales, estado, propuestas y avisos de riesgo. *(puro)* |
| `reportes.js` | Periodos faltantes, agregación, comparación, cobertura. *(puro)* |
| `hevy.js` | Parser y mapeo del CSV (cuando exista archivo de muestra). *(puro)* |
| `datos.js` | Única capa que habla con Firestore: lecturas, escrituras, estado de sync. |
| `borrador.js` | IndexedDB `macros-borrador` para el entreno activo y la sesión de sueño abierta. |
| `auth.js` | Registro, login, recuperación, invitación, eliminación de cuenta. |
| `pwa.js` | Registro del SW, aviso de versión, pantalla de instalación, Wake Lock. |
| `guias.js`, `ui/guia.js` | Guías de primera vez: qué enseña cada pantalla y cuáles ya se vieron *(puro)*, y la luz con su burbuja (§29). |
| `instalar.js`, `ui/instalar.js` | Instalar en Android: qué navegador es, el botón que ofrece Chrome, los pasos y la invitación que espera (§12). |
| `cardio.js`, `datos-cardio.js` | Actividades de cardio, sus campos, cómo se dicen, el cronómetro y qué nombres lo son *(puro)*; guardarlo en su día y el que se está midiendo (§28). |
| `social.js` | Usuario, QR, enlace para agregarse, lo que se publica de un entrenamiento, siglas y tonos del calendario, récords públicos, DOTS, tabla y duelo. *(puro)* |
| `racha.js` | Racha, semanas cumplidas, cuadrícula y resumen del mes. *(puro)* |
| `musculos.js` | Qué músculos trabaja cada ejercicio (principal y ayuda) y series por semana. Se calcula al vuelo de los entrenos: no se guarda. *(puro)* |
| `datos-social.js` | Perfil social, amigos, publicaciones, comentarios, avisos y su borrado. |
| `interprete.js` | Lo que entendió la IA → comidas, cambios y etapas válidos, con antes y después. *(puro)* |
| `semana.js` | Resumen, logros, consejos y decisiones de *Mi semana*. *(puro)* |
| `datos-asistente.js` | Llama al servidor del asistente y guarda lo confirmado con su deshacer. |
| `avisos.js` | Activar, probar y quitar los avisos de este teléfono (resumen semanal y amigos) y pedir que les lleguen a los amigos. |
| `destino.js` | A dónde lleva el último aviso que se tocó. |
| `widget.js`, `datos-widget.js` | Resumen del día para los widgets *(puro)* y su clave. |
| `sesion-estado.js` | Entrenamiento en curso: borrador, envío, marcar y editar series, y qué serie toca. Lo comparten la pantalla completa y la burbuja. |
| `tarjeta.js`, `porcion.js`, `datos-foto.js` | Foto de la comida: medir con la tarjeta *(puro)*, de lo que ve la IA a gramos *(puro)* y lo que queda por aclarar (§25). |
| `privacidad.js`, `datos-privacidad.js` | Texto y versión del aviso *(puro)*, quién responde y qué aceptó cada quien (§27). |
| `foto.js` | Reduce fotos a JPEG dentro del límite de un documento. |
| `transicion.js` | Las curvas de la app, el cambio de pantalla con View Transitions y el dibujo que viaja a una hoja. |
| `ui/*.js` | Pantallas: hoy, entreno, comida, agua-sueno, metas, reportes, perfil, admin, widgets; social: social, publicacion (la lista), detalle-publicacion (completa), publicar, estadistica, novedades, calendario, comparar. |
| `ui/deslizar.js`, `ui/arrastrar.js`, `ui/barras.js`, `ui/numeros.js`, `ui/camino.js`, `ui/vacio.js` | Piezas que comparten varias pantallas: deslizar de lado, ordenar con el dedo, 14 barras, números que ruedan, el camino de una meta y la pantalla sin datos. |

Los módulos *puros* no tocan DOM ni red: se prueban con `node --test`.

## 3. Modelo de datos (Firestore)

Todo cuelga de `users/{uid}`. Campos de ejemplo.

```
users/{uid}                         perfil
  nombre, estaturaCm, sexo, necesidadSuenoMin, unidades:{barra:'kg',...}
  metasMacro:{p,c,g, kcalModo:'suma'|'fija', kcalFija}
  agua:{modo:'peso'|'fija', mlPorKg, extraEntrenoMl, fijaMl, ini:'07:00', fin:'22:00', vasos:[{id,nombre,ml}]×3}
  sueno:{necesidadMin}, suenoAbierto:ms|null, ultimoPeso:{kg?, fecha?, grasaPct?, fechaGrasa?, musculoKg?, fechaMusculo?}, ultimoRespaldo:ms
  descansoPorTipo:{calentamiento:60, normal:120, fallo:180, drop:0, backoff:150}
  plantillaHD:{aprox:[{pct:40,reps:8},{pct:70,reps:5}], backoffPct:-15, rango:[8,10],
               segunda:{aprox:[{pct:60,reps:6}], series:2}}   (valores de ejemplo)
  reportes:{desde, ultimaS:'S-2026-W50', ultimaM:'M-2026-11', ultimaA:'A-2025', sucios:['S-2026-W40',...]}
  adaptativo:{semana, suficiente, motivo, gasto, propuesta:{delta,kcalNueva,macros}|null, explicacion, decision}
  privacidad:{v, ts} (qué aviso aceptó), trastes?:[{nombre, forma, boca, alto?, ml?}] (≤12), tarjetaMm? (si la impresora la cambió)
  creado, modificado

users/{uid}/dias/{AAAA-MM-DD}       un documento por día (Hoy = 1 lectura)
  fecha, comidas:{<id>:{hora, nombre, items:{<id>:{ref, nombre, g, kcal,p,c,g_}}}}
  totales:{kcal,p,c,g}                 (se recalcula al escribir)
  porAclarar:{<id>:{ts, hora, nombre, agua, renglones[], dudas[], sinLeer?}}   (de una foto, sin confirmar: no cuenta)
  agua:{tomas:{<id>:{ml, ts}}, totalMl, metaMl}
  sueno:{inicio, fin, min, calidad, siestas:{<id>:{inicio,fin,min}}}
  peso:{kg?, grasaPct?, musculoKg?, visceral?, estudio?:true, ts}   // estudio: vino de un archivo; el archivo no se guarda
  entreno:{ids:[...], volumenKg, series, minutos}   (resumen)
  cardio:{<id>:{act, tipo, min, km?, vel?, inclinacion?, nivel?, pisos?, saltos?, fc?, kcal?, esfuerzo?:1..4, ts, entreno?}}   // entreno: se hizo dentro de ese entrenamiento
  modificado

users/{uid}/entrenos/{id}           una sesión
  fecha, inicio, fin|null, estado:'activo'|'terminado', rutinaId, notas, importLote?
  ejercicios:{<id>:{ejercicioId, orden, superserie?, notas,
    series:{<id>:{orden, tipo, valor, unidad, kg, reps, rir?, hecha, ts}}}}
    // de cardio: cardio:'caminadora', metaMin? y una sola serie sin peso ni reps, con cardio:{min, km?…} y crono:{acum, desde}

users/{uid}/ejercicios/{id}         propios y ajustes de los de la base
  nombre, grupo, secundarios[], equipo, unidad, incremento, rango:[min,max],
  descanso?:{...}, base?:'id-base', records:{pesoKg, unoRMKg, volumenKg, fecha}

users/{uid}/rutinas/{id}            nombre, dias:[1..7], orden, ejercicios:[{ejercicioId, plantilla, series?, superserie?, descanso? (s), tiempo?:'s'|'min', nota?,
                                    plan?:[{tipo?,reps?,max?,valor?,unidad?,pct?,rir?,rirMax?}]}]   (una por serie; la última se repite)
users/{uid}/alimentos/{id}          nombre, codigo?, por100g:{kcal,p,c,g}, porcion?, fuente
users/{uid}/recetas/{id}            nombre, ingredientes[{ref,g}], porciones, por100g
users/{uid}/favoritos/{id}          ref, tipo, usos, ultimoUso, porcion:{n,s,s2,fn,fs}     (recientes = orden por ultimoUso)
users/{uid}/metas/{id}              tipo:'peso'|'fuerza'|'frecuencia'|'volumen'|'cardio'|'habilidad'
                                    inicio, objetivo, fechaIni, fechaFin, ritmo, hitos[], niveles?[],
                                    estado, siguienteId?
users/{uid}/reportes/{S-2026-W51 | M-2026-12 | A-2026}
                                    periodo, rango, datos:{...}, comparacion:{...}, cobertura:{...},
                                    version, calculado
users/{uid}/importaciones/{lote}    origen:'hevy', fecha, entrenos[], mapeo{}   (v2: espera un CSV real de Hevy)

miembros: claim de Auth  token.miembro == true, token.admin == true (los pone Apps Script)
invitaciones/{hash}                 solo Apps Script (cuenta de servicio) la lee y escribe
```

Lo social vive aparte, para que las reglas de `users/` no cambien (pensado para unas 10 personas):

```
social/{uid}                        username, nombre, bio, foto (JPEG ≤80 KB), records:{id:{n,kg,rm,f,a?,pts?}} (a = kg de hace 30 días), cal:{fecha:rutina},
                                    carga:{fecha:[series,kg,min]}, plan:[{desde,d:'1245'}] (días que tocan), vitrina:[≤3 ids],
                                    usernameDesde? (cuándo cambió de nombre), usernameAntes? (el que dejó)
  /publicaciones/{entreno}          fecha, rutina, texto, ejercicios:[{id,n,series,valor,unidad,reps,record,tiempo?,sets:[{v,r,u?,rec?}]}], foto:bool, fotos? (2 o 3), animos:[uid], ts
    /comentarios/{id}               uid, username, texto, ts
  /fotos/{entreno}[_2|_3]           datos (JPEG ≤420 KB); aparte, para bajar cada una solo al verla
  /avisos/{id}                      buzón: tipo (animo, comentario, respuesta, amistad, nombre), uid, username, pub, de?, rutina?, texto?, ts, visto?; lo llenan los amigos
                                    y solo su dueño lo lee y lo marca como visto. El id de un comentario es el de su aviso
usernames/{nombre}                  uid (reserva; no se puede listar), dejado? (cuándo se dejó: 15 días después queda libre)
codigos/{codigo del QR}             uid, username (hay que conocer el código; no se puede listar)
solicitudes/{de_para}               exige el código vigente de quien la recibe
amistades/{a_b}                     uids; la crea quien recibió la solicitud y la borra cualquiera de los dos
users/{uid}/privado/social          codigo, sexo, relativa (nadie más lo ve)
users/{uid}/privado/bloqueos        personas:{uid:{username,ts}} (≤200)
denuncias/{sha256 de lo reportado}  tipo, uid, username, copia, fotos, motivo, texto, por:[uid], creada (solo el servidor)
publico/aviso                       responsable, contacto, domicilio (se lee sin sesión; lo escribe el administrador)
users/{uid}/privado/widget          fecha, hoy, meta, semana, racha: lo que enseñan sus widgets
widgets/{sha256 de la clave}        uid, creada (solo el servidor)
accesos/{uid}                       quitado, amigos:[uid] (solo el servidor; existe mientras alguien no tiene acceso)
respaldos/{uid}                     copias:[{fecha,ts,registros,partes}] (≤8), huella, revisado; lo escribe el servidor y lo lee su dueño
  /partes/{fecha}_{n}               d: bytes (gzip del archivo de respaldo, en tramos de 900 KB)
users/{uid}/huellas/{publicación}   dónde comenté o reaccioné, para borrarlo con la cuenta
```

Decisiones:
- **Mapas con ID en lugar de arreglos** (series, comidas, tomas): Firestore fusiona campo por campo, así dos cambios offline en series distintas no se pisan.
- **Valores originales + kg**: `valor` y `unidad` para mostrar; `kg` para sumar y comparar.
- **Resúmenes** en `dias` y `reportes`: evitan leer el historial completo.
- Datos estáticos (ejercicios base, alimentos USDA con `fuente` e ID FDC, plantillas de habilidad) son JSON del repo: 0 lecturas.

## 4. Reglas de Firestore (resumen)

```
function dueno(uid) { return request.auth != null && request.auth.uid == uid
                             && request.auth.token.miembro == true; }
match /users/{uid}                  { allow read, delete: if dueno(uid);
                                      allow create, update: if dueno(uid) && perfilValido(); }
match /users/{uid}/dias/{fecha}     { allow read, delete: if dueno(uid);
                                      allow write: if dueno(uid) && fecha.matches('^\\d{4}-\\d{2}-\\d{2}$')
                                                   && diaValido(); }
... una función de validación por colección: keys().hasOnly([...]), tipos y tamaños máximos.
match /invitaciones/{id}            { allow read, write: if false; }   // solo cuenta de servicio
match /{ruta=**}                    { allow read, write: if false; }   // todo lo demás cerrado
```
- El claim evita un `exists()` por petición (que contaría como lectura).
- Pruebas con el **Emulador de Firestore** + `@firebase/rules-unit-testing`: otro usuario no lee ni escribe; sin claim no hay acceso; documentos con campos extra, tipos erróneos o tamaños excedidos se rechazan.

## 5. Invitaciones (Apps Script, sin Cloud Functions)
1. Admin pide crear código → app envía `{accion:'crearInvitacion', idToken}` → Apps Script verifica el token y `admin`, guarda `invitaciones/{sha256(codigo)}` con caducidad y devuelve el código.
2. Nuevo usuario se registra (Auth) y envía `{accion:'aceptarInvitacion', idToken, codigo}` → Apps Script verifica el token, consume el código en una transacción y pone el claim `miembro` vía la API de Identity Toolkit.
3. La app fuerza `getIdToken(true)` para recibir el claim.
4. El primer admin se marca ejecutando una función manual desde el editor de Apps Script (correo en Propiedades del script).
- Peticiones POST `text/plain` para evitar CORS preflight (patrón de AlertaVecinal).

**Quitar el acceso** (`quitarAcceso`, solo admin): anota a sus amigos en `accesos/{uid}`, quita el claim `miembro`, borra sus amistades y solicitudes, vacía sus teléfonos y apaga su widget. Ese orden permite repetirla si algo falla a la mitad: mientras el claim no cambia, nadie pierde amigos. No toca `users/` ni `social/`. El servidor lo nota de inmediato; las reglas, cuando caduca el token que ya tenía (hasta una hora). La app pide uno nuevo cada vez que se abre, así que ahí se nota enseguida. `devolverAcceso`, o canjear otro código, vuelve a crear las amistades; si uno de los amigos tampoco tiene acceso, queda anotado en la lista de ese amigo.

## 6. Flujo offline y sincronización
- Firestore con `persistentLocalCache` (IndexedDB). Su **cola de escrituras pendientes sobrevive** si iOS cierra la app y se envía al reconectar.
- **Borrador propio** (`macros-borrador`, IndexedDB): entreno activo (serie actual, hora de fin del descanso) y sesión de sueño abierta. Se escribe antes que Firestore; al abrir la app se compara y se reanuda. Si el sitio pierde la caché de Firestore, el borrador re-envía lo que falte. Al terminar o descartar se suelta hasta que Firestore ya lo tiene anotado en el teléfono (`asentar`): cerrar la app en ese instante no revive el entrenamiento.
- **Indicador**: `hasPendingWrites` de los snapshots + `waitForPendingWrites` + `navigator.onLine` → "En línea", "3 pendientes", "Sin conexión", "Error (toca para ver)".
- **Conflictos**: fusión por campo (mapas con ID: series, comidas, tomas de agua, siestas). Si el mismo campo cambió en dos dispositivos, gana el último que llega al servidor. No hay colección `conflictos/`: con un solo usuario y mapas con ID el caso es raro, y el respaldo semanal cubre el resto.

## 7. Service worker y actualización
- Caché: `macros-app-vN` (app shell, `js/vendor/firebase.js`, `js/vendor/zxing.js` y los JSON estáticos, incluida la base de alimentos). `activate` borra **solo** `macros-*` distintas de la actual.
- `macros-lector-v1`: `js/vendor/lector/` (PDF.js y Tesseract), se llena la primera vez que se sube un estudio y se conserva entre versiones.
- Open Food Facts no se cachea en el service worker: cada producto consultado se **guarda como alimento propio** (`fuente:'off'`) con su código, así que el segundo escaneo no usa red y funciona sin conexión.
- En la primera instalación no se recarga la página al tomar control (`controllerchange` solo recarga si ya había una versión anterior), para no borrar lo que el usuario está escribiendo.
- Revisado: los SW de AlertaVecinal (`alertavecinal-*`) y MiRecetario (`recetario-*`) solo borran sus propios prefijos y tienen otro scope: no afectan a esta app.
- Estrategias: la página de la app y los estáticos propios → caché primero (solo la caché de Macros), así todo es de la misma versión; el navegador revisa `sw.js` en cada apertura y lo nuevo se instala aparte; otros orígenes (Firestore, Auth, Apps Script, Open Food Facts) → sin intervenir.
- **Sin `skipWaiting` automático**: la versión nueva queda en espera; la app muestra "Nueva versión disponible" solo si no hay entreno activo; al aceptar → `postMessage('activar')` → `controllerchange` → recarga.
- **Cuándo se busca**: al abrir, al volver a la app, al recuperar la señal y cada media hora si se queda abierta. A mano, en Configuración › *Buscar actualizaciones* (`buscarActualizacion` en `js/pwa.js`): lee `sw.js` de la red para saber cuál es la última y dice si ya la tienes, la instala o explica por qué no se pudo.
- **Lo que escondía el aviso** (corregido en la 33): la marca de «entrenando» se quedaba puesta si el entrenamiento se terminaba en otro teléfono o se perdía, así que ahora se corrige en cada apertura; una descarga que empezaba antes de que la app terminara de abrir no se notaba; y un solo archivo que fallara por mala señal echaba a perder toda la descarga, así que ahora cada uno se intenta tres veces.
- **Si nada funciona**, *Bajarla de nuevo* borra solo `macros-app-*` y el service worker, y recarga. Los datos viven en Firestore y en IndexedDB: no se tocan.

### Arranque: primero lo que ya está en el teléfono
Nada de lo que se ve al abrir espera a internet; se comprueba después y, si cambió algo, la pantalla se actualiza sola.

1. **Archivos**: todos salen del teléfono, también la página. Lo pesado que no se usa al abrir (lector de rutinas, de códigos, de avisos) se baja al tocarlo. Si uno llega cortado, la app no arrancaría: `rescate.js` la recarga sola (hasta dos veces seguidas) y después ofrece *Reintentar*.
2. **Cuenta**: Firebase Auth pregunta por la cuenta guardada antes de soltarla. `servicios.js` contesta esa primera pregunta «sin red» (el mismo camino que sin conexión) y `comprobarCuenta()` la hace de verdad con la app a la vista: si la cuenta se deshabilitó o ya no es miembro, se cierra.
3. **Perfil y permisos**: los últimos conocidos; `ctx.alDia` se cumple cuando llega el perfil del servidor. Lo que calcula y guarda (reportes, ajuste semanal) la espera.
4. **Pantalla de carga**: `#carga-app` tapa todo desde el primer pintado y la app se arma debajo (sección 17). `cerrarCarga()` avisa que la primera pantalla está lista, a más tardar a los 2.5 s de tener el perfil; la carga se quita al terminar su repetición.
5. **Entrenamiento en curso**: el borrador local. Si se empezó en otro teléfono, aparece cuando el servidor contesta; si la copia local dice que hay uno sin borrador, se pregunta antes de reanudarlo.

Medido con la misma prueba (Chromium con datos de ejemplo), v21 → v22: con buena señal 1.0 → 0.4 s; con 1 s por respuesta 7.5 → 0.9 s; con 3 s por respuesta 19 → 0.9 s; con el procesador 4 veces más lento 2.0 → 1.9 s. Es lo que tarda en estar lista debajo de la carga; desde la v25 la repetición completa dura a propósito unos 3 s.

## 8. Temporizador y pantalla bloqueada (honesto)
- Se guarda `finDescanso = ahora + segundos`; la pantalla calcula `finDescanso − Date.now()` en cada cuadro y al volver de segundo plano. No se usa `setInterval` como fuente de verdad.
- Wake Lock mantiene la pantalla encendida (iOS 18.4+ instalada); se vuelve a pedir en `visibilitychange`.
- **Con la app a la vista** suena un acorde (`tocar(c, 'descanso')` en `sonido.js`): Web Audio, que en iOS se mezcla con la música de otra app en vez de pausarla. Lo arma con osciladores, sin archivo. Se desbloquea con un toque; el audio que pasó por segundo plano se renueva en el siguiente, porque iOS a veces lo deja mudo. Si no lo dejan sonar, suena un aviso. La pantalla no se apaga mientras entrenas. Hasta la v33 era un timbre de tres campanadas; desde la v34, do, mi y sol que suben y caen en el acorde completo, unos 4 dB más bajo.
- **Serie hecha** (`tocar(c, 'serie')`): el mismo acorde de do, que se abre en 0.15 s y se apaga en 0.8, unos 10 dB por debajo del otro porque suena decenas de veces. Desmarcar no suena. Se apaga en Avisos (`macros-sonido-serie`).
- **Fuera de la app** (`fin-descanso.js`): iOS suspende la PWA en segundos. Al ocultarse, la app pide `avisarDescanso` con la hora de fin y un id; Apps Script espera (`Utilities.sleep`, en tramos de 3 s) y manda el push 0.7 s antes, lo que tarda en llegar. Al volver, la app manda `cancela` con ese id y la espera termina. Cabe un descanso de hasta 320 s: Google corta cada petición a los 6 minutos. Topes: hora y media de espera por persona al día y cinco horas entre todos; Google no publica su límite diario para esto.
- En Android la app sigue despierta un rato y avisa ella misma a la hora, también sin internet. Los dos caminos llegan a `finDescanso` en `sw.js`, que suena una vez por id y no suena si la app está a la vista. Qué ejercicio sigue se anota en el teléfono (caché `macros-destino`): no pasa por ningún servidor.

## 9. Fechas
- `fechaLocal` con `Intl.DateTimeFormat('en-CA', {timeZone:'America/Mexico_City'})`. Siempre se guarda también el timestamp.
- Semana ISO lunes–domingo; ID `S-AAAA-Www` con año ISO.
- Sueño: `fechaLocal(fin)`.

## 10. Reportes sin servidor
1. Al abrir, `reportes.js` calcula los periodos cerrados entre `perfil.reportes.ultimaX` (o el primer día con datos) y hoy.
2. Semanal: lee 7 `dias` + entrenos del rango. Mensual: los `dias` del mes. Anual: los 12 reportes mensuales.
3. Escribe `reportes/{id}` con `set` (ID determinista → no duplica) y actualiza `ultimaX`.
4. Editar un día de un periodo cerrado agrega sus IDs a `perfil.reportes.sucios`; al abrir se recalculan.
5. Cada métrica lleva `cobertura` (días con registro); los promedios excluyen días sin registro.
- Gasto de cuota estimado: un uso normal < 300 lecturas y < 200 escrituras al día (límite Spark: 50 000 / 20 000).

## 11. Cálculos clave
- lb→kg: × 0.45359237. Redondeo: `round(x / inc) × inc`.
- 1RM (Epley): `peso × (1 + reps/30)`, solo con reps ≤ 12.
- Heavy duty: tope `T`; aproximaciones `round(T×pct)`; back-off `round(T×(1+backoffPct))`.
- Tendencia de peso: media exponencial (α = 0.1 por día; con días sin registro el nuevo pesa más: `1 − 0.9^días`) sobre los pesajes.
- Gasto adaptativo: `gasto ≈ kcal promedio − pendiente × 7700`, donde la pendiente (kg/día) es la **regresión lineal** de los pesajes de los últimos 14 días (la media móvil se atrasaba y subestimaba el cambio). Requiere 14 días de historial, ≥5 días con comida y ≥4 pesajes por semana y una meta de peso activa. Propuesta acotada a ±150 kcal/semana, nunca bajo 1,500 kcal, ignorada si |Δ| < 50; con kcal = suma de macros el ajuste va a carbohidratos (Δ/4 g). Se calcula una vez por semana (se recalcula mientras falten datos).
- Deuda de sueño: Σ ponderada de `(necesidad − sueño)` en los últimos 14 días con registro (peso 1.0 el más reciente → 0.5 el más antiguo), reportando cobertura.

## 12. iOS y GitHub Pages
- `manifest.json`: `id`, `start_url`, `scope` = `./`; `display: standalone`; íconos 192/512/maskable; `apple-touch-icon` 180 px; `viewport-fit=cover` y `env(safe-area-inset-*)`.
- Safari y la app instalada tienen almacenamiento separado: el flujo dice **instalar primero, iniciar sesión después**.
- **Android** (`instalar.js`, v35): sin instalar, el enlace también abre los pasos antes que el inicio de sesión, según el navegador (`navegadorDe`). Chrome lanza `beforeinstallprompt` solo tras un toque y unos 30 s en la página: el botón *Instalar Macros* sale cuando llega y los pasos a mano están siempre. El navegador que traen otras apps (WebView) no instala: ofrece copiar el enlace. La app instalada comparte lo guardado con su navegador, así que la invitación de un amigo se deja en `localStorage` (`macros-invitacion-guardada`, 7 días) y sale al abrir la app o al volver a ella.
- **Fotos en Android** (`ui/pedir-archivo.js`): desde Android 14, Chrome abre solo la galería cuando un campo acepta imágenes y no lleva `capture`; en el iPhone el campo ya ofrece la cámara. Por eso ahí se pregunta antes: *Tomar foto* (pone `capture` y acepta solo imágenes, que es lo que Chrome pide) o elegir. La prueba `iguales.mjs` entra con la misma cuenta en los dos y compara cada pantalla.
- Cámara: `getUserMedia` con `playsinline`; librería de lectura incluida en el repo (licencia compatible) y cargada solo al abrir el escáner.

## 13. Asistente y avisos
- **Flujo**: `ui/chat.js` arma catálogo y contexto (`interprete.js`) → Apps Script (`asistente`) → Groq → JSON con esquema estricto → `interprete.js` lo valida y calcula → tarjeta → al confirmar, `datos-asistente.js` escribe con las mismas funciones del resto de la app y devuelve cómo deshacer.
- **La IA no calcula ni decide**: propone alimento y gramos; los macros salen de `alimentos.json`, los propios y las recetas. Un parecido de nombre solo se acepta si las calorías por 100 g también se parecen. Lo demás queda como `ref: 'ia'`, *estimado*, con valores acotados a lo posible. Metas y ritmos pasan por los mismos límites (≥ 1,500 kcal, bajar ≤ 1 % y subir ≤ 0.5 % por semana).
- **Botón** (`ui/chat.js`): en el borde derecho y en todas las pantallas, también entrenando. Nunca se esconde solo. Sigue al dedo y al soltar decide por distancia (30 px) o velocidad; escondido deja una barrita de 5 px que se agarra en 26 y cancela el gesto de iOS de cambiar de pantalla desde el borde; si hay algo que ver en *Mi semana*, se enciende y late (`.con-novedad`). Se guarda en `macros-asistente-lado`, en el teléfono.
- **Entrenando**, el contexto lleva las series hechas, lo que indica la rutina y la vez pasada (`entrenoTexto`, hasta 1,000 letras).
- **Rutinas**: `ui/subir-rutina.js` lee el archivo en el teléfono (`leer-archivo.js` → `rutina.js`). Si la persona lo permite y hace falta, manda el texto sin datos personales o hasta 3 fotos reducidas a la acción `rutina` (8 al día). La respuesta se compara con el archivo: lo que la IA agregue o cambie sale como duda, y nada se guarda sin revisar.
- **Servidor**: solo miembros, 15 mensajes al día (`asistente/{uid}`, que las reglas no dejan leer ni escribir desde la app), tres modelos en orden si uno falla o llega a su límite, lo fallido no gasta mensaje y fuera de tema devuelve un texto fijo.
- **Mi semana** (`semana.js`): reglas puras, sin IA. Se calcula una vez al día y lo visto se guarda en `localStorage` (`macros-semana-{uid}`).
- **Etapas**: metas de peso encadenadas con `siguienteId`; *mantener* es `inicio = objetivo`. Al activar una se conserva su duración y empieza en la tendencia actual. Calorías = gasto adaptativo + ritmo × 7700 / 7; sin gasto calculado, se quita el déficit de la etapa que termina.
- **Avisos**: Cloud Messaging con el service worker de la app (mensajes de datos). Un disparador de Apps Script los domingos a las 7 p. m. arma un solo aviso por persona, sin peso ni grasa. La regla de "3 semanas sin cambios" está en los dos lados y una prueba compara que respondan igual. La clave pública de avisos la entrega el servidor.

## 14. Avisos de amigos
- **Buzón**: quien da Me gusta, comenta, responde o acepta deja un documento en `social/{uid}/avisos` de cada persona (las reglas exigen que sean amigos y que vaya a su nombre). Lleva lo necesario para leerse sin abrir nada: quién, en qué entrenamiento y el principio del texto. Borrar el comentario o quitar el Me gusta retira el aviso.
- **A dónde lleva** (`destinoAviso` en `social.js`): `#/publicacion/{dueño}/{id}/{comentario}` o `…/animos`, y `#/persona/{uid}` para amistades. `ui/novedades.js` pinta la lista y la publicación suelta; `pintarPublicaciones` con `detalle` espera a que carguen la foto y los comentarios para dejar lo resaltado a la vista.
- **Visto**: se marca al enseñar la lista o al abrir la publicación por cualquier camino. Los Me gusta de una misma publicación se juntan (`agruparAvisos`), y el número cuenta lo que se ve. A los 60 días se borran.
- **Número del ícono** (`numeroIcono` en `avisos.js`): la suma de lo que la app señala adentro, la campana y la pesa del asistente.
- **Al teléfono**: la app pide `avisarAmigos` con el id del aviso ya guardado; Apps Script lo busca en el buzón, revisa que sea de quien lo pide y redacta el texto. Uno por aviso cada 6 horas y 40 al día por persona. La respuesta no dice quién tiene avisos.
- **Tocar el aviso**: `sw.js` solo acepta destinos de la app, lo guarda en la caché `macros-destino` y abre la dirección o manda un mensaje. La app lo recoge al arrancar y al volver (`destino.js`), porque el iPhone a veces abre en la pantalla de inicio o no entrega el mensaje. Los dos caminos llevan la misma marca de tiempo: un toque se atiende una vez, y si esa publicación ya estaba abierta se vuelve a cargar.

## 15. Widgets
- **Camino**: `escribirDia` avisa (`macros-dia`); a los 2.5 s, o en cuanto se bloquea el teléfono, `datos-widget.js` guarda el resumen en `users/{uid}/privado/widget` → el widget pide `GET /exec?w=CLAVE` → Apps Script busca `widgets/{sha256}`, lee el resumen y le da forma. Lo que sabe calcular metas es la app; el servidor solo resta y, si el resumen es de ayer, empieza en cero con las mismas metas. Caché de 90 s.
- **Clave**: 32 letras al azar, una por persona. El servidor guarda solo su hash; la app la conserva en el teléfono donde se creó.
- **iPhone**: `widgets/macros-scriptable.js` lleva la dirección puesta al copiarse. Una prueba lo ejecuta en sus cinco tamaños con un Scriptable simulado que falla si se usa algo que no existe en su documentación, y mide que nada se corte en ningún iPhone o iPad. Sin red enseña lo último de hoy; lo de ayer no.

## 16. Dibujos de los ejercicios
- **Figura** (`tools/figuras`): el cuerpo es una función de distancia con unos 60 músculos. Los que cruzan una articulación (pecho, dorsal, hombro, trapecio, glúteo) tienen cada punta en su hueso: se estiran y engruesan con el movimiento. Codos y rodillas se calculan desde manos y pies. Se dibuja por rayos en WebGL2 (`estudio.mjs`) y el estilo *Fibras* (`fibras.mjs`) sale de la normal, la profundidad, el músculo y la dirección de sus fibras en cada punto; lo que trabaja se enciende conforme avanza la repetición. Cada ejercicio tiene su cámara (`camaras.mjs`), elegida para que se vea el músculo, y sus cambios de agarre o de equipo (`arreglos.mjs`); en los de un solo brazo o pierna solo se enciende ese lado.
- **En la app** (`ui/ilustracion.js`): miniatura fija en todos lados; en las listas se mueven solo las que están a la vista, y se bajan cuando la lista se detiene; en la ficha, el movimiento en grande se pausa o se recorre con el dedo. Cada dibujo existe sobre negro y sobre blanco, sin transparencia: `rutaDibujo` pide el del tema, y al cambiarlo los que están en pantalla cambian de fondo sin perder la postura.
- **Movimiento** (`movimiento.js`): un solo reloj para todas las figuras. En las listas, cada una dibuja su cuadro en un lienzo chico y solo cuando cambia (unas 11 veces por segundo). En grande son 48 fotos sueltas, unas 27 por segundo: se abren en orden desde la que toca, arranca con 12 y las demás se abren mientras; se quedan abiertas (60 MB) para no gastar batería en abrirlas otra vez, y se sueltan si una ventana la tapa o la app se oculta. Se mueven seis a lo más, las que están a la vista y más cerca del centro; al salir se congelan en su cuadro, sueltan la tira y al volver siguen desde ahí. Con una ventana encima, la lista de atrás se detiene. Antes era una animación CSS con `steps()` sobre `background-position`: obligaba a repintar 60 veces por segundo y ocupaba 98 % del procesador en un teléfono de gama media; ahora, 11 %.
- **Peso**: unos 350 KB por ejercicio y fondo en grande, 27 KB la tira y 4 KB la miniatura. Se baja solo el fondo del tema. El service worker guarda las miniaturas de los dos al instalar (2 MB); los movimientos, al verlos y los de tus rutinas.

## 17. Pantalla de carga
- **Qué se ve** (`ui/carga.js`): press de banca de frente. Al abrir la app va siempre sobre negro y se ve **una repetición completa** (unos 2.5 s) aunque todo esté listo antes: empieza cuando la barra ya va a bajar (`RECORTE` quita la primera décima parte: la espera con los brazos extendidos), con los músculos en gris, baja controlada, toca el pecho y sube con esfuerzo mientras se llenan de verde (`<press-carga una rep>`). Un toque la apura en cuanto la app está lista, y con un entrenamiento a medias va 2.4 veces más rápida: el teléfono cierra la app al cambiar a otra y hay que volver pronto a la serie. No usa cuadros nuevos: son los de la subida, al revés y sin color (`saturation` del lienzo). En las demás esperas de las que se avisa el final se ve solo la subida (0.6 s). Si al pasar la mitad lo que se espera no ha terminado, empieza el último esfuerzo: avanza cada vez menos, con temblor, y remata en cuanto termina. Dentro de una pantalla hace repeticiones.
- **Negro o blanco**: la de apertura está escrita en `index.html` y no cambia con el tema. Todo lo que se pinta después (pantallas que tardan, leer un archivo, entrar a la cuenta) lleva la clase `en-claro` si el tema es claro y usa los paquetes `…-claro.bin`: la misma figura y las mismas alturas, con más luz y sobre blanco, sin polvo.
- **Cuadros ya dibujados** (`img/carga`): `sube.bin` son 37, uno por cada sesentavo de segundo; `cuesta.bin`, 45 a pasos de un pixel que se mezclan entre sí para avanzar lento sin brincos. La figura en vivo se ve igual, pero encenderla la primera vez en Windows tarda casi 12 s: Direct3D compila sus programas. Los cuadros arrancan 40 ms después del primer pintado en cualquier aparato.
- **De dónde salen** (`tools/carga`): la figura (su propia copia, la que tenían los ejercicios hasta la v26) se convierte en mallas de triángulos en 9 posturas con los mismos puntos (`figura.mjs`); `visor.js` las mezcla y dibuja fibras, venas, sombras y equipo; `mover.js` calcula el levantamiento; `cuadros.mjs` lo guarda y deja el primero dentro de `index.html`.
- **Memoria**: solo hay unos 20 cuadros abiertos a la vez y se sueltan al terminar.
- **Animaciones del aparato apagadas**: la carga se mueve de todos modos, porque es lo que dice que la app está trabajando; sin sacudida ni polvo.

## 18. Burbuja del entrenamiento
- **Cuándo** (`ui/burbuja.js`): con un entrenamiento en curso y en cualquier pantalla que no sea la suya. Ocupa el lugar de la pesita y, mientras se ve, el descanso va en su aro y no en la barra. Se alarga unos segundos al salir y cuando acaba el descanso. Dónde la dejaste se guarda en `macros-burbuja`.
- **Ventana**: la misma del asistente (`ui/chat.js`), con *Entrenamiento* y *Asistente* en vez de *Chat* y *Mi semana*. `ui/entreno-rapido.js` pinta la serie que toca y escribe con las funciones de `sesion-estado.js`, las mismas de la pantalla completa: primero el borrador del teléfono, después Firestore.
- **Qué serie toca** (`serieQueToca` en `entreno.js`): sigue con el ejercicio de la última serie marcada aunque se haya brincado otro; en una superserie va al que lleva menos.
- **Al salir de la app**: un aviso local (`registration.showNotification`, etiqueta `macros-entreno`) al ocultarse la página, que se quita al volver. No pasa por ningún servidor. Es lo más que permiten los teléfonos: en el iPhone nada se dibuja encima de otras apps, y la ventanita de video está bloqueada en apps web instaladas ([WebKit 303885](https://bugs.webkit.org/show_bug.cgi?id=303885)).

## 19. Nombre de usuario
Se cambia una vez cada 15 días y lo cuidan las reglas, no la pantalla. En un solo paso se escriben tres documentos: el nombre nuevo, el anterior con `dejado` (la hora del servidor) y el perfil con `usernameDesde` y `usernameAntes`. Las reglas exigen los tres y comparan contra la hora del servidor. Un nombre dejado se puede tomar a los 15 días; su dueño lo puede retomar cuando le toque cambiar. El aviso a los amigos solo se acepta si el nombre anterior que dice es el verdadero.

## 20. Cambio de pantalla y gestos
- **La anterior se queda hasta que la nueva está lista.** `irA()` arma cada pantalla en `#bastidor`, fuera de la vista, y `poner()` la cambia de golpe. Empieza a armarse cuando el dedo **toca** una pestaña o una flecha, no cuando la suelta (`adelantar()`); si al final no se abrió, se descarta. La figura de carga sale solo si pasa medio segundo. Cuando la pantalla sale a la vista recibe el evento `puesta` (`aLaVista()` lo espera).
- **Lo que se deja atrás se guarda** (hasta 9 pantallas, 5 minutos): las pestañas y la pantalla desde la que se entró a otra. Al volver aparecen en su lugar. Dejan de valer si algo se escribió (`selloDeCambios()` de `datos.js`), si cambió el día o, en las de amigos, a los 20 s. Hay dos cuentas: lo que se escribe en tus datos invalida todas; lo social (`cambioSocial()`), solo las de amigos. A los 0.7 s de volver se arma otra copia sin enseñarla y se compara con qué datos se hizo cada una (`anotando()` de `lectura.js`): si algo difiere, por ejemplo porque cambió en otro teléfono, se repinta. *Configuración* no se guarda: resume ajustes de este teléfono.
- **Progreso se llena por partes.** Leer 90 días tarda y la base del teléfono atiende las lecturas una por una, así que sale con el lugar de cada dato apartado (`.por-llenar` esconde los `.llega`) y nada se mueve al llegar. El cuerpo y los números abren con lo último que se supo (`htmlHistoria()`) y cambian cuando la pantalla ya está quieta (`yaQuieta()`). Al repintar la misma pantalla no sale a medias: la anterior se queda hasta que la nueva está completa. *Músculos* aprovecha esas mismas dos semanas si vienes de ahí, para salir sin leer nada.
- **El cuerpo** (`<cuerpo-musculos>`, `ui/cuerpo.js`): un lienzo con el dibujo en gris y, encima, el verde de cada músculo con su propia intensidad (`intensidad()` de `musculos.js`: sube sin escalones con las series). Ese verde ya trae las fibras, así que nunca las tapa. Las piezas salen de una sola hoja por vista y `cuerpo-mapa.js` dice dónde va cada una y qué músculo hay en cada punto, para saber cuál se tocó sin leer pixeles. `ZONAS` (`musculos.js`) es la única lista de nombres y de con qué grupo se pinta cada uno; los cálculos por grupo no cambian. Al salir de la página suelta su memoria y al volver se pinta en el mismo cuadro; cambia solo con el tema. En el reporte va dos veces: el de la pantalla y uno claro que solo sale en papel.
- **De dónde sale el dibujo** (`tools/cuerpo`): cada músculo es una tira entre dos orillas, del origen a la inserción (`frente.py`, `espalda.py`); de ahí `motor.py` saca su relieve, sus fibras y sus tendones, y `luz.py` lo ilumina para fondo negro y para blanco. No usa imágenes de nadie.
- **Transiciones**: `conTransicion(paso, hacer, de, a)` usa View Transitions (iPhone con iOS 18 o más nuevo; donde no hay, cambia sin animar). `paso` queda en `<html data-paso>` y `css/app.css` decide el movimiento: `lado`, `adentro`, `afuera`, `crece` (una tarjeta `[data-crece]` se vuelve la pantalla), `viaja` y `regresa` (el dibujo `[data-viaja="clave"]` que está en las dos pantallas).
- **Tocar durante la animación**: el navegador no entrega toques a la página mientras dura. `transicion.js` la termina en cuanto baja el dedo y, si ese toque no llegó a nada, lo repite en lo que quedó debajo.
- **Regresar desde la orilla** en el iPhone ya trae su animación: si el toque empezó a menos de 30 px de la orilla o el navegador avisa con `hasUAVisualTransition`, la app no agrega otra.
- **Deslizar de lado** (`ui/deslizar.js`): la pantalla vecina se arma aparte y va pegada al dedo. A dónde lleva cada lado lo dicen las flechas de la propia pantalla (`<a data-lado="-1|1" href>`), que hacen el mismo recorrido. No deja historia: *Volver* sale de la pantalla. `[data-hermana]` es otra parte de la misma pantalla (Metas).
- **Curvas y tiempos**: `--entra`, `--sale`, `--suave` y `--rebote` en `css/temas.css`, las mismas de `transicion.js`. Con *Reducir movimiento* todo queda en un fundido de 120 ms.
- **Ventanas** (`ui/modal.js`): suben desde abajo y se jalan. Al cerrar se quita la de verdad en el acto y baja una copia sin nombres ni datos, para no estorbar al siguiente toque.
- **La pesita** (`ui/chat.js`): se queda donde está al mover la pantalla y aunque tape algo; la esconde solo la persona. Para que nada quede tapado sin remedio, `.con-asistente main` deja libre el final de cada pantalla: lo que caiga debajo se destapa moviéndola. Con el descanso a la vista sube, para quedar arriba de él.

## 21. Resumen del año, «La última rep»
- **Cuándo**: `anioDelResumen` (`resumen.js`) da el año del 30 de diciembre al 10 de enero, y nada el resto del tiempo. `ui/resumen.js` pone la tarjeta en Hoy y lo ofrece una vez por teléfono (`macros-resumen` en `localStorage`), nunca encima de un entrenamiento o de otra ventana. Para saber si hay con qué, lee cuatro entrenos a lo más; los del año completo se leen al abrirlo.
- **Números** (`resumen.js`, módulo puro): los entrenos y los días del año. Lo que no alcanza para presumirse va en `null` y `pantallasDe` deja fuera su pantalla. Con menos de tres meses y medio de registros, el calendario va por semanas y las cuentas parten del primer día. La racha es la misma del perfil (`mejorRacha`). El tipo de atleta es el de nota más alta entre ocho: constancia, volumen por entrenamiento, récords y avance, variedad, un músculo que manda, hora del día (antes de las 8 o después de las 20) y días con comida anotada.
- **Dibujo** (`ui/resumen-dibujo.js`, se baja al abrirlo): un lienzo de 390 × 844 y unos cuantos textos. Cada pantalla se dibuja a partir del segundo en que va la música, así que se puede detener, repetir o empezar en cualquier punto. Lo caro (resplandores, rayos, el cuerpo encendido) se calcula una vez en hojas aparte mientras se ve el letrero. 60 cuadros por segundo en las once con una tarjeta gráfica integrada de 2013; si un teléfono no alcanza, baja la nitidez del dibujo.
- **Música** (`audio/resumen`, 2 MB): original, compuesta con código a 126 pulsos por minuto. Cada parte dura cuatro compases (7.62 s) más su cola. Como cada navegador le agrega un silencio distinto al principio de un AAC, los archivos traen una marca de 1 ms a los 0.05 s: `Musica.parte` la busca y desde ahí cuenta. La que sigue se programa en el reloj del audio y entra encima de la cola de la anterior. Usa la sesión `playback`: suena con el iPhone en silencio y pausa lo que se estuviera oyendo; al cerrar se devuelve. Si el teléfono no la deja sonar, se ve igual con el reloj normal.
- **Tarjeta**: `imagenTarjeta` la dibuja a 1080 × 1920 en cuanto aparece, para que *Compartir* la mande dentro del mismo toque.

## 22. Lo que publica un amigo
- **La lista** (`ui/publicacion.js`): cada ejercicio con cuántas series lleva. Con fotos, un carrete nativo (`scroll-snap`) cuya segunda lámina es esa lista; la primera foto se baja al acercarse y las demás al deslizar. Tocar el entrenamiento abre `#/publicacion/{dueño}/{id}`, la misma dirección de los avisos.
- **Completa** (`ui/detalle-publicacion.js`): `seriesDe` (`social.js`) dice cómo leer las series (kg, lb, segundos, sin peso). La serie blanca es la que rompió el récord de peso o de 1RM (`resumen.recsDe` del entreno); el de volumen es de todas y va junto al nombre. La animación se carga al desplegar y se suelta al cerrar o al salir de la vista (`moverAlVer` en `ui/ilustracion.js`).
- **Mi estadística** (`ui/estadistica.js`): sale de los entrenos de los últimos 180 días guardados en el teléfono (`mejorPorDia` en `fuerza.js`) y de los récords públicos del amigo. No escribe nada.
- **Publicaciones de antes de la v29**: solo traían la mejor serie. `completarPublicaciones` corre una vez por teléfono, a los 12 s de abrir, y las llena con el historial de su dueño; la regla solo le deja cambiar `ejercicios`.
- **Enlace para agregarse**: `…/#/amigo/{código}/{usuario}`. Lleva el mismo código del QR y no agrega a nadie: abre una pantalla que manda la solicitud. El usuario va solo para mostrarlo antes de entrar; ya adentro se lee de `codigos/`. En Safari del iPhone, `pantallaInvitado` explica cómo copiarlo y pegarlo en la app instalada, porque iOS no abre enlaces en ella.
- **Marco blanco al abrir una ventana**: `showModal()` enfoca el primer botón y, si antes no había nada enfocado (en el iPhone, casi siempre), el navegador le pinta el marco del teclado. `abrirModal` lleva el foco al título, y el marco solo se pinta con `data-teclado` en `<html>`, que se pone al usar teclado y se quita al tocar.
- **Forma de las fotos**: en la completa, el carrete toma la proporción de la primera foto (`--forma`, de 4:5 a 1.91:1). La lista ya la midió, así que el hueco sale de su tamaño. A la foto de otra proporción le rellena los lados ella misma, borrosa.

## 23. Copia de los martes
- **Quién la hace**: `respaldosSemanales` en Apps Script, con un disparador de los martes a las 3 a. m. (`instalarRespaldos`). La app no participa: funciona aunque nadie la abra.
- **Qué guarda**: el mismo JSON que descarga la app (perfil y las colecciones de `SUBCOLECCIONES`), comprimido. Una prueba cuida que las dos listas sean iguales y otra comprueba que la copia y el archivo descargado tengan el mismo contenido. Lo social no va, igual que en el archivo.
- **Cuántas**: 8. La huella SHA-256 evita guardar dos iguales, así que quien deja de usar la app conserva sus copias buenas. La lista se actualiza cuando la copia ya está completa.
- **Quién la ve**: su dueño, y solo para leerla. Las reglas no dejan cambiarla ni borrarla desde la app: un error o una sesión robada no se la llevan. Se borra con la cuenta (`borrarAsistente`) y, si eso falló, el martes siguiente.
- **Restaurar**: la app baja los tramos, los descomprime con `DecompressionStream` y sigue el mismo camino que un archivo (vista previa y después guardar).
- **Costo**: una lectura por documento y persona a la semana, de las 50,000 gratis al día. Los respaldos administrados de Firestore piden facturación, por eso no se usan.
- **Límite**: está en la misma base. No protege de perder el proyecto o la cuenta de Google; para eso es el archivo descargable.
- La app instalada también le pide al teléfono que no borre lo guardado cuando le falte espacio (`conservarDatos`, `navigator.storage.persist`).

## 24. Amigos al instante
`ui/amigos.js` pinta primero lo del teléfono y después lo compara con el servidor.

1. **Lo guardado**: `macros-amigos-{uid}` (localStorage) solo anota qué personas y qué publicaciones se vieron, hasta 30. Los datos y las fotos salen de la copia de Firestore (`amigosVistos`). Al cerrar sesión se borra todo.
2. **Lo nuevo** (`traerAmigos`): el perfil y las publicaciones de cada quien se piden a la vez, y lo de los amigos conocidos sin esperar la lista de amistades. Si de alguien no se pudo saber, lo suyo se queda como estaba.
3. **La mezcla** (`juntarFeed` en `social.js`, sin red): agrega lo nuevo por fecha y quita lo borrado y lo de quien ya no es tu amigo. Lo que solo no cupo en la tanda no se toma por borrado.
4. **La pantalla** (`alDia` en `ui/publicacion.js`): agrega, quita o actualiza cada publicación por separado. Las demás no se rehacen: conservan su foto, la lámina en la que ibas y lo que estabas escribiendo.

**Cuándo entra**: de inmediato si estás hasta arriba y no has tocado la lista. Si ya bajaste, tocaste algo o escribes un comentario, espera en el botón *2 nuevas* y entra al llegar arriba; mientras, solo se actualiza lo que está a la vista o más abajo. Nunca entra a media transición de pantalla. Lo nuevo trae su primera foto ya bajada (2.5 s como máximo) y lo que ya se veía baja con una transformación, sin recalcular la página; con *Reducir movimiento* aparece sin deslizarse.

Medido con 0.7 s de espera por petición: la lista aparece en 0.06 s y su primera foto en 0.2 s. La primera vez en un teléfono depende de la señal.

## 25. Foto de la comida
La IA dice qué ve y cuánto mide; el peso lo calcula la app con cuentas que se pueden revisar.

1. **La tarjeta** (`tarjeta.js`, sin red ni librerías): marco negro de 80 × 48 mm con un código de 5 × 5. Se buscan manchas oscuras de cuatro lados, se lee el código para no confundirla y su posición se afina con unas 250 orillas a la vez. De ahí sale una homografía: cuántos milímetros son en cualquier punto de la mesa, a qué altura estaba la cámara y qué tan inclinada. En 90 fotos simuladas (hasta 55° de inclinación, con sombra, ruido y desenfoque) la encontró en todas; al medir 20 cm lejos de ella, el error mediano fue 0.06 % y el peor 1.3 %. Con fotos reales falta comprobarlo.
2. **Las medidas a la vista** (`ui/foto-comida.js`): se traza sobre la foto una cuadrícula de 5 cm y, si se tomó de lado, una regla parada. Eso es lo que ve la IA.
3. **La lectura** (`accion_comida` en Apps Script): solo Qwen, el único de los tres que recibe imágenes. Dos fotos cuestan 4,096 fichas y el límite gratuito es de 8,000 por minuto, así que la tabla de alimentos va sin porciones. Una prueba cuida que quepa.
   - **La respuesta también tiene tope**: 1,000 fichas por minuto en este modelo. No viene en su tabla de límites; se ve en el error 429 (`OTPM`). Un plato de 8 alimentos pedía 1,003 y se rechazaba como «ocupada». Por eso el formato es compacto (`medidas` y `por100g` son listas, y lo que ya está en la tabla no repite sus valores) y `comidaParaApp_` le pone los nombres que usa la app. Consecuencia: una foto por minuto.
4. **El peso** (`porcion.js`): báscula, piezas contadas, traste conocido, medidas × densidad, a ojo y tu costumbre. Cada uno da un peso y cuánto suele fallar; se promedian en logaritmos dando más peso al que menos falla. La densidad sale de «1 taza» de la tabla cuando existe. El rango que se enseña es de una desviación.
   - **Bebidas**: se calcula el vaso completo y se multiplica por su nivel. La IA empieza por los recipientes: describe qué parte se ve con contenido y de ahí elige el nivel (fondo, cuarto, mitad, tres cuartos, lleno). Va **antes** que los gramos: cuando se le pedía un número después, lo acomodaba a los 200 g de un vaso normal aunque quedara un dedo. Si queda poco, no se usa tu costumbre y se pregunta si cuentas lo que queda o el vaso completo.
5. **Las dudas**: se descartan las que mueven menos de 20 kcal. Si casi siempre contestas lo mismo (5 veces o más, 80 %), ya vienen contestadas.
6. **Lo que aprende**: `favoritos/{alimento}.porcion` guarda sumas (`n, s, s2` de los gramos y `fn, fs` de tus correcciones), con `increment`: dos teléfonos sin conexión no se pisan.
7. **Por aclarar** (`datos-foto.js`): lo leído se guarda en `dias/{fecha}.porAclarar` en cuanto llega y no cuenta hasta confirmarlo. La foto se queda en IndexedDB, tres días como máximo. `recordarComidas` (4 y 9 p. m.) avisa sin decir qué comiste.

Los archivos para imprimir se rehacen con `node tools/tarjeta/generar.mjs`; las medidas salen de `js/tarjeta.js`.

## 26. Reportar y bloquear
- **Bloquear**: `users/{uid}/privado/bloqueos`, que solo lee su dueño. Borra la amistad y las solicitudes en el mismo paso. La regla de `solicitudes` lo revisa en los dos sentidos; a quien está bloqueado le sale el mismo mensaje que con un código vencido. Sus comentarios en publicaciones de otros amigos se ocultan en el teléfono (`macros-bloqueos-{uid}`).
- **Reportar**: pasa por el servidor (`accion_denunciar`), que comprueba que quien reporta pueda ver eso y copia lo que hay en la base, no lo que mande la app. `denuncias/` está cerrada en las reglas hasta para el administrador; la ve por `listarDenuncias`. Varios reportes de lo mismo se juntan.

## 27. Aviso de privacidad
- `privacidad.js` tiene el texto y su versión. Las reglas no dejan crear `users/{uid}` sin `privacidad: { v, ts }` con la hora del servidor.
- La cuenta de Firebase se crea antes que el perfil: lo aceptado se anota en el teléfono, y si no está (se creó en Safari) se pide otra vez al configurar el perfil.
- Quién responde por los datos vive en `publico/aviso`: se lee sin sesión y solo lo escribe el administrador.

## 28. Cardio
- **Un cardio, dos lugares**: siempre vive en su día (`dias/{fecha}.cardio.{id}`), que es lo que leen la meta semanal, los reportes, el respaldo y `#/cardio`. Si se hizo dentro de un entrenamiento va también en su serie, y al terminar se copia al día con el id `{entreno}-{ejercicio}` y el campo `entreno`; eliminar el entrenamiento quita los dos. Las reglas de Firestore ya lo admitían (hasta 20 al día): no cambiaron.
- **Actividades** (`cardio.js`): once, cada una con sus campos. Entran a la biblioteca como ejercicios con id `c-…` y la marca `cardio` (`biblioteca()` las agrega; no están en `datos/ejercicios.json` porque no tienen dibujo ni músculo). En Firestore su `grupo` es `otro`. Un ejercicio propio que se llame «Caminadora» o «Elíptica» y no tenga músculo también se trata como cardio.
- **En el entrenamiento** lleva una sola serie sin peso ni repeticiones: así `serieQueToca`, el avance y la burbuja funcionan sin saber de cardio, y no suma a series, volumen ni músculos. No hay descanso después. Al terminar, uno con minutos o con el cronómetro andando se da por hecho aunque no se haya marcado.
- **Cronómetro**: `{acum, desde}`, con la hora y no con un contador: sigue bien con la app cerrada. El de un entrenamiento va en su borrador; el de aparte, en `localStorage` (`macros-cardio`) hasta guardarlo. Al pausar llena los minutos; con menos de medio minuto no inventa nada.
- **Lo que se calcula**: con minutos y velocidad, la distancia (se guarda); el ritmo (km/h, min/km, cada 500 m o cada 100 m) solo se muestra. Las calorías son las que diga la máquina: no se estiman ni se suman a la comida.
- **Racha y calendario** cuentan entrenamientos. El cardio aparte suma a la semana de cardio, no a la racha.
- **Qué sale del teléfono hacia otros**: en una publicación, el tiempo y la distancia; el pulso, las calorías y el esfuerzo, nunca. A la IA no se le manda el pulso.
- **Rutinas**: se indican los minutos (`plan:[{reps}]` con `tiempo:'min'`, el formato que ya usaba subir una rutina). Al subirla, el nombre se busca primero por actividad (`actividadDe`); «Remo 10 min» es la remadora y «Remo» a secas, el de espalda.

## 29. Guías de primera vez
- **Contenido** (`guias.js`): una lista de pasos por pantalla, cada uno con el selector de lo que ilumina. Si hay varios selectores gana el primero a la vista, y un paso sin nada que iluminar se salta: por eso la misma guía sirve con la pantalla vacía o con datos. `guiaDe` decide cuál toca (un entrenamiento vacío y uno con series tienen la suya; las pantallas sociales sin perfil comparten una).
- **Cuándo sale** (`mirarGuia` en `app.js`): al quedar quieta la pantalla, sin la carga, sin otra ventana y sin el teclado. El asistente y la foto de la comida piden la suya con el evento `macros-guia`, y va antes que la de la pantalla de atrás.
- **Cómo se ve** (`ui/guia.js`): un `<dialog>` transparente a toda la pantalla; la luz es un botón con una sombra enorme alrededor. Tocarla cierra la guía, hace `click()` (o enfoca el campo) y anota el paso que sigue. Escape o «atrás» en Android la saltan.
- **Memoria**: `localStorage`, `macros-guias-{uid}`: `{v: {pantalla: paso | -1}, no?, si?}`. No va a Firestore: en otro teléfono salen otra vez. Solas, en cuentas de menos de 30 días (`perfil.creado`).
- Las demás pruebas entran con las guías apagadas (`sinGuias` en `comun.mjs`).
