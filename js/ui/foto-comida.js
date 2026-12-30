// Tomarle foto a la comida: una desde arriba y, si se quiere, otra de lado. Aquí se busca la tarjeta y se trazan las medidas sobre la foto (en el teléfono);
// leerla y confirmar pasa en el chat (js/ui/chat.js).
import { esc, toast, mensajeError, ICONOS } from '../util.js';
import { abrirModal } from './modal.js';
import { lienzoDe } from '../foto.js';
import { aGris, buscarTarjeta, cuadricula, proyectar } from '../tarjeta.js';
import { aJPEG } from '../leer-archivo.js';
import { trasPintar } from '../transicion.js';

const PARA_IA = 1200000, MINI = 90000;   // pixeles

/** Busca la tarjeta y traza sobre la foto la cuadrícula de 5 cm; si se tomó de lado, también una regla parada. → { lienzo, limpia, tarjeta } */
export async function medirFoto(archivo, real) {
  const limpia = await lienzoDe(archivo), { width: w, height: h } = limpia;
  const tarjeta = buscarTarjeta(aGris(limpia.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h)), { real });
  if (!tarjeta) return { lienzo: limpia, limpia, tarjeta: null };
  const lienzo = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = lienzo.getContext('2d'), fino = Math.max(1.5, Math.max(w, h) / 800);
  g.drawImage(limpia, 0, 0);
  const rayas = (l, ancho) => { for (const [color, grueso] of [['rgba(0,0,0,0.45)', ancho * 2], ['rgba(0,229,255,0.75)', ancho]]) { g.strokeStyle = color; g.lineWidth = grueso; g.beginPath(); for (const [a, b] of l) { g.moveTo(...a); g.lineTo(...b); } g.stroke(); } };
  rayas(cuadricula(tarjeta, w, h), fino);
  if (tarjeta.camara.inclinacion > 20) {   // desde arriba, una regla parada se vería como un punto
    const alto = (z, x = 0) => proyectar(tarjeta.camara, x, -8, z), marcas = [0, 20, 40, 60, 80, 100].map((z) => [alto(z), alto(z, z % 40 ? 7 : 12)]).filter(([a, b]) => a && b);
    if (marcas.length === 6) rayas([[alto(0), alto(100)], ...marcas], fino * 1.6);
  }
  return { lienzo, limpia, tarjeta };
}
const cm = (mm) => Math.round(mm / 10);
/** Lo que se le manda a la IA de esas tomas. */
export function paraIA(tomas) {
  const t = tomas[0].tarjeta;
  return { imagenes: tomas.map((x) => aJPEG(x.lienzo, PARA_IA)), mini: aJPEG(tomas[0].limpia, MINI), tarjeta: Boolean(t), alto: t ? Math.round(t.camara.alto) : 0,
    camara: t ? `a ${cm(t.camara.alto)} cm de la mesa, inclinada ${Math.round(t.camara.inclinacion)} grados` : '' };
}

const TOMAS = [['Desde arriba', 'Con la tarjeta junto al plato'], ['De lado', 'Opcional, para las alturas']];
/** Abre la ventana para tomarla. `alListo({ imagenes, mini, tarjeta, alto, camara, nota })` recibe todo preparado. */
export function abrirFoto(ctx, alListo) {
  const tomas = [null, null];
  abrirModal(`<h2>Foto de tu comida</h2>
    <div class="tomas">${TOMAS.map(([t, d], i) => `<button type="button" class="toma" data-toma="${i}"><span class="toma-vista">${ICONOS.camara}</span><b>${t}</b><small role="status">${d}</small></button>`).join('')}</div>
    <input type="file" accept="image/*" id="toma-archivo" hidden>
    <div class="campo"><label for="toma-nota">¿Algo que no se vea? (opcional)</label><input id="toma-nota" maxlength="180" autocomplete="off" enterkeyhint="done" placeholder="Ej. frito, leche light, sin azúcar"></div>
    <button type="button" class="boton primario bloque" id="toma-leer" disabled>Leer mi comida</button>
    <div class="fila entre toma-extras"><button type="button" class="discreto" id="toma-galeria">Usar una que ya tengo</button><a class="discreto" href="#/tarjeta" data-cerrar>No tengo la tarjeta</a></div>
    <p class="suave chico" style="margin:6px 0 0">La foto se manda a una IA (Groq) solo para leerla; Macros no la guarda. Que no salgan caras ni papeles.</p>`, (d, cerrar) => {
    const archivo = d.querySelector('#toma-archivo'), leer = d.querySelector('#toma-leer');
    dispatchEvent(new CustomEvent('macros-guia', { detail: 'foto' }));
    let cual = 0, ocupada = 0;
    const pedir = (i, camara) => { cual = i; if (camara) archivo.setAttribute('capture', 'environment'); else archivo.removeAttribute('capture'); archivo.click(); };
    d.querySelectorAll('[data-toma]').forEach((b) => b.addEventListener('click', () => pedir(Number(b.dataset.toma), true)));
    d.querySelector('#toma-galeria').addEventListener('click', () => pedir(tomas[0] ? 1 : 0, false));
    archivo.addEventListener('change', async () => {
      const f = archivo.files[0], i = cual, b = d.querySelector(`[data-toma="${i}"]`), dice = b.querySelector('small');
      archivo.value = '';
      if (!f) return;
      ocupada++; leer.disabled = true;
      dice.className = ''; dice.textContent = 'Buscando la tarjeta…';
      await trasPintar();
      try {
        tomas[i] = await medirFoto(f, ctx.perfil.tarjetaMm || undefined);
        b.querySelector('.toma-vista').replaceChildren(tomas[i].lienzo);
        b.classList.add('puesta');
        const si = Boolean(tomas[i].tarjeta);
        dice.className = si ? 'ok-texto' : i ? '' : 'aviso-texto';
        dice.textContent = si ? 'Tarjeta encontrada' : i ? 'Lista' : 'No vi la tarjeta: será a ojo. Toca para repetir';
      } catch (e) { dice.textContent = TOMAS[i][1]; toast(mensajeError(e), 'error', 5000); }
      ocupada--; leer.disabled = Boolean(ocupada) || !tomas[0];
    });
    leer.addEventListener('click', () => {
      const nota = d.querySelector('#toma-nota').value.trim(), listas = tomas.filter(Boolean);
      cerrar();
      alListo({ ...paraIA(listas), nota });
    });
  }, 'toma-foto');
}

/** Una comida leída que falta confirmar, para Hoy y Comida. l: lo que da porAclarar(). */
export const htmlPorAclarar = (l) => (l.length ? `<button type="button" class="tarjeta vidrio renglon enlace-renglon" data-aclarar>${ICONOS.camara}
  <span class="renglon-texto"><b>${l.length === 1 ? '1 comida por aclarar' : `${l.length} comidas por aclarar`}</b><small>${l.map((p) => `${esc(p.nombre || 'Comida')} de las ${esc(String(p.hora || '').replace(/^0/, ''))}`).join(', ')}. Todavía no ${l.length === 1 ? 'cuenta' : 'cuentan'} en tus macros.</small></span><span class="suave" aria-hidden="true">›</span></button>` : '');
/** Conecta los botones «Foto» y «por aclarar» de una pantalla. El chat se pide hasta el toque: él también usa este archivo. */
export function activarFoto(main) {
  main.querySelector('[data-foto-comida]')?.addEventListener('click', async () => (await import('./chat.js')).fotoDeComida());
  main.querySelector('[data-aclarar]')?.addEventListener('click', async () => (await import('./chat.js')).abrirAsistente('chat'));
}
