// Apariencia: tema claro u oscuro, paleta del modo claro y tamaño de letra. Cambia al instante y se guarda en este dispositivo.
import { esc } from '../util.js';

const TEMAS = { auto: 'Automático', claro: 'Claro', oscuro: 'Oscuro' };
const PALETAS = {
  cielo: { nombre: 'Cielo', nota: 'Azul. La más equilibrada', colores: ['#0f2a52', '#0a5fcb', '#edf2fa'] },
  grafito: { nombre: 'Grafito', nota: 'Negro y gris. El mayor contraste', colores: ['#1c1f26', '#22262f', '#f1f2f4'] },
  uva: { nombre: 'Uva', nota: 'Morado. La más distinta', colores: ['#2e1f57', '#6239c4', '#f3f0fa'] }
};
const LETRAS = { 14: 'Chica', 15: 'Normal', 16: 'Mediana', 18: 'Grande', 20: 'Muy grande' };

export function pantallaApariencia(main) {
  const api = window.macrosApariencia;
  const pintar = () => {
    const a = api.leer();
    main.innerHTML = `
      <section class="tarjeta">
        <h2>Tema</h2>
        <div class="segmentado tres" role="group" aria-label="Tema">${Object.entries(TEMAS).map(([k, n]) => `<button data-tema="${k}" aria-pressed="${a.tema === k}">${n}</button>`).join('')}</div>
        <p class="suave chico" style="margin:10px 0 0">Automático sigue el modo claro u oscuro del teléfono.</p>
      </section>
      <section class="tarjeta">
        <h2>Colores del modo claro</h2>
        <div class="opciones">${Object.entries(PALETAS).map(([k, x]) => `<button class="opcion" data-paleta-elegir="${k}" aria-pressed="${a.paleta === k}">
          <span class="muestra-paleta" aria-hidden="true">${x.colores.map((c) => `<i style="background:${c}"></i>`).join('')}</span>
          <span><b>${esc(x.nombre)}</b><br><span class="suave chico">${esc(x.nota)}</span></span></button>`).join('')}</div>
        ${document.documentElement.dataset.modo === 'oscuro' ? '<p class="suave chico" style="margin:10px 0 0">Ahora ves el modo oscuro. Al elegir una paleta se cambia a claro.</p>' : ''}
      </section>
      <section class="tarjeta">
        <h2>Tamaño de letra</h2>
        <div class="letras" role="group" aria-label="Tamaño de letra">${api.tamanos.map((t) => `<button data-letra="${t}" aria-pressed="${a.letra === t}" aria-label="${LETRAS[t]}" style="font-size:${t + 2}px">A</button>`).join('')}</div>
        <p class="centro" style="margin:10px 0 0"><b>${LETRAS[a.letra]}</b></p>
        <p class="suave chico" style="margin:10px 0 0">Se aplica a toda la app. El texto dentro de los campos no baja de cierto tamaño porque el iPhone haría zoom al escribir.</p>
      </section>`;
  };
  main.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const { tema, paletaElegir, letra } = b.dataset;
    const clave = ['data-tema', 'data-paleta-elegir', 'data-letra'].find((x) => b.hasAttribute(x));
    if (tema) api.cambiar({ tema });
    else if (paletaElegir) api.cambiar(document.documentElement.dataset.modo === 'oscuro' ? { paleta: paletaElegir, tema: 'claro' } : { paleta: paletaElegir });
    else if (letra) api.cambiar({ letra: Number(letra) });
    else return;
    pintar();
    main.querySelector(`[${clave}="${b.getAttribute(clave)}"]`).focus({ preventScroll: true });
  });
  pintar();
}
