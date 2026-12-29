# Macros — Requerimientos

PWA personal para iPhone que une entrenamiento, macros, agua, sueño y metas.
Acceso **por invitación**. Costo cero (Firebase Spark + GitHub Pages + Google Apps Script).

> Todos los números de este documento son **datos de ejemplo**. Los valores reales de cada persona
> (estatura, peso, metas, rutinas) se capturan en la app y viven solo en su perfil de Firestore.

Prioridad: **MVP** = primera entrega · **v2** = después · **Fuera** = no se hará.

---

## 1. Requisitos funcionales

### 1.1 Cuenta y acceso (MVP)
| ID | Requisito |
|---|---|
| RF-C1 | Registro con correo y contraseña **más código de invitación**. Apps Script valida el código y marca la cuenta como miembro (custom claim `miembro`). |
| RF-C2 | Inicio de sesión, cierre de sesión y recuperación de contraseña por correo. |
| RF-C3 | Eliminar cuenta: borra todos los documentos de `users/{uid}/**` y luego la cuenta de Auth (pide reautenticación). |
| RF-C4 | Pantalla de administración (solo rol admin): crear, listar y revocar códigos de invitación de un solo uso. |
| RF-C5 | Asistente inicial: estatura, peso, unidades por equipo, días y rutinas, metas de macros, agua y sueño. Todo editable después en Perfil. |
| RF-C6 | Pantalla "Instalar en iPhone": Compartir → Agregar a inicio. Se muestra en Safari si la app no está instalada y explica que Safari y la app instalada **no comparten sesión ni datos locales** (instalar primero, iniciar sesión después). |

### 1.2 Entrenamiento (MVP)
| ID | Requisito |
|---|---|
| RF-E1 | Biblioteca base de ejercicios (JSON estático) + ejercicios propios con grupo muscular, equipo, unidad (kg/lb), incremento de redondeo y descanso por tipo de serie. |
| RF-E2 | Rutinas asignadas a días de la semana; "Hoy" propone la rutina del día. |
| RF-E3 | Tipos de serie: calentamiento/aproximación, normal, al fallo, drop set, back-off. Superseries (agrupar ejercicios), notas por ejercicio y por sesión. |
| RF-E4 | Cada serie aparece **precargada** (peso de la plantilla o de la vez anterior, reps de la vez anterior) y se confirma con ✓. Ajuste con botones +/− grandes. |
| RF-E5 | Valores de la sesión anterior visibles junto a cada serie. |
| RF-E6 | RIR opcional (0–4); las series al fallo guardan RIR 0 automáticamente. |
| RF-E7 | Plantilla **heavy duty** configurable: aproximaciones (% y reps), serie al 100 % al fallo, back-off (−x %) al fallo; variante reducida para el 2.º ejercicio del mismo músculo. Pesos redondeados al incremento del equipo. |
| RF-E8 | Unidad por ejercicio: cada serie guarda `valor` y `unidad` originales **y** `kg` equivalente. |
| RF-E9 | Descanso automático al marcar ✓, según tipo de serie (editable por ejercicio). Se calcula con **hora de fin**; al volver a primer plano muestra el tiempo real. Timbre si la app está a la vista; fuera de ella, un aviso con sonido a la hora. |
| RF-E10 | Wake Lock durante el entrenamiento, si el navegador lo soporta (iOS 18.4+ instalada). |
| RF-E11 | Calculadora de discos (barra y discos disponibles configurables, kg y lb) y de calentamiento. |
| RF-E12 | Guardado **serie por serie**; el entrenamiento activo sobrevive si iOS cierra la app y se reanuda al abrir. |
| RF-E13 | Récords por ejercicio: mejor peso, mejores reps a un peso, mejor 1RM estimado (Epley, solo series ≤ 12 reps), mejor volumen de sesión. |
| RF-E14 | Sugerencia de **doble progresión**: si la serie tope llega al máximo del rango de reps → subir un incremento; si queda bajo el mínimo dos sesiones seguidas → bajar. Solo sugiere. |
| RF-E15 | Importar CSV exportado de Hevy: vista previa, mapeo de ejercicios, sin duplicados, reversible por lote. **Se programa solo con un archivo real de muestra.** |

### 1.3 Macros (MVP)
| ID | Requisito |
|---|---|
| RF-M1 | Comidas con hora, dentro del día; cada alimento con gramos o porciones. |
| RF-M2 | Alimentos propios, recetas (ingredientes → valores por porción), favoritos, recientes y "repetir comida" (de otro día). |
| RF-M3 | Base precargada de ~150 alimentos comunes en México con valores de **USDA FoodData Central** (dominio público) y su ID de origen. |
| RF-M4 | Escáner de código de barras con cámara (librería JS incluida en el repo; no depende de `BarcodeDetector`) + búsqueda por código escrito. Consulta Open Food Facts; si no existe o falla, captura manual que se guarda como alimento propio con ese código. |
| RF-M5 | Resumen del día: acumulado, meta, faltante y % de kcal, proteína, carbohidratos y grasa. |
| RF-M6 | Meta de kcal = suma de macros (P×4 + C×4 + G×9) o valor fijo, a elección. |
| RF-M7 | **Gasto adaptativo semanal**: con ≥ 14 días de historial, ≥ 5 días con comida registrada y ≥ 4 pesajes por semana, estima el gasto con ingesta y tendencia de peso y **propone** un cambio de máx. ±150 kcal, con explicación. Solo se aplica si el usuario confirma. Nunca propone < 1,500 kcal ni ritmos fuera de los límites de RF-G5. |
| RF-M8 | Registro de peso y % de grasa (capturado de báscula de bioimpedancia) con tendencia suavizada. |

