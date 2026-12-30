// Service worker de Macros.
// - Cachés con prefijo propio "macros-": solo se borran esas (otras PWAs comparten el origen *.github.io).
// - Sin skipWaiting automático: la versión nueva espera hasta que la app la active con el aviso
//   "Nueva versión disponible" (nunca durante un entrenamiento).
// IMPORTANTE: sube VERSION cada vez que cambie un archivo de la app.
const VERSION = 'v36';
const PREFIJO = 'macros-';
const CACHE_APP = `${PREFIJO}app-${VERSION}`;
// Dibujos de ejercicios y del cuerpo: caché aparte para no bajarlos otra vez en cada versión. Súbele el número solo si cambian. Las miniaturas y el
// cuerpo se bajan todos (3 MB); los movimientos, al verlos y los de tus rutinas (js/ui/ilustracion.js).
const CACHE_IMG = `${PREFIJO}img-v4`;
// Lector de estudios (PDF y fotos, unos 8 MB): se baja solo la primera vez que se usa y se conserva entre versiones.
const CACHE_LECTOR = `${PREFIJO}lector-v1`;
const CACHE_DESTINO = `${PREFIJO}destino`;   // a dónde lleva el último aviso que se tocó
const CACHES_VIGENTES = [CACHE_APP, CACHE_IMG, CACHE_LECTOR, CACHE_DESTINO];

const APP_SHELL = [
  './',
  'index.html',
  'manifest.json',
  'css/temas.css', 'css/app.css', 'js/apariencia.js', 'js/rescate.js',
  'js/app.js', 'js/config.js', 'js/servicios.js', 'js/util.js', 'js/auth.js', 'js/datos.js',
  'js/pwa.js', 'js/transicion.js', 'js/fechas.js', 'js/unidades.js', 'js/vendor/firebase.js',
  'js/ids.js', 'js/borrador.js', 'js/sonido.js', 'js/fin-descanso.js', 'js/fuerza.js', 'js/entreno.js', 'js/datos-entreno.js', 'js/sesion-estado.js',
  'js/ui/acceso.js', 'js/ui/asistente.js', 'js/ui/hoy.js', 'js/resumen.js', 'js/ui/resumen.js', 'js/ui/resumen-dibujo.js', 'js/ui/neon.js', 'js/ui/perfil.js', 'js/ui/apariencia.js', 'js/ui/perfil-form.js', 'js/ui/admin.js',
  'js/ui/modal.js', 'js/ui/numeros.js', 'js/ui/barras.js', 'js/ui/terminado.js', 'js/ui/deslizar.js', 'js/ui/arrastrar.js', 'js/ui/camino.js', 'js/ui/vacio.js', 'img/reposo.webp', 'js/ui/carga.js', 'js/movimiento.js', 'js/ui/ilustracion.js', 'js/estudio.js', 'js/leer-archivo.js', 'js/ui/estudio.js', 'js/ui/entreno.js', 'js/ui/sesion.js', 'js/ui/rutinas.js', 'js/ui/calculadora.js', 'js/ui/ajustes-entreno.js',
  'js/nutricion.js', 'js/agua.js', 'js/sueno.js', 'js/metas.js', 'js/reportes.js', 'js/respaldo.js',
  'js/datos-dias.js', 'js/instalar.js', 'js/ui/instalar.js', 'js/ui/pedir-archivo.js', 'js/guias.js', 'js/ui/guia.js', 'js/cardio.js', 'js/datos-cardio.js', 'js/ui/cardio.js', 'js/lectura.js', 'js/datos-comida.js', 'js/datos-progreso.js', 'js/vendor/zxing.js',
  'js/social.js', 'js/datos-social.js', 'js/foto.js', 'js/ui/calendario.js', 'js/ui/publicacion.js', 'js/ui/publicar.js', 'js/ui/detalle-publicacion.js', 'js/ui/estadistica.js', 'js/ui/social.js', 'js/ui/amigos.js', 'js/ui/bloqueo.js', 'js/ui/comparar.js',
  'js/privacidad.js', 'js/datos-privacidad.js', 'js/ui/privacidad.js', 'js/tarjeta.js', 'js/porcion.js', 'js/datos-foto.js', 'js/ui/foto-comida.js', 'js/ui/tarjeta.js',
  'js/nombres-ejercicio.js', 'js/plan.js', 'js/rutina.js', 'js/ui/detalle-rutina.js', 'js/ui/subir-rutina.js',
  'js/musculos.js', 'js/racha.js', 'js/cuerpo-mapa.js', 'js/ui/cuerpo.js', 'js/ui/musculos.js', 'js/ui/racha.js', 'js/recorte.js', 'js/ui/recorte.js',
  'js/interprete.js', 'js/semana.js', 'js/datos-asistente.js', 'js/avisos.js', 'js/destino.js', 'js/ui/novedades.js', 'js/widget.js', 'js/datos-widget.js', 'js/ui/widgets.js', 'widgets/macros-scriptable.js', 'js/ui/pesa.js', 'js/ui/chat.js', 'js/ui/burbuja.js', 'js/ui/entreno-rapido.js', 'js/ui/mi-semana.js', 'js/vendor/avisos.js',
  'js/ui/grafica.js', 'js/ui/escaner.js', 'js/ui/objetivos.js', 'js/ui/comida.js', 'js/ui/agua-sueno.js',
  'js/ui/progreso.js', 'js/ui/metas-ui.js', 'js/ui/reportes.js', 'js/ui/respaldo.js',
  'datos/ejercicios.json', 'datos/alimentos.json', 'datos/habilidades.json',
  'img/carga/sube.bin', 'img/carga/cuesta.bin', 'img/carga/sube-claro.bin', 'img/carga/cuesta-claro.bin',
  'iconos/icon-192.png', 'iconos/icon-512.png', 'iconos/apple-touch-icon.png'
];

