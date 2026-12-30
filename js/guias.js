// Las guías de primera vez: qué se enseña en cada pantalla y cuáles ya se vieron. Módulo puro (solo toca localStorage). Las pinta ui/guia.js.
// Un paso es { en, t, d, lista?, toca? }: en = selector de lo que se ilumina (o varios: gana el primero que esté a la vista), t = título, d = qué hacer.
// Sin `en`, la burbuja va al centro. toca: false = lo iluminado no es un botón. Un paso cuyo botón no está a la vista se salta.
export const GUIAS = {
  hoy: [
    { t: 'Empieza por aquí', d: 'Esta es tu pantalla de cada día. Para arrancar haz tres cosas:', lista: ['Pon tus metas de comida', 'Crea o sube tu rutina', 'Registra lo que comas hoy'] },
    { en: '#tarjeta-macros a[href="#/metas/diarias"]', t: '1. Pon tus metas', d: 'Toca aquí y escribe tus gramos de proteína, carbohidratos y grasa. Con eso la app te dice cuánto te falta cada día.' },
    { en: '#pestanas [data-ruta=entreno]', t: '2. Crea tu rutina', d: 'En Entreno la armas paso a paso, o la subes si ya la tienes en PDF, Word o foto.' },
    { en: '#tarjeta-macros a.boton.primario', t: '3. Registra lo que comes', d: 'Búscalo por nombre. Con Foto o Escanear, a un lado, es más rápido.' },
    { en: '#asistente', t: 'Si te atoras, pregunta', d: 'La pesita es tu asistente. Escríbele «comí dos tacos y un refresco» y lo registra por ti.' }
  ],
  entreno: [
    { en: '[data-empezar]', t: 'Empieza tu rutina', d: 'Toca aquí al llegar al gimnasio. Tus pesos de la vez pasada ya vienen puestos.' },
    { en: '#subir-rutina', t: '¿Ya tienes una rutina?', d: 'Súbela en PDF, Word o foto y la app la arma sola. La revisas antes de guardarla.' },
    { en: 'a[href="#/rutina/nueva"]', t: 'O créala desde cero', d: 'Le pones nombre, eliges los días y agregas los ejercicios.' },
    { en: '#libre', t: 'Sin rutina también puedes', d: 'Entreno libre empieza vacío y agregas ejercicios sobre la marcha.' },
    { en: '#cardio-aparte', t: 'Registra tu cardio', d: 'Con cronómetro o escribiendo los minutos. Suma a tu semana aunque no hagas pesas.' }
  ],
  rutina: [
    { en: '#nombre', t: 'Ponle un nombre', d: 'Por ejemplo, Pierna, Empuje o Torso A.' },
    { en: '.dias', t: 'Elige sus días', d: 'Esos días te sale en Hoy, lista para empezar.', toca: false },
    { en: '#agregar', t: 'Agrega ejercicios', d: 'Busca por nombre o por músculo y marca varios a la vez. De 4 a 6 por día es un buen inicio.' },
    { en: '#guardar', t: 'Guárdala', d: 'La puedes cambiar cuando quieras.' }
  ],
  'sesion-vacia': [{ en: '#agregar-ej', t: 'Agrega tu primer ejercicio', d: 'Búscalo por nombre o por músculo. Si vienes a hacer cardio, usa el botón de al lado.' }],
  sesion: [
    { en: '.serie [data-campo=valor]', t: 'Escribe el peso', d: 'Y a la derecha, las repeticiones que hiciste. La próxima vez ya vendrán puestos.' },
    { en: '.serie .check', t: 'Toca ✓ al acabar la serie', d: 'Tu descanso empieza solo y suena cuando termina.' },
    { en: '.serie .marca-serie', t: 'El número también se toca', d: 'Sirve para marcar una serie ligera de aproximación o una al fallo.' },
    { en: '#agregar-cardio', t: 'Si haces cardio, agrégalo', d: 'Lleva su propio cronómetro y no cuenta como series.' },
    { en: '#terminar', t: 'Al final, toca Terminar', d: 'Solo se guarda lo que marcaste con ✓.' }
  ],
  cardio: [{ en: '#nuevo-cardio', t: 'Registra tu cardio', d: 'Elige la actividad y toca Empezar para usar el cronómetro, o escribe los minutos si ya lo hiciste.' }],
  ejercicios: [
    { en: '#buscar', t: 'Busca un ejercicio', d: 'Tócalo en la lista para ver cómo se hace, qué músculos trabaja y tus récords.' },
    { en: '#nuevo', t: '¿No está el tuyo?', d: 'Créalo con su nombre y el músculo que trabaja.' }
  ],
  ajustes: [
    { t: 'Al principio, déjalo así', d: 'Lo que ya viene puesto funciona para casi todos. Vuelve cuando lleves unas semanas entrenando.' },
    { en: '[data-descanso=normal]', t: 'Lo que más se cambia', d: 'Los segundos de descanso entre series. Aquí ajustas los de una serie normal.' }
  ],
  historial: [{ t: 'Aquí se guardan tus entrenamientos', d: 'Toca cualquiera para ver sus series, publicarlo o borrarlo. El primero sale cuando toques Terminar.' }],
  comida: [
    { en: '#resumen a.boton.primario', t: 'Agrega lo que comiste', d: 'Búscalo por nombre y pon cuánto fue, en gramos o en piezas.' },
    { en: '#resumen [data-foto-comida]', t: 'O tómale una foto', d: 'La app calcula los macros y te pregunta lo que no vea claro. Es un cálculo aproximado: revísalo antes de guardar.' },
    { en: '#escanear-dia', t: 'Escanea lo empacado', d: 'Apunta la cámara al código de barras.' },
    { en: '#repetir', t: '¿Comes lo mismo seguido?', d: 'Copia una comida de otro día sin volver a buscar nada.' }
  ],
  agregar: [
    { en: '#buscar', t: 'Escribe el alimento', d: 'Por ejemplo, «arroz». Tócalo en la lista y pon cuánto comiste.' },
    { en: '#nuevo-alimento', t: '¿No aparece?', d: 'Créalo con los datos de su etiqueta. Se queda guardado para la próxima.' },
    { en: '#listo', t: 'Cuando acabes', d: 'Toca Listo. Puedes agregar varios alimentos antes.' }
  ],
  foto: [
    { en: '[data-toma="0"]', t: 'Primero, desde arriba', d: 'Que se vea todo el plato. Con la tarjeta impresa a un lado se equivoca menos.' },
    { en: '[data-toma="1"]', t: 'De lado, si quieres', d: 'Ayuda a calcular qué tan alto está servido.' },
    { en: '#toma-nota', t: 'Cuéntale lo que no se ve', d: 'Aceite, azúcar, crema o si la leche es light. Es lo que más cambia la cuenta.' }
  ],
  alimentos: [{ en: '#nuevo', t: 'Tus propios alimentos', d: 'Guarda aquí lo que comes seguido y no está en la lista, con los datos de su etiqueta.' }],
  receta: [
    { en: '#agregar', t: 'Agrega los ingredientes', d: 'Uno por uno, con lo que pesan crudos.' },
    { en: '#porciones', t: 'Cuántas porciones salen', d: 'Así después registras «una porción» y listo.' }
  ],
  objetivos: [
    { en: '#p', t: 'La proteína va primero', d: 'Si entrenas con pesas, lo común es de 1.6 a 2.2 gramos por cada kilo que pesas. Si un nutriólogo te dio tus números, usa esos.' },
    { en: '#c', t: 'Luego carbohidratos y grasa', d: 'Escribe los dos y las calorías se suman solas.' },
    { en: '#form [type=submit]', t: 'Guarda tus metas', d: 'Al volver a Hoy verás cuánto te falta de cada una.' }
  ],
  progreso: [
    { en: '.historia-cuerpo', t: 'Lo que trabajaste esta semana', d: 'Cada músculo se pinta de verde según las series que hagas. Tócalo para ver el detalle.' },
    { en: '#pesar', t: 'Registra tu peso', d: 'Varias veces por semana y en condiciones parecidas. La app mira la tendencia, no un día suelto.' },
    { en: '#lo-demas a[href="#/metas"]', t: 'Ponte una meta', d: 'De peso, de fuerza o de constancia. Cada semana te dice cómo vas.' }
  ],
  cuerpo: [{ en: '#pesar', t: 'Registra tu peso', d: 'También grasa y músculo, si tu báscula los da. Con dos registros ya se dibuja tu gráfica.' }],
  musculos: [{ en: '[data-musculo]', t: 'Toca un músculo', d: 'Te dice cuántas series lleva esta semana y con qué ejercicios.' }],
  metas: [{ en: 'a[href="#/meta/nueva"]', t: 'Crea tu primera meta', d: 'Empieza con una sola. La puedes cambiar después.' }],
  'meta-nueva': [
    { en: '#tipo', t: 'Elige qué quieres lograr', d: 'Bajar o subir de peso, más fuerza, entrenar más días o hacer más cardio.' },
    { en: '#objetivo', t: 'Pon un número', d: 'Y abajo, para cuándo. Si el ritmo es muy rápido, la app te avisa.' }
  ],
  reportes: [{ en: '[data-t=S]', t: 'Tu semana en números', d: 'Sale sola al terminar cada semana. También hay de mes y de año.' }],
  agua: [
    { t: 'El agua se registra en Hoy', d: 'Un toque por cada vaso, botella o termo. Aquí ves cómo vas en las últimas dos semanas.' },
    { en: 'a[href="#/metas/diarias"], a[href="#/objetivos"]', t: 'Cambia tu meta o tus vasos', d: 'Pon cuánto le cabe al vaso que usas de verdad.' }
  ],
  sueno: [{ en: '#agregar-noche', t: 'Agrega una noche', d: 'Lo más fácil es usar Hoy: toca Dormir al acostarte y Desperté al levantarte. Si se te olvida, ponla aquí.' }],
  'perfil-nuevo': [
    { en: '#s-usuario', t: 'Crea tu perfil para tener amigos', d: 'Elige un nombre de usuario. Es opcional: todo lo demás funciona sin perfil.' },
    { en: '#form-social [type=submit]', t: 'Tu información es tuya', d: 'Tus amigos ven tus entrenamientos y récords. Tu peso, tus comidas y tu sueño, no.' },
    { en: 'a[href="#/configuracion"]', t: 'Aquí está Configuración', d: 'Avisos, unidades, apariencia y respaldo.' }
  ],
  perfil: [
    { en: '.acciones-perfil a[href="#/qr"]', t: 'Agrega a tus amigos', d: 'Que escaneen tu código, o mándales tu enlace.' },
    { en: '.ir-amigos', t: 'Lo que hacen tus amigos', d: 'Aquí ves lo que publican y te comparas con ellos.' },
    { en: 'a[href="#/novedades"]', t: 'Tus novedades', d: 'Solicitudes, me gusta y comentarios.' }
  ],
  qr: [
    { en: '#compartir', t: 'Manda tu enlace', d: 'Por WhatsApp o por donde quieras. Te llega una solicitud y tú decides si la aceptas.' },
    { en: '#escanear', t: 'O escanea el suyo', d: 'Si están juntos, es lo más rápido.' }
  ],
  amigos: [{ en: 'a[href="#/qr"]', t: 'Agrega a tu primer amigo', d: 'Con tu código o tu enlace. Aquí saldrá lo que publique.' }],
  configuracion: [
    { en: 'a[href="#/metas/diarias"]', t: 'Lo primero: tus metas', d: 'Macros, agua y sueño. Lo demás ya viene listo para usarse.' },
    { en: 'a[href="#/avisos"]', t: 'Activa el aviso del descanso', d: 'Suena aunque uses otra app o bloquees el teléfono.' },
    { en: '#ver-guias', t: 'Para volver a ver las guías', d: 'Tócalo cuando quieras repasarlas.' }
  ],
  avisos: [{ en: '.interruptor:has([data-tipo=descanso])', t: 'El más útil', d: 'Te avisa cuando termina tu descanso aunque estés en otra app.', toca: false }],
  respaldo: [{ en: '#json', t: 'Una copia para ti', d: 'Cada martes la app guarda una sola. Esta es para tenerla tú en tu teléfono.' }],
  widgets: [{ en: '#crear', t: 'Tus números sin abrir la app', d: 'Crea tu widget y sigue los pasos de tu teléfono o tu reloj.' }],
  tarjeta: [
    { en: '[data-bajar=casa]', t: 'Imprime la tarjeta', d: 'En papel mate y al 100 %. Junto al plato, le dice a la app de qué tamaño es todo.' },
    { en: '#probar', t: 'Pruébala antes de usarla', d: 'Tómale una foto y te dice si la reconoció.' },
    { en: 'a[href="#/trastes"]', t: 'Mide tu vaso y tu plato', d: 'Se hace una vez y las bebidas salen mucho mejor.' }
  ],
  trastes: [{ en: '#nuevo', t: 'Empieza con tu vaso', d: 'Mide el que más usas y cuánto le cabe. Después tu plato y tu tazón.' }],
  asistente: [
    { en: 'dialog.ia textarea', t: 'Cuéntale qué comiste', d: 'Con tus palabras: «dos huevos con tres tortillas». Te enseña el cálculo y tú lo confirmas.' },
    { en: 'dialog.ia .ia-camara', t: 'O mándale una foto', d: 'De lo que vas a comer.' },
    { en: 'dialog.ia [data-vista=semana]', t: 'Mira cómo vas', d: 'Mi semana junta tu comida, entrenamiento y sueño, y te sugiere qué mejorar.' }
  ]
};

