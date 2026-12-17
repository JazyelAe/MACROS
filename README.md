# Macros

PWA personal para iPhone que reúne entrenamiento, macros, agua, sueño y metas.
HTML, CSS y JavaScript sin framework, Firebase (plan gratuito Spark), Google Apps Script y GitHub Pages. **Costo cero.**

- Requerimientos: [docs/REQUERIMIENTOS.md](docs/REQUERIMIENTOS.md)
- Arquitectura: [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md)
- Plan por fases: [docs/PLAN.md](docs/PLAN.md)

## Estado
| Fase | Contenido | Estado |
|---|---|---|
| 1 | Base, instalación, cuenta, invitaciones, perfil, sin conexión, actualización | ✅ |
| 2 | Entrenamiento (rutinas, heavy duty, descanso, historial, récords, calculadora). Importar de Hevy: pendiente de un CSV real | ✅ |
| 3 | Macros: búsqueda en 167 alimentos USDA, comidas por hora, recientes, favoritos, repetir comida, recetas, alimentos propios, código de barras (cámara + escrito, Open Food Facts), metas P/C/G, peso y % de grasa con tendencia, revisión adaptativa semanal | ✅ |
| 4 | Agua (meta por peso o fija, extra al entrenar, vasos de un toque con deshacer, ritmo, racha) y sueño (me voy a dormir/desperté, siestas, calidad, edición, promedio, deuda de 14 días, regularidad) | ✅ |
| 5 | Metas | pendiente |
| 6 | Reportes y respaldo | pendiente |
| 7 | Pulido | pendiente |

## Uso: entrenamiento
1. **Entreno → Ajustes**: escribe tu plantilla heavy duty (porcentajes y repeticiones de aproximación, % del back-off), tu rango de repeticiones, descansos por tipo de serie, incrementos y discos. Los valores que trae son genéricos.
2. **Entreno → + Nueva**: nombre, días de la semana y ejercicios. Cada uno puede ser *Heavy duty* (aproximaciones + serie al fallo + back-off; el 2.º ejercicio del mismo músculo usa la variante corta) o *Libre* (n series). Marca una letra para hacer superseries.
3. **Hoy → ▶ Empezar**: los pesos vienen de la última vez. Toca una serie para editarla y **✓** para marcarla; arranca el descanso. Al cambiar el peso de la serie al fallo se recalculan las demás.
4. Si cierras la app a media sesión, al abrirla vuelve a la sesión. Funciona sin conexión y se sincroniza después.
5. **Terminar** guarda el resumen, los récords y la memoria de cada ejercicio. La próxima vez verás "Antes" y una sugerencia de doble progresión.

Limitaciones honestas: con la pantalla bloqueada iOS suspende la app, así que el aviso de fin de descanso no suena (al volver verás el tiempo real). Una PWA no lee Apple Salud.

## Uso: comida
1. **Comida → Configura tus metas**: proteína, carbohidratos y grasa en gramos. La meta de kcal es **P×4 + C×4 + G×9** (o un valor fijo, si lo eliges). Escribe también el ritmo que buscas en kg por semana (+ subir, − bajar, 0 mantener).
2. **+ Agregar alimento**: busca (sin importar acentos), elige y escribe los gramos o toca una porción. Se agrega a la comida en curso (la que empezó hace ≤ 90 min) o crea una nueva con la hora actual.
   - Los **recientes** tienen un botón **+ N g** que agrega la misma cantidad de la última vez en un toque. La ★ marca favoritos.
3. **Escanear código**: apunta la cámara al código de barras o escríbelo. Si ya lo guardaste, aparece al instante; si no, se busca en Open Food Facts y queda guardado en **Mis alimentos** (la próxima vez funciona sin red). Si no existe o no hay red, se abre la captura manual con el código ya escrito (puedes capturar "por porción" y la app lo convierte a 100 g).
4. **Repetir comida**: elige el día y toca **Copiar**. Las comidas se editan con **···** (nombre, hora, mover al día anterior o eliminar) y cada alimento tocándolo.
5. **Recetas**: ingredientes, porciones y, si quieres, el peso ya cocinado. Se agregan por porción como cualquier alimento.
6. **Peso**: escríbelo (y el % de grasa de tu báscula) en la pestaña Comida. **Peso y tendencia** muestra la media suavizada: úsala en lugar del dato de un día.
7. **Revisión semanal**: con al menos 14 días de historial y, en cada una de las dos últimas semanas, ≥ 5 días con comida y ≥ 4 pesajes, la app estima tu gasto y **propone** un cambio de máximo ±150 kcal (nunca menos de 1,500 kcal; el ritmo se limita a subir ≤ 0.5 % o bajar ≤ 1 % del peso por semana). Solo se aplica si tocas **Aplicar**; mueve los carbohidratos y deja igual la proteína y la grasa.