### 1.4 Agua (MVP)
| ID | Requisito |
|---|---|
| RF-A1 | 3 botones de vaso personalizables (volumen y nombre) en Hoy; un toque registra; "deshacer" visible 5 s. |
| RF-A2 | Meta diaria = ml/kg × último peso + extra en días con entrenamiento (valores editables) o fija. |
| RF-A3 | Indicador "ritmo": cuánto falta para ir al día según la hora y el horario activo. |
| RF-A4 | Historial y racha de días con meta cumplida. |
| RF-A5 (v2) | Recordatorios push (app instalada, permiso tras un toque, Apps Script + FCM). |

### 1.5 Sueño (MVP)
| ID | Requisito |
|---|---|
| RF-S1 | Botones "Me voy a dormir" / "Desperté" + calidad 1–5; edición manual de horas. Sesión abierta persiste aunque se cierre la app. |
| RF-S2 | Siestas registradas aparte; suman al sueño total del día. |
| RF-S3 | La noche cuenta para el **día local en que se despierta**. |
| RF-S4 | Promedio, regularidad (variación de horas de dormir y despertar) y **deuda de sueño de 14 días** con necesidad configurable (ej. 8 h). Los días sin registro no cuentan como 0 y se informa la cobertura. |

### 1.6 Metas (MVP salvo indicación)
| ID | Requisito |
|---|---|
| RF-G1 | Meta de peso/composición: inicial, objetivo, fecha, ritmo y proyección. Puede encadenarse en fases (ej. volumen → definición). |
| RF-G2 | Meta de entrenamiento: fuerza en un ejercicio (peso o 1RM), frecuencia semanal, volumen o cardio. |
| RF-G3 | Meta de habilidad por niveles con criterio para subir (ej. "3×8 limpias en 2 sesiones"), con plantillas editables. |
| RF-G4 | Cada meta se divide en hitos semanales; muestra adelantado/en ritmo/atrasado. |
| RF-G5 | Cada lunes propone ajustes (fecha, ritmo o kcal) que el usuario elige. Avisa si el ritmo es poco realista o riesgoso (ej. subir > 0.5 % o bajar > 1 % del peso por semana). |

### 1.7 Reportes y perfil
| ID | Requisito | Prioridad |
|---|---|---|
| RF-R1 | Reportes semanales (lunes–domingo), mensuales y anuales con historial consultable y paginado. | MVP |
| RF-R2 | Contenido: entrenamientos, tiempo, volumen, series por músculo, récords, cumplimiento de macros, agua, sueño, peso y avance de metas, cada uno comparado con el periodo anterior. | MVP |
| RF-R3 | Generación sin servidor: al abrir la app se crean los periodos **cerrados** que falten; ID determinista (`S-2026-W51`, `M-2026-12`, `A-2026`); se recalcula si se editan datos de ese periodo. | MVP |
| RF-R4 | Distingue "sin registro" de "cero"; los promedios usan solo días con registro y muestran la cobertura (ej. 5/7). | MVP |
| RF-R5 | Exportar reporte a PDF (hoja de impresión de iOS). | MVP |
| RF-R6 | Respaldo completo JSON + CSV y **restauración** desde JSON (con vista previa). Recordatorio semanal en Hoy. | MVP |
| RF-R7 | Relación sueño/alimentación/rendimiento por grupos, con "asociación, no causa" y n mínimo. | v2 |
| RF-R8 | Exportar reporte como imagen. | v2 |
| RF-R9 | Resumen del año con música, del 30 de diciembre al 10 de enero: solo pantallas con datos suficientes, tipo de atleta y tarjeta para compartir sin peso, calorías ni sueño. | MVP |

### 1.8 Sistema
| ID | Requisito |
|---|---|
| RF-X1 | Indicador de sincronización: al día / N cambios pendientes / sin conexión / error. |
| RF-X2 | Aviso "Nueva versión disponible" con botón; **nunca** se aplica durante un entrenamiento activo. |

---

