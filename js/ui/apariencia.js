// Apariencia: tema claro u oscuro y tamaño de letra. Cambia al instante y se guarda en este dispositivo.
import { botonEscondido, esconderBoton } from './chat.js';

const TEMAS = { auto: 'Automático', claro: 'Claro', oscuro: 'Oscuro' };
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
        <h2>Tamaño de letra</h2>
        <div class="letras" role="group" aria-label="Tamaño de letra">${api.tamanos.map((t) => `<button data-letra="${t}" aria-pressed="${a.letra === t}" aria-label="${LETRAS[t]}" style="font-size:${t + 2}px">A</button>`).join('')}</div>
        <p class="centro" style="margin:10px 0 0"><b>${LETRAS[a.letra]}</b></p>
        <p class="suave chico" style="margin:10px 0 0">Se aplica a toda la app. El texto dentro de los campos no baja de cierto tamaño porque el iPhone haría zoom al escribir.</p>
      </section>
      <section class="tarjeta">
        <h2>Botón del asistente</h2>
        <div class="segmentado tres" role="group" aria-label="Botón del asistente">${[['0', 'A la vista'], ['1', 'A un lado']].map(([k, n]) => `<button data-lado="${k}" aria-pressed="${botonEscondido() === (k === '1')}">${n}</button>`).join('')}</div>
        <p class="suave chico" style="margin:10px 0 0">También se esconde deslizándolo a la derecha. Para sacarlo, jala hacia la izquierda la pestañita que queda en el borde.</p>
      </section>`;
  };
  main.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const { tema, letra, lado } = b.dataset;
    const clave = tema ? 'data-tema' : lado ? 'data-lado' : 'data-letra';
    if (tema) api.cambiar({ tema });
    else if (lado) esconderBoton(lado === '1');
    else if (letra) api.cambiar({ letra: Number(letra) });
    else return;
    pintar();
    main.querySelector(`[${clave}="${b.getAttribute(clave)}"]`).focus({ preventScroll: true });
  });
  pintar();
}
