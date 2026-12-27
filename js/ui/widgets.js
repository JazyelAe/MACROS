// Widgets: detecta el teléfono y da los pasos de su reloj (Apple Watch o Galaxy Watch). Una app web no puede instalar widgets por sí sola:
// se usan apps gratuitas de la tienda, que leen los números del día con una dirección secreta de cada persona.
import { esc, conCarga, toast, mensajeError, ICONOS } from '../util.js';
import { confirmar } from './modal.js';
import { htmlCarga } from './carga.js';
import { fechaLocal } from '../fechas.js';
import { formaWidget, plataforma, formulaKWGT } from '../widget.js';
import { claveGuardada, direccion, tieneWidget, resumenDeHoy, crearWidget, quitarWidget } from '../datos-widget.js';

const TIENDAS = {
  scriptable: 'https://apps.apple.com/app/scriptable/id1405459188', complicaIOS: 'https://apps.apple.com/app/complica/id6769922711',
  kwgt: 'https://play.google.com/store/apps/details?id=org.kustom.widget', complicaAndroid: 'https://play.google.com/store/apps/details?id=com.tridana.complica'
};
const enlace = (k, n) => `<a class="subrayado" href="${TIENDAS[k]}" target="_blank" rel="noopener">${n}</a>`;
const copiar = (que, texto) => `<button type="button" class="boton chico" data-copiar="${que}">${texto}</button>`;
const DATOS = [['kcalFaltan', 'Kcal que te faltan'], ['pFaltan', 'Proteína que te falta'], ['aguaPct', '% de agua'], ['entrenoTexto', 'Entreno de hoy']];
const RUTAS = `<div class="rutas">${DATOS.map(([k, n]) => `<button type="button" class="chip-boton" data-copiar="ruta:${k}"><b>${k}</b><small>${n}</small></button>`).join('')}</div>`;
const pasos = (titulo, l) => `<section class="tarjeta vidrio"><h2>${titulo}</h2><ol class="guia">${l.map((x) => `<li><div>${x}</div></li>`).join('')}</ol></section>`;
const PASOS = {
  ios: () => pasos('En tu iPhone', [
    `Instala ${enlace('scriptable', 'Scriptable')}. Es gratis.`,
    `Copia el código de tu widget. ${copiar('codigo', 'Copiar código')}`,
    'Abre Scriptable, toca +, pega el código y ponle de nombre Macros.',
    'En tu pantalla de inicio deja presionado un espacio vacío y toca Editar › Agregar widget. Busca Scriptable y elige el chico o el mediano.',
    'Deja presionado el widget, toca Editar widget y en Script elige Macros.',
    'También va en la pantalla de bloqueo: déjala presionada, toca Personalizar y agrégalo igual.'
  ]) + pasos('En tu Apple Watch', [
    `Instala ${enlace('complicaIOS', 'Complica')} en tu iPhone. Gratis te deja poner 2 datos. Pide iOS 17 y watchOS 10 o más nuevos.`,
    `Agrega una fuente JSON y pega tu dirección. ${copiar('direccion', 'Copiar dirección')}`,
    `Elige qué datos quieres ver. Toca uno para copiar su ruta y pégala en Complica: ${RUTAS}`,
    'En tu reloj deja presionada la carátula, toca Editar y pon Complica en un espacio.'
  ]),
  android: () => pasos('En tu teléfono', [
    `Instala ${enlace('kwgt', 'KWGT')}. Es gratis, con anuncios dentro de su app.`,
    'Deja presionado un espacio vacío de tu pantalla de inicio, toca Widgets, busca KWGT y pon uno. El de 4 × 2 queda bien.',
    'Toca el widget para editarlo, toca + y elige Texto.',
    `En el campo de texto pega uno de estos. Agrega un texto por cada dato que quieras: <div class="rutas">${[['kcalTexto', 'Kcal'], ['pTexto', 'Proteína'], ['aguaTexto', 'Agua'], ['entrenoTexto', 'Entreno de hoy']].map(([k, n]) => `<button type="button" class="chip-boton" data-copiar="formula:${k}"><b>${n}</b><small>Copiar</small></button>`).join('')}</div>`,
    'Toca guardar y vuelve a tu pantalla de inicio.'
  ]) + pasos('En tu Galaxy Watch', [
    `Instala ${enlace('complicaAndroid', 'Complica')} en tu teléfono y en tu reloj, desde Google Play. Gratis te deja poner 2 datos. Funciona en relojes con Wear OS: Galaxy Watch4 o más nuevo.`,
    `Agrega una fuente JSON y pega tu dirección. ${copiar('direccion', 'Copiar dirección')}`,
    `Elige qué datos quieres ver. Toca uno para copiar su ruta y pégala en Complica: ${RUTAS}`,
    'En tu reloj deja presionada la carátula, toca Personalizar, elige un espacio y pon Complica JSON.'
  ])
};