self.addEventListener('install', (evento) => {
  evento.waitUntil((async () => {
    const c = await caches.open(CACHE_APP);
    await guardarTodos(c, APP_SHELL);
    await guardarDibujos(c).catch(() => {});   // si falla la red aquí, la app se instala igual y cada dibujo se guarda al verlo
  })());
});

/** Con mala señal, un archivo que falla no echa a perder la descarga: se intenta tres veces. Si aun así falta alguno, esta versión no se instala: es todo o nada. */
async function guardarTodos(c, lista) {
  const faltan = [...lista];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let u = faltan.pop(); u; u = faltan.pop()) for (let vez = 1; ; vez++) {
      try { await c.add(new Request(u, { cache: 'no-cache' })); break; } catch (e) { if (vez === 3) throw e; await new Promise((si) => { setTimeout(si, 700 * vez); }); }   // no-cache: pregunta por cada archivo, pero solo baja los que cambiaron
    }
  }));
}

async function guardarDibujos(cacheApp) {
  const { ejercicios } = await (await cacheApp.match('datos/ejercicios.json')).json();
  const img = await caches.open(CACHE_IMG);
  const cuerpo = ['frente', 'espalda'].flatMap((v) => ['', '-claro'].flatMap((t) => [`img/cuerpo/${v}${t}.webp`, `img/cuerpo/${v}${t}-verde.webp`]));   // 1 MB
  const faltan = [...ejercicios.filter((e) => e.img).flatMap((e) => [`img/mini/${e.id}.webp`, `img/mini/${e.id}-claro.webp`]), ...cuerpo];   // la app cambia de tema sin red
  // De ocho en ocho para no saturar la red; si uno falla, los demás siguen y ese se guarda al verlo.
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let u = faltan.pop(); u; u = faltan.pop()) if (!(await img.match(u))) await img.add(new Request(u, { cache: 'reload' })).catch(() => {});
  }));
}

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    const nombres = await caches.keys();
    await Promise.all(nombres
      .filter((n) => n.startsWith(PREFIJO) && !CACHES_VIGENTES.includes(n))
      .map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (evento) => {
  if (evento.data?.tipo === 'activar') self.skipWaiting();
  if (evento.data?.tipo === 'fin-descanso') evento.waitUntil(finDescanso(String(evento.data.id), evento.data.suena === true));
});