Datos: los 167 alimentos base vienen de **USDA FoodData Central** (SR Legacy, dominio público) con su ID `fdc`; se generan con `tools/alimentos-usda.py` y viven en `datos/alimentos.json` (funcionan sin conexión, no requieren API key). Las kcal de cada alimento son las de USDA o de la etiqueta, así que pueden no coincidir exactamente con P×4 + C×4 + G×9 (la fibra y el alcohol cambian la cuenta). Los productos escaneados vienen de [Open Food Facts](https://world.openfoodfacts.org) (base abierta; revisa que los valores coincidan con tu etiqueta). El lector de códigos es [ZXing](https://github.com/zxing-js/library) (Apache-2.0), incluido en `js/vendor/zxing.js`; no depende de `BarcodeDetector`.

## Uso: agua y sueño
1. **Agua** (tarjeta en Hoy): toca un vaso y se suma al instante; durante 5 s aparece **Deshacer**. La meta es **35 ml por kg** de tu último peso (o una cantidad fija) más un extra los días con entrenamiento. "Te faltan X para ir al día" compara con lo que llevarías a esa hora dentro de tu horario activo. La **racha** cuenta días seguidos con la meta cumplida (hoy no la rompe mientras el día siga abierto).
2. **Sueño** (tarjeta en Hoy): **Me voy a dormir** al acostarte y **Desperté** al levantarte; si iOS cierra la app en la noche, al abrirla sigue contando (se guarda en el teléfono y en tu cuenta). La noche cuenta para el día en que despiertas. Después puedes calificarla del 1 al 5 (opcional). **Siesta** funciona igual y se suma al día.
3. **Sueño → Registro**: toca un día para registrar o corregir la noche a mano (y restar el rato despierto). Si te despertaste y volviste a dormir con los botones, los tramos se suman sin contar el rato despierto.
4. Cifras: **promedio de 7 días**, **deuda de sueño** de 14 días (los días recientes pesan más) y **regularidad** (cuánto varían tus horas de dormir y despertar). Los días sin registro no cuentan como 0: cada cifra dice cuántos días tienen datos.
5. **Ajustes de agua y sueño**: ml por kg o meta fija, extra por entrenar, nombre y ml de los 3 vasos, horario activo y horas que necesitas dormir.

La app no lee Apple Salud ni el reloj: una app web no tiene acceso a esos datos, así que el sueño se registra con los botones o a mano.

## Instalar en el iPhone
1. Abre `https://<tu-usuario>.github.io/macros/` en **Safari**.
2. Toca **Compartir** → **Agregar a inicio** → **Agregar**.
3. Abre **Macros** desde el ícono y **entonces** crea tu cuenta o inicia sesión.
   Safari y la app instalada no comparten sesión ni datos: si inicias sesión en Safari, tendrás que hacerlo otra vez en la app.
4. Escribe tu código de invitación.

## Seguridad: qué es público y qué no
- La configuración web de Firebase (`js/config.js`) **es pública por diseño**: solo identifica el proyecto. Cualquiera la ve al abrir la app.
- Lo que protege tus datos son las **reglas de Firestore** (`firestore.rules`): solo tú, con sesión iniciada y con invitación aceptada, puedes leer o escribir `users/<tu uid>`. Las reglas también validan cada campo.
- **Secreto de verdad**: la clave JSON de la cuenta de servicio. Vive **solo** en Propiedades del script de Apps Script. Nunca la subas al repo (`.gitignore` ya bloquea los nombres típicos).
- Sin Cloud Functions no se puede impedir que alguien cree una cuenta de Firebase Auth, pero sin invitación no puede leer ni guardar nada.

---

## Guía de configuración (Windows / PowerShell)

Necesitas: cuenta de Google, cuenta de GitHub, [Git para Windows](https://git-scm.com/download/win) y [Node.js LTS](https://nodejs.org/).

### 1. Repositorio y GitHub Pages
1. En GitHub crea el repositorio **público** `macros` (vacío).
2. Clónalo y entra a la carpeta:
   ```powershell
   cd $HOME\Documents
   git clone https://github.com/<tu-usuario>/macros.git
   cd macros
   ```
3. Cuando el código esté en `main`: GitHub → **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
   La URL será `https://<tu-usuario>.github.io/macros/` (tarda 1–2 minutos).

### 2. Proyecto de Firebase (nuevo, separado de otras apps)
1. Entra a <https://console.firebase.google.com> → **Agregar proyecto** → nombre `macros` (o el que quieras). Google Analytics: **no** es necesario. Queda en plan **Spark** (gratis, sin tarjeta).
2. **Authentication → Comenzar → Método de acceso → Correo electrónico/contraseña → Habilitar → Guardar.**
3. **Authentication → Configuración → Dominios autorizados → Agregar dominio →** `<tu-usuario>.github.io`.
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
4. Para invitar a alguien: **Perfil → Invitaciones (admin) → Crear código**. El código se muestra una sola vez.

---

## Desarrollo local
```powershell
npm install
npm test               # pruebas de lógica y del backend (simulador de Apps Script)
npm run test:reglas    # reglas de Firestore en el emulador (requiere Java 11 o más nuevo)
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
node pruebas/e2e/fase3.mjs docs/capturas   # simula la cámara con un video y Open Food Facts
node pruebas/e2e/fase4.mjs docs/capturas   # agua y sueño
node pruebas/e2e/actualizacion.mjs
```
- `js/vendor/firebase.js` (SDK de Firebase) y `js/vendor/zxing.js` (lector de códigos) están empaquetados: sin CDN, funcionan sin conexión. Para actualizarlos: `npm run vendor`.
- `datos/alimentos.json` se regenera con `npm run alimentos -- <carpeta del CSV de SR Legacy> datos/alimentos.json` (instrucciones en `tools/alimentos-usda.py`).
- **Cada vez que cambies un archivo de la app, sube `VERSION` en `sw.js`.** La app mostrará "Nueva versión disponible" (nunca durante un entrenamiento).

## Respaldo
La exportación JSON/CSV y la restauración llegan en la fase 6. Mientras tanto tus datos viven en Firestore y en la caché del teléfono.