/** Así se verá, con tus números de hoy. */
function muestra(f) {
  const litros = (ml) => (ml / 1000).toFixed(1).replace('.0', ''), num = f.kcalMeta ? f.kcalFaltan : f.kcal, L = 2 * Math.PI * 42;
  const fila = (n, v, pct) => `<div><span>${n}</span><b>${v}</b><i style="--v:${pct}%" ${pct >= 90 ? 'class="lleno"' : ''}></i></div>`;
  return `<div class="muestra-widget" role="img" aria-label="Vista previa: ${esc(f.kcalTexto)}, ${esc(f.pTexto)}, ${esc(f.aguaTexto)}, ${esc(f.entrenoTexto)}">
    <div class="anillo-widget"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="42" ${f.kcalPct >= 90 ? 'class="lleno"' : ''} stroke-dasharray="${(L * f.kcalPct / 100).toFixed(1)} ${L.toFixed(1)}" ${f.kcalPct ? '' : 'hidden'}/></svg><span><b>${num}</b><small>${f.kcalMeta ? 'kcal faltan' : 'kcal'}</small></span></div>
    <div class="datos-widget">${fila('Proteína', f.pMeta ? `${f.p}/${f.pMeta} g` : `${f.p} g`, f.pPct)}${fila('Carbos', f.cMeta ? `${f.c}/${f.cMeta} g` : `${f.c} g`, f.cPct)}${fila('Agua', f.aguaMeta ? `${litros(f.agua)}/${litros(f.aguaMeta)} L` : `${litros(f.agua)} L`, f.aguaPct)}
      <small>${ICONOS.entreno} ${esc(f.entrenoTexto)}</small></div></div>`;
}

export async function pantallaWidgets(main, ctx) {
  const uid = ctx.usuario.uid;
  let so = plataforma(), clave = claveGuardada(uid);
  const detectado = so;
  so ||= 'ios';
  main.innerHTML = htmlCarga('Cargando');
  const [d, creado] = await Promise.all([resumenDeHoy(uid, ctx.perfil), navigator.onLine ? tieneWidget(uid).catch(() => false) : Boolean(clave)]);
  let ya = creado;
  if (!ya) clave = null;   // se quitó desde otro teléfono
  const f = formaWidget(d, fechaLocal());
  const textoDe = async (que) => {
    const [tipo, campo] = que.split(':');
    if (tipo === 'direccion') return direccion(clave);
    if (tipo === 'ruta') return campo;
    if (tipo === 'formula') return formulaKWGT(direccion(clave), campo);
    const r = await fetch('widgets/macros-scriptable.js');
    if (!r.ok) throw new Error('Necesitas conexión para copiar el código.');
    return (await r.text()).replace('__DIRECCION__', direccion(clave));
  };
  const pintar = () => {
    main.innerHTML = `<section class="tarjeta vidrio">${muestra(f)}
        <p>Tus kcal, proteína, agua y el entreno de hoy, sin abrir la app.</p>
        ${clave ? '' : `<p class="suave chico">${ya ? 'Tu widget se creó en otro teléfono. Para ponerlo en este se hace una dirección nueva y la anterior deja de funcionar.'
          : 'Se crea una dirección secreta que solo enseña estos números: ni tu nombre, ni tu peso, ni lo que comiste. La borras cuando quieras.'}</p>
        <button type="button" class="boton primario bloque" id="crear">${ya ? 'Usar en este teléfono' : 'Crear mi widget'}</button>`}</section>
      ${clave ? `<div class="segmentado" role="group" aria-label="Tu teléfono" id="so">${[['ios', 'iPhone y Apple Watch'], ['android', 'Android y Galaxy Watch']].map(([k, n]) => `<button type="button" data-so="${k}" aria-pressed="${k === so}">${n}</button>`).join('')}</div>
        ${detectado ? '' : '<p class="suave chico centro">Abre esta pantalla en tu teléfono para copiar y pegar ahí mismo.</p>'}
        <div id="pasos">${PASOS[so]()}</div>
        <p class="suave chico centro">Se pone al día cada 15 minutos, más o menos: lo decide el teléfono.</p>
        <button type="button" class="enlace error-texto chico centro-bloque" id="quitar">Dejar de usar widgets</button>` : ''}`;
  };
  pintar();
  main.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.id === 'crear') conCarga(b, async () => { clave = await crearWidget(uid, ctx.perfil); ya = true; pintar(); toast('Listo. Sigue los pasos de tu teléfono.'); });
    if (b.dataset.so) { so = b.dataset.so; main.querySelectorAll('[data-so]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); main.querySelector('#pasos').innerHTML = PASOS[so](); }
    if (b.dataset.copiar) {
      const texto = textoDe(b.dataset.copiar);   // Safari solo deja copiar dentro del toque: se le da la promesa
      try { await (window.ClipboardItem && navigator.clipboard.write && b.dataset.copiar === 'codigo' ? navigator.clipboard.write([new ClipboardItem({ 'text/plain': texto.then((t) => new Blob([t], { type: 'text/plain' })) })]) : navigator.clipboard.writeText(await texto)); toast('Copiado'); } catch (e) { toast(mensajeError(e) || 'No se pudo copiar', 'error'); }
    }
    if (b.id === 'quitar' && await confirmar({ titulo: '¿Dejar de usar widgets?', texto: 'La dirección deja de funcionar y los widgets que ya pusiste se quedan sin datos.', si: 'Dejar de usar', peligro: true })) {
      conCarga(b, async () => { await quitarWidget(uid); clave = null; ya = false; so = detectado || 'ios'; pintar(); scrollTo(0, 0); toast('Listo, la dirección ya no funciona'); });
    }
  });
}
