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
| `ui/*.js` | Pantallas: hoy, entreno, comida, agua-sueno, metas, reportes, perfil, admin. |

Los módulos *puros* no tocan DOM ni red: se prueban con `node --test`.

## 3. Modelo de datos (Firestore)

Todo cuelga de `users/{uid}`. Campos de ejemplo.

```
users/{uid}                         perfil
  nombre, estaturaCm, unidades:{barra:'kg',...}
  metasMacro:{p,c,g, kcalModo:'suma'|'fija', kcalFija}
  agua:{mlPorKg, extraEntrenoMl, metaFijaMl|null, vasos:[{id,nombre,ml}] (1–3), horario:{ini:'07:00',fin:'23:00'}}
  sueno:{necesidadMin, abierto:{inicio, tipo:'noche'|'siesta'}}   (abierto = sesión en curso; copia en IndexedDB)
  ultimoPeso:{kg, fecha}               (copia del último pesaje: la meta de agua no lee días)
  descansoPorTipo:{calentamiento:60, normal:120, fallo:180, drop:0, backoff:150}
  plantillaHD:{aprox:[{pct:40,reps:8},{pct:70,reps:5}], backoffPct:-15, rango:[8,10],
               segunda:{aprox:[{pct:60,reps:6}], series:2}}   (valores de ejemplo)
  reportes:{ultimaS:'2026-W50', ultimaM:'2026-11', ultimaA:'2025', sucios:['S-2026-W40',...]}
  adaptativo:{gastoEstimado, ultimaRevision, propuesta:{...}|null}
  creado, modificado

users/{uid}/dias/{AAAA-MM-DD}       un documento por día (Hoy = 1 lectura)
  fecha, comidas:{<id>:{hora, nombre, items:{<id>:{ref, tipo, nombre, gramos, por100g, kcal,p,c,g}}}}   (g = grasa)
  totales:{kcal,p,c,g}                 (se recalcula al escribir)
  agua:{tomas:{<id>:{ml, ts}}, totalMl, metaMl}
  sueno:{inicio, fin, min, calidad 1–5, tramos, siestas:{<id>:{inicio,fin,min}}}   (día en que despiertas; ms epoch)
  peso:{kg, grasaPct, ts}
  entreno:{ids:[...], volumenKg, series, minutos}   (resumen)
  modificado

users/{uid}/entrenos/{id}           una sesión
  fecha, inicio, fin|null, estado:'activo'|'terminado', rutinaId, notas, importLote?
  ejercicios:{<id>:{ejercicioId, orden, superserie?, notas,
    series:{<id>:{orden, tipo, valor, unidad, kg, reps, rir?, hecha, ts}}}}

users/{uid}/ejercicios/{id}         propios y ajustes de los de la base
  nombre, grupo, secundarios[], equipo, unidad, incremento, rango:[min,max],
  descanso?:{...}, base?:'id-base', records:{pesoKg, unoRMKg, volumenKg, fecha}

users/{uid}/rutinas/{id}            nombre, dias:[1..7], ejercicios:[{ejercicioId, plantilla, superserie?}]
users/{uid}/alimentos/{id}          nombre, marca?, codigo?, por100g:{kcal,p,c,g}, porciones?[{n,g}], fuente:'propio'|'off'
users/{uid}/recetas/{id}            nombre, ingredientes[{ref,nombre,gramos,por100g}], porciones, pesoFinalG?, por100g, porcionG
users/{uid}/favoritos/{ref}         ref, tipo, nombre, por100g, porciones, gramos, usos, ultimoUso, fav
                                    (recientes = orden por ultimoUso; favoritos = fav == true)
users/{uid}/metas/{id}              tipo:'peso'|'fuerza'|'frecuencia'|'volumen'|'cardio'|'habilidad'
                                    inicio, objetivo, fechaIni, fechaFin, ritmo, hitos[], niveles?[],
                                    estado, siguienteId?
users/{uid}/reportes/{S-2026-W51 | M-2026-12 | A-2026}
                                    periodo, rango, datos:{...}, comparacion:{...}, cobertura:{...},
                                    version, calculado
users/{uid}/importaciones/{lote}    origen:'hevy', fecha, entrenos[], mapeo{}
users/{uid}/conflictos/{id}         ruta, anterior, nuevo, ts         (no se pierde nada)

miembros: claim de Auth  token.miembro == true, token.admin == true (los pone Apps Script)
invitaciones/{hash}                 solo Apps Script (cuenta de servicio) la lee y escribe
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

## 6. Flujo offline y sincronización
- Firestore con `persistentLocalCache` (IndexedDB). Su **cola de escrituras pendientes sobrevive** si iOS cierra la app y se envía al reconectar.
- **Borrador propio** (`macros-borrador`, IndexedDB): entreno activo (serie actual, hora de fin del descanso) y sesión de sueño abierta. Se escribe antes que Firestore; al abrir la app se compara y se reanuda. Si el sitio pierde la caché de Firestore, el borrador re-envía lo que falte.
- **Indicador**: `hasPendingWrites` de los snapshots + `waitForPendingWrites` + `navigator.onLine` → "Al día", "3 pendientes", "Sin conexión", "Error (toca para ver)".
- **Conflictos**: fusión por campo (mapas con ID). Si un mismo campo cambió en dos dispositivos, gana el último y el valor anterior se copia a `conflictos/` para revisarlo en Perfil.

## 7. Service worker y actualización
- Cachés: `macros-app-vN` (app shell, `js/vendor/*.js` y JSON estáticos). `activate` borra **solo** `macros-*` distintas de las actuales.
- Open Food Facts no se guarda en caché del SW: el producto encontrado se guarda como **alimento propio** en Firestore (con su código), así que la próxima vez se encuentra sin red y queda en el respaldo.
- Revisado: los SW de AlertaVecinal (`alertavecinal-*`) y MiRecetario (`recetario-*`) solo borran sus propios prefijos y tienen otro scope: no afectan a esta app.
- Estrategias: navegación → red primero con respaldo; estáticos propios → caché primero (solo la caché de Macros) con respuesta controlada sin conexión; otros orígenes (Firestore, Auth, Apps Script, Open Food Facts) → sin intervenir.
- **Sin `skipWaiting` automático**: la versión nueva queda en espera; la app muestra "Nueva versión disponible" solo si no hay entreno activo; al aceptar → `postMessage('activar')` → `controllerchange` → recarga.

## 8. Temporizador y pantalla bloqueada (honesto)
- Se guarda `finDescanso = ahora + segundos`; la pantalla calcula `finDescanso − Date.now()` en cada cuadro y al volver de segundo plano. No se usa `setInterval` como fuente de verdad.
- Wake Lock mantiene la pantalla encendida (iOS 18.4+ instalada); se vuelve a pedir en `visibilitychange`.
- **Con la pantalla bloqueada o la app en segundo plano, iOS suspende la PWA: no hay sonido ni aviso al terminar el descanso.** Al volver, el tiempo es correcto. Un aviso real requeriría push, que no es preciso al segundo (v2, no recomendado para descansos).
- Sonido con Web Audio (se desbloquea con el primer toque). Sin vibración (iOS no la soporta en web).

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
- Tendencia de peso: media exponencial (α = 0.1) sobre los pesajes.
- Gasto adaptativo: `gasto ≈ kcal promedio − (Δtendencia kg × 7700) / días`; propuesta acotada a ±150 kcal/semana y a los límites de RF-G5.
- Deuda de sueño: Σ ponderada de `(necesidad − sueño)` en los últimos 14 días con registro (peso 1.0 el más reciente → 0.5 el más antiguo), reportando cobertura.

## 12. iOS y GitHub Pages
- `manifest.json`: `id`, `start_url`, `scope` = `./`; `display: standalone`; íconos 192/512/maskable; `apple-touch-icon` 180 px; `viewport-fit=cover` y `env(safe-area-inset-*)`.
- Safari y la app instalada tienen almacenamiento separado: el flujo dice **instalar primero, iniciar sesión después**.
- Cámara: `getUserMedia` con `playsinline`; librería de lectura incluida en el repo (licencia compatible) y cargada solo al abrir el escáner.
