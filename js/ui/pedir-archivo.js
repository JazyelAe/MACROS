// Pedir una foto o un archivo. En el iPhone el propio campo ofrece «Tomar foto», la fototeca y los archivos. En Android, desde la versión 14, Chrome abre
// solo la galería y no hay cómo usar la cámara: ahí se pregunta antes, y `capture` la abre directo.
import { ICONOS } from '../util.js';
import { esAndroid } from '../instalar.js';
import { abrirModal } from './modal.js';

const DE_FABRICA = new WeakMap();   // lo que aceptaba cada campo antes de tomarlo para la cámara
/** `campo`: el <input type="file">, que recibe su `change` de siempre. `lado`: 'user' para la cámara de enfrente. */
export function pedirArchivo(campo, { titulo = 'Agregar foto', otro = 'Elegir de la galería', lado = 'environment' } = {}) {
  if (!esAndroid()) { campo.click(); return; }
  if (!DE_FABRICA.has(campo)) DE_FABRICA.set(campo, { accept: campo.accept, multiple: campo.multiple });
  const suyo = DE_FABRICA.get(campo);
  abrirModal(`<h2>${titulo}</h2><div class="opciones pedir-archivo"><button type="button" class="opcion" data-de="camara">${ICONOS.camara}<b>Tomar foto</b></button><button type="button" class="opcion" data-de="otro">${ICONOS.documento}<b>${otro}</b></button></div>
    <button type="button" class="boton bloque" data-cerrar style="margin-top:12px">Cancelar</button>`, (d, cerrar) => d.querySelector('.opciones').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-de]');
    if (!b) return;
    const camara = b.dataset.de === 'camara';
    campo.accept = camara ? 'image/*' : suyo.accept;   // Chrome abre la cámara solo si no se acepta nada más
    campo.multiple = camara ? false : suyo.multiple;
    if (camara) campo.setAttribute('capture', lado); else campo.removeAttribute('capture');
    cerrar();
    campo.click();   // en el mismo toque: después el teléfono ya no lo permite
  }), 'hoja');
}
