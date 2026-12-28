// Cuando aún no hay nada que mostrar: la figura de la app en reposo y un solo botón que dice qué hacer.
import { esc } from '../util.js';

export const htmlVacio = (texto, accion) => `<section class="vacio"><img src="img/reposo.webp" width="440" height="440" alt=""><p>${esc(texto)}</p>${accion}</section>`;
