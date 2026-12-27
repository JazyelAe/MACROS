# Macros — Plan de construcción

Cada fase termina con: pruebas de la lógica (`node --test`), verificación en Chromium con tamaño de iPhone (en línea y sin conexión), commit claro, publicación en GitHub Pages y un resumen de qué funciona, qué falta y qué probar en el iPhone.

## Requisitos previos (los hace el dueño; guía en PowerShell en el README)
- Repo público `macros` creado y conectado a la sesión.
- Proyecto de Firebase **nuevo**: Auth con correo/contraseña, Firestore, dominio `<usuario>.github.io` autorizado.
- Apps Script con la cuenta de servicio en Propiedades del script.
- (Pendiente) CSV real de Hevy y, si se quiere, la paleta del proyecto del INAOE.

## Fase 1 — Base + login
1. Estructura, manifest, íconos, SW con prefijo `macros-` y aviso de versión.
2. `fechas.js`, `unidades.js` con pruebas.
3. Registro, login, recuperación, cierre, eliminación de cuenta; pantalla de instalación.
4. Apps Script: invitaciones y claim `miembro`; pantalla admin.
5. Reglas base + pruebas en el emulador.
6. Indicador de sincronización; navegación con 5 pestañas; estilo azul noche vidrio.
**Comprobar:** sin invitación no hay acceso; con invitación sí; app instalable y abre sin conexión; otro usuario no lee mis datos (emulador).

## Fase 2 — Entrenamiento
1. Biblioteca base + ejercicios propios; rutinas por día.
2. Pantalla de sesión: serie precargada + ✓, tipos, superseries, RIR, notas, vez anterior.
3. Plantilla heavy duty y redondeo por equipo; descanso con hora de fin; Wake Lock.
4. Borrador en IndexedDB y reanudación tras cierre forzado.
5. Récords, 1RM, doble progresión; calculadoras de discos y calentamiento.
6. Importación de Hevy **solo si ya está el CSV real**.
**Comprobar:** pruebas de 1RM, plantilla y unidades; sesión completa sin conexión que se sincroniza al volver; recargar a mitad de sesión no pierde series.

## Fase 3 — Macros
1. JSON de alimentos USDA (~150) con fuente; búsqueda.
2. Comidas por hora, recientes, favoritos, repetir comida, recetas, alimentos propios.
3. Escáner + código manual + Open Food Facts con respaldo manual.
4. Resumen del día; peso y % grasa; tendencia; gasto adaptativo con propuesta y confirmación.
**Comprobar:** pruebas de sumas, recetas y adaptativo (datos insuficientes → sin propuesta; límite ±150); flujo sin red.

## Fase 4 — Agua y sueño
1. Vasos personalizables, deshacer, meta por peso, ritmo, racha.
2. Dormir/Desperté, siestas, calidad, edición; deuda 14 días, regularidad, promedio.
**Comprobar:** pruebas de asignación de noche, deuda con días faltantes, racha.

## Fase 5 — Metas
1. Peso/composición con fases encadenadas; fuerza, frecuencia, volumen, cardio; habilidad con plantillas.
2. Hitos semanales, estado, propuestas del lunes y avisos de riesgo.
**Comprobar:** pruebas de hitos, proyección y avisos.

## Fase 6 — Reportes y respaldo
1. Generación de periodos faltantes con ID determinista y recálculo por "sucios".
2. Vistas semanal, mensual y anual con comparación y cobertura; paginación.
3. PDF por impresión; respaldo JSON + CSV y restauración con vista previa; recordatorio semanal.
**Comprobar:** pruebas de periodos (cambio de año, semana 53), "sin registro" ≠ 0, idempotencia; restaurar en cuenta vacía.

## Fase 7 — Pulido y entrega
Accesibilidad, rendimiento, revisión de cuota, README (instalación, uso, respaldo), guía PowerShell (Firebase, dominio, reglas, Pages, Apps Script) y lista de pruebas en iPhone real.

## Fase 8 — Asistente
1. Chat que convierte texto en comidas, mediciones y metas; tabla, confirmación y deshacer.
2. Plan por etapas con fecha y calorías al cambiar de etapa.
3. *Mi semana* (logros, consejos, decisiones) y un aviso semanal al teléfono.
**Comprobar:** pruebas de alimentos, horas, cambios y etapas; límites y respaldo de modelos en el servidor simulado; flujo completo en navegador.

## v2
Rutinas desde el chat; avisos de agua y sueño con Apps Script; relación sueño/comida/rendimiento; exportar imagen.
