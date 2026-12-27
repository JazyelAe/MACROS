// La pesa de Macros: solo el contorno, como un tubo LED. En modo claro, dentro de la app, va la silueta plana en negro.
// tools/iconos.mjs usa este mismo dibujo para los íconos del teléfono.
const TRAZOS = '<rect x="141" y="140" width="54" height="232" rx="27"/><rect x="317" y="140" width="54" height="232" rx="27"/><rect x="77" y="186" width="46" height="140" rx="23"/><rect x="389" y="186" width="46" height="140" rx="23"/><path d="M195 238H317M195 274H317"/>';
let n = 0;

/** `t` = tamaño en píxeles: mientras más chica, más grueso el trazo. `fondo`: cuadro negro completo (íconos). */
export function pesaLed(t, { fondo = false } = {}) {
  const i = `led${++n}`, g = t < 50 ? 15 : t < 100 ? 12 : 8;
  return `<svg class="pesa-led" xmlns="http://www.w3.org/2000/svg" width="${t}" height="${t}" viewBox="${fondo ? '0 0 512 512' : '40 40 432 432'}" aria-hidden="true">
<defs><filter id="${i}a" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="13"/></filter><filter id="${i}b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter></defs>
${fondo ? '<rect width="512" height="512" fill="#000"/>' : ''}<g transform="rotate(-45 256 256)" fill="none" stroke-linecap="round"><g stroke="#1dff9a" stroke-width="${g + 5}" opacity=".5" filter="url(#${i}a)">${TRAZOS}</g><g stroke="#2dffa2" stroke-width="${g + 2}" opacity=".6" filter="url(#${i}b)">${TRAZOS}</g><g stroke="#3dffa6" stroke-width="${g}">${TRAZOS}</g><g stroke="#d9ffee" stroke-width="${(g * 0.32).toFixed(2)}">${TRAZOS}</g></g></svg>`;
}
const pesaPlana = (t) => `<svg class="pesa-plana" width="${t}" height="${t}" viewBox="40 40 432 432" aria-hidden="true"><g transform="rotate(-45 256 256)"><rect x="150" y="238" width="212" height="36" fill="#6b6b6b"/><rect x="141" y="140" width="54" height="232" rx="27"/><rect x="317" y="140" width="54" height="232" rx="27"/><rect x="77" y="186" width="46" height="140" rx="23" fill="#6b6b6b"/><rect x="389" y="186" width="46" height="140" rx="23" fill="#6b6b6b"/></g></svg>`;

/** Las dos versiones; el CSS deja la que toca según el modo. */
export const pesa = (t) => `<span class="pesa">${pesaLed(t)}${pesaPlana(t)}</span>`;