## 2. Requisitos no funcionales
| ID | Requisito |
|---|---|
| RNF-1 | **Costo cero**: Firebase Spark (Auth + Firestore), sin Cloud Functions ni Storage; GitHub Pages; Apps Script. Nada que pida tarjeta. |
| RNF-2 | **Offline primero**: todo registro funciona sin red y se sincroniza solo. |
| RNF-3 | **Una mano, pocos toques**: registrar serie = 1 toque; vaso de agua = 1 toque; acciones principales en la mitad inferior; objetivos táctiles ≥ 48 px. |
| RNF-4 | **Seguridad**: reglas que aíslan `users/{uid}/**`, exigen claim `miembro` y validan forma y tamaño de cada documento; probadas con el emulador. Ningún secreto en el repo. |
| RNF-5 | **Cuota**: pantalla Hoy = 1 lectura de documento del día; reportes leídos de documentos agregados; listas paginadas (20 elementos). |
| RNF-6 | **Fechas**: zona `America/Mexico_City`; cada registro guarda timestamp y `fechaLocal` (AAAA-MM-DD). Día cierra a medianoche; una comida puede moverse al día anterior. |
| RNF-7 | **iOS / GitHub Pages**: rutas relativas, `scope` y `start_url` = `./`; manifest, íconos, `apple-touch-icon`, áreas seguras (`env(safe-area-inset-*)`). |
| RNF-8 | **Convivencia en el origen** `jazyelae.github.io`: cachés e IndexedDB con prefijo `macros-`; el service worker solo borra cachés `macros-*`. |
| RNF-9 | **Compatibilidad**: no depende de `BarcodeDetector`, vibración ni Apple Salud. |
| RNF-10 | **Estilo**: oscuro azul noche con superficies translúcidas tipo vidrio (con alternativa sólida si `backdrop-filter` no existe o si se pide reducir transparencia). |
| RNF-11 | **Accesibilidad**: contraste AA, tamaño de texto respetando ajustes, sin depender solo del color. |
| RNF-12 | **Calidad**: pruebas automatizadas de la lógica (unidades, 1RM, fechas, macros, reportes, metas, deuda de sueño) y de las reglas. |
| RNF-13 | **Sin datos simulados en producción**: no hay modo demo ni botones sin función. |

---

## 3. Historias de usuario y criterios de aceptación

**HU-1 Registrar una serie con una mano.** Como usuario en el gimnasio quiero confirmar una serie con un toque.
- Dado un entrenamiento activo, cuando toco ✓ en una serie precargada, se guarda (también sin conexión) y arranca el descanso del tipo de serie.
- Si cierro la app a la fuerza y la reabro, el entrenamiento sigue en la misma serie y el descanso muestra el tiempo real restante.

**HU-2 Plantilla heavy duty.** Como usuario quiero que la app calcule mis pesos.
- Con una serie tope de ejemplo de 100 kg, incremento 2.5 kg y plantilla de ejemplo 40 %×8, 70 %×5, 100 % fallo, −15 % fallo, propone 40 kg×8, 70 kg×5, 100 kg, 85 kg.
- Con incremento de 5 lb en máquina y tope de 97 lb, los pesos se redondean al múltiplo de 5 lb más cercano.

**HU-3 Unidades mixtas.** Guardar 100 lb produce `{valor:100, unidad:"lb", kg:45.36}`; los totales de volumen usan `kg`; la pantalla muestra la unidad original.

**HU-4 Comida rápida.** Puedo agregar un alimento reciente en ≤ 3 toques y repetir una comida de ayer en 2 toques. El resumen se actualiza al instante.

**HU-5 Código de barras.** Escaneo un producto: si Open Food Facts lo tiene, veo sus valores por 100 g y elijo gramos; si no existe o no hay red, aparece el formulario manual con el código ya escrito.

**HU-6 Agua.** Un toque en un vaso suma su volumen; "deshacer" lo revierte; la racha sube al cumplir la meta.

**HU-7 Sueño.** Si duermo a las 23:30 del lunes y despierto a las 07:00 del martes, la noche cuenta para el martes (7 h 30 min). La deuda de 14 días ignora los días sin registro e indica "12/14 días con registro".

**HU-8 Meta de peso.** Creo una meta de ejemplo de 70 → 73 kg en 12 semanas; veo hitos semanales de +0.25 kg; si mi tendencia queda 0.5 kg abajo del hito, el lunes aparece una propuesta con opciones.

**HU-9 Reporte semanal.** Al abrir la app el lunes, se genera el reporte de la semana anterior una sola vez; si edito una comida de esa semana, el reporte se recalcula y conserva su ID.

**HU-10 Actualización segura.** Si hay versión nueva durante un entrenamiento, el aviso aparece hasta terminarlo.

**HU-11 Respaldo.** Descargo un JSON, borro un dato, restauro el JSON y la vista previa me dice qué se recupera; tras confirmar, el dato vuelve sin duplicar los demás.

**HU-12 Invitación.** Sin código válido puedo crear la cuenta, pero no veo ni guardo datos y la app me pide el código.

---

## 4. Fuera de alcance
- Lectura de Apple Salud, Apple Watch, detección automática del sueño, alarma inteligente.
- Registro de comida por foto, voz o IA; micronutrientes completos.
- Funciones sociales, feed, Strava.
- Notificaciones push en el MVP (quedan para v2).
- Puente con Apple Salud por Atajo (descartado).
- Cualquier servicio de pago o que pida tarjeta.