/** Qué guía le toca a una pantalla. `hay(selector)`: ¿eso está en la pantalla? '' = ninguna. */
export function guiaDe(ruta, params = [], hay = () => false) {
  if (ruta === 'metas') return params[0] === 'diarias' ? 'objetivos' : 'metas';
  if (ruta === 'meta') return params[0] === 'nueva' ? 'meta-nueva' : '';
  if (ruta === 'historial') return params[0] ? '' : 'historial';
  if (ruta === 'sesion') return hay('.serie') ? 'sesion' : hay('.ejercicio') ? '' : 'sesion-vacia';
  if (hay('#form-social')) return ruta === 'editar-perfil' ? '' : 'perfil-nuevo';   // sin perfil, varias pantallas sociales mandan aquí
  return Object.hasOwn(GUIAS, ruta) ? ruta : '';
}

/* ---------- Cuáles ya se vieron, en este teléfono y con esta cuenta ---------- */
export const NUEVA = 30 * 86400000;   // la app se explica sola a las cuentas de menos de un mes; a las demás, si lo piden
const clave = (uid) => `macros-guias-${uid}`;
function leer(uid) { try { const x = JSON.parse(localStorage.getItem(clave(uid))); return x && typeof x === 'object' ? { v: {}, ...x } : { v: {} }; } catch { return { v: {} }; } }
function guardar(uid, x) { try { localStorage.setItem(clave(uid), JSON.stringify(x)); } catch { /* sin espacio: saldrán otra vez */ } }
/** En qué paso va la guía `id`, o -1 si ya no toca. `creada`: cuándo se creó la cuenta, en ms; null = se acaba de crear. */
export function pasoDe(uid, id, creada = null, ahora = Date.now()) {
  if (!Object.hasOwn(GUIAS, id)) return -1;
  const x = leer(uid);
  if (x.no || (!x.si && creada !== null && ahora - creada > NUEVA)) return -1;
  const n = x.v[id];
  return n === undefined ? 0 : Number.isInteger(n) && n > 0 && n < GUIAS[id].length ? n : -1;
}
/** Deja anotado por dónde va; `paso` = -1: ya se vio. */
export function anotarPaso(uid, id, paso) { const x = leer(uid); x.v[id] = paso; guardar(uid, x); }
export function apagarGuias(uid) { guardar(uid, { ...leer(uid), no: true, si: false }); }
/** «Ver las guías otra vez»: todas vuelven a salir, también en una cuenta con tiempo. */
export function repetirGuias(uid) { guardar(uid, { v: {}, si: true }); }