// Avisos: llegan aunque la app esté cerrada. iOS exige mostrar siempre algo por cada uno.
self.addEventListener('push', (evento) => {
  let d = {};
  try { d = evento.data.json().data || {}; } catch { /* sin contenido: se muestra el aviso general */ }
  if (d.tipo === 'descanso') { evento.waitUntil(finDescanso(String(d.id))); return; }
  evento.waitUntil(Promise.all([
    self.registration.showNotification(d.titulo || 'Macros', { body: d.cuerpo || 'Hay novedades en tu semana.', icon: 'iconos/icon-192.png', lang: 'es-MX',
      ...(DESTINO.test(d.ir) ? { tag: d.tag || 'macros-amigos', renotify: true, data: { ir: d.ir } } : { tag: 'macros-semana' }) }),
    Number(d.n) > 0 ? self.navigator.setAppBadge?.(Number(d.n))?.catch(() => {}) : null,
    DESTINO.test(d.ir) ? ventanas().then((l) => l.forEach((c) => c.postMessage({ tipo: 'novedad' }))) : null   // con la app abierta, el número se actualiza al momento
  ]));
});
// Se acabó el descanso. Lo piden el servidor y, si sigue despierta, la app (js/fin-descanso.js): suena una sola vez y qué sigue lo dejó anotado la app.
const sonados = new Set();
async function finDescanso(id, suena = false) {
  const repetido = sonados.has(id);
  sonados.add(id);
  const c = await abrir(CACHE_DESTINO), nota = await (await c.match('descanso'))?.json().catch(() => null), todas = await self.registration.getNotifications(), TAG = 'macros-descanso';
  const ya = repetido || todas.some((n) => n.tag === TAG && n.data?.id === id), aLaVista = !suena && (await ventanas()).some((v) => v.visibilityState === 'visible');
  todas.filter((n) => n.tag === 'macros-entreno').forEach((n) => n.close());   // el de «en curso» ya no hace falta
  await self.registration.showNotification('¡Descanso terminado!', { body: nota?.id === id ? nota.cuerpo : 'Toca para volver a tu serie.', icon: 'iconos/icon-192.png', lang: 'es-MX', tag: TAG, data: { burbuja: 'entreno', id },
    ...(ya || aLaVista ? { silent: true } : { renotify: true, vibrate: [250, 120, 250, 120, 500] }) });
  if (aLaVista) (await self.registration.getNotifications({ tag: TAG })).forEach((n) => n.close());   // volvió justo antes: lo oye en la app
}
const DESTINO = /^#\/(publicacion|persona|novedades|comida|admin)(\/[\w-]{1,128}){0,3}$/;   // solo pantallas de la app
const ventanas = async () => (await self.clients.matchAll({ type: 'window' })).filter((c) => c.url.startsWith(self.registration.scope));
// Tocar un aviso de amigos abre esa interacción; el semanal, Mi semana. El destino también se deja guardado: el iPhone a veces abre la app en su
// pantalla de inicio, o la despierta sin entregarle el mensaje, y ella lo recoge de ahí (js/destino.js).
self.addEventListener('notificationclick', (evento) => {
  const { ir, burbuja } = evento.notification.data || {}, destino = ir ? { ir } : burbuja ? { burbuja: evento.action || burbuja } : null;   // burbuja: el aviso que se deja al salir a media rutina
  evento.notification.close();
  evento.waitUntil((async () => {
    const ts = Date.now();   // para que la app sepa que el mensaje y lo guardado son el mismo toque
    if (destino) try { await (await caches.open(CACHE_DESTINO)).put('destino', new Response(JSON.stringify({ ...destino, ts }))); } catch { /* sin espacio: queda el mensaje o la dirección */ }
    const [abierta] = await ventanas();
    if (!abierta) { await self.clients.openWindow(ir ? `./${ir}` : burbuja ? './' : './?ver=semana'); return; }
    await abierta.focus().catch(() => {});
    abierta.postMessage(destino ? { tipo: ir ? 'ir' : 'burbuja', ...destino, ts } : { tipo: 'ver-semana' });
  })());
});

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  if (peticion.method !== 'GET') return;
  const url = new URL(peticion.url);
  if (url.origin !== self.location.origin) return;             // Firebase, Apps Script, Open Food Facts: directo a la red
  if (!url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
  if (url.pathname.endsWith('/sw.js')) return;                 // para saber cuál es la última versión hay que preguntarle a la red
  if (peticion.mode === 'navigate') evento.respondWith(pagina(peticion));
  else evento.respondWith(cachePrimero(peticion));
});

// La página de la app: la guardada, para abrir al instante también con mala señal y siempre con los archivos de su misma versión. El navegador
// revisa sw.js en cada apertura: si hay versión nueva se instala aparte y sale el aviso. Otros archivos del sitio (el README) van a la red.
async function pagina(peticion) {
  const cache = await abrir(CACHE_APP), inicio = new URL(self.registration.scope).pathname, ruta = new URL(peticion.url).pathname;
  const guardada = await cache.match('index.html');
  if (guardada && (ruta === inicio || ruta === `${inicio}index.html`)) return guardada;
  try { return await fetch(peticion); } catch {
    return guardada || new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}
const abiertas = {};
const abrir = (nombre) => (abiertas[nombre] ||= caches.open(nombre).catch((e) => { delete abiertas[nombre]; throw e; }));   // son decenas de archivos por apertura: la caché se abre una vez

// Archivos propios: de la caché de ESTA app (no de cualquier caché del origen); si faltan, de la red.
async function cachePrimero(peticion) {
  const ruta = new URL(peticion.url).pathname;
  const cache = await abrir(/\/img\/(mini|anim|ejercicios|cuerpo)\//.test(ruta) ? CACHE_IMG : ruta.includes('/vendor/lector/') ? CACHE_LECTOR : CACHE_APP);
  const guardada = await cache.match(peticion, { ignoreSearch: true });
  if (guardada) return guardada;
  try {
    const r = await fetch(peticion);
    if (r.ok) cache.put(peticion, r.clone());
    return r;
  } catch {
    return new Response('', { status: 504, statusText: 'Sin conexión' });
  }
}
