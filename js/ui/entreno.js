// Pestaña Entreno: rutina de hoy, rutinas, historial y detalle de una sesión.
import { esc, conCarga, toast } from '../util.js';
import { rutinas, historial, leerEntreno, borrarEntreno, quitarDelDia, biblioteca, catalogo } from '../datos-entreno.js';
import { activa, iniciar } from '../sesion-estado.js';
import { ordenados, NOMBRE_TIPO, marcasDeSeries } from '../entreno.js';
import { fechaLocal, diaSemana, fechaCorta } from '../fechas.js';
import { abrirCalculadora } from './calculadora.js';
import { miniatura } from './ilustracion.js';

const DIAS = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const kg = (v) => `${Math.round(v).toLocaleString('es-MX')} kg`;

export async function empezar(ctx, rutina) {
  if (activa.sesion) { location.hash = '#/sesion'; return; }
  await iniciar(ctx.usuario.uid, ctx.perfil, rutina, rutina?.ejercicios || []);
  location.hash = '#/sesion';
}

export function tarjetaSesionActiva() {
  if (!activa.sesion) return '';
  const todas = Object.values(activa.sesion.ejercicios).flatMap((e) => Object.values(e.series));
  return `<section class="tarjeta vidrio destacada">
    <h2>Entrenamiento en curso</h2>
    <p class="suave">${esc(activa.sesion.rutinaNombre)} · ${todas.filter((s) => s.hecha).length}/${todas.length} series</p>
    <a class="boton primario bloque" href="#/sesion">Continuar</a></section>`;
}

export async function pantallaEntreno(main, ctx) {
  main.innerHTML = '<section class="cargando"><div class="spinner"></div></section>';
  const [lista, cat] = await Promise.all([rutinas(ctx.usuario.uid), catalogo(ctx.usuario.uid, ctx.perfil)]);
  const hoy = diaSemana(fechaLocal());
  const tocaHoy = (r) => Boolean(r.dias?.includes(hoy));
  const orden = [...lista.filter(tocaHoy), ...lista.filter((r) => !tocaHoy(r))];
  const libre = !activa.sesion;
  main.innerHTML = `
    ${tarjetaSesionActiva()}
    <div class="fila" style="margin-bottom:14px">
      ${libre ? '<button class="boton" id="libre" style="flex:1">Entreno libre</button>' : ''}
      <a class="boton" href="#/rutina/nueva" style="flex:1">+ Nueva rutina</a>
    </div>
    <h2 class="titulo-seccion">Rutinas</h2>
    ${orden.map((r) => {
      const ejs = r.ejercicios.map((it) => cat[it.ejercicioId]).filter(Boolean);
      return `<section class="tarjeta vidrio rutina ${tocaHoy(r) && libre ? 'destacada' : ''}">
        <a class="rutina-ver" href="#/rutina/${esc(r.id)}" aria-label="Editar ${esc(r.nombre)}">
          <span class="fila entre"><b class="rutina-nombre">${esc(r.nombre)}</b>${tocaHoy(r) ? '<span class="etiqueta">Hoy</span>' : `<span class="suave chico">${r.dias?.length ? r.dias.map((d) => DIAS[d]).join(', ') : 'Sin día'}</span>`}</span>
          <span class="tira-ej">${ejs.slice(0, 5).map((e) => miniatura(e)).join('')}</span>
          <span class="suave chico rutina-lista">${ejs.map((e) => esc(e.nombre)).join(', ')}</span></a>
        ${libre ? `<button class="boton ${tocaHoy(r) ? 'primario' : ''} bloque" data-empezar="${esc(r.id)}" aria-label="Empezar ${esc(r.nombre)}">Empezar rutina</button>` : ''}
      </section>`;
    }).join('') || '<section class="tarjeta vidrio"><p class="suave" style="margin:0">Aún no tienes rutinas. Crea la primera y aquí la empiezas con un toque.</p></section>'}
    <nav class="tarjeta vidrio menu">
      <a href="#/historial">Historial <span>›</span></a>
      <a href="#/ejercicios">Ejercicios y récords <span>›</span></a>
      <a href="#/ajustes">Ajustes de entrenamiento <span>›</span></a>
      <button id="calc">Calculadora de discos <span>›</span></button>
    </nav>`;
  main.querySelectorAll('[data-empezar]').forEach((b) => b.addEventListener('click', () =>
    conCarga(b, () => empezar(ctx, lista.find((r) => r.id === b.dataset.empezar)))));
  main.querySelector('#libre')?.addEventListener('click', (ev) => conCarga(ev.currentTarget, () => empezar(ctx, null)));
  main.querySelector('#calc').addEventListener('click', () => abrirCalculadora(ctx.perfil));
}

export async function pantallaHistorial(main, ctx) {
  if (ctx.params[0]) return detalle(main, ctx, ctx.params[0]);
  main.innerHTML = `<section class="tarjeta vidrio"><ul class="lista" id="lista"><li class="suave">Cargando…</li></ul>
    <button class="boton bloque" id="mas" hidden style="margin-top:10px">Cargar más</button></section>`;
  const ul = main.querySelector('#lista');
  let cursor = null, primero = true;
  const cargar = async () => {
    const { items, ultimo } = await historial(ctx.usuario.uid, cursor);
    if (primero) { ul.innerHTML = ''; primero = false; }
    ul.insertAdjacentHTML('beforeend', items.map((e) => `
      <li><a class="elegir" href="#/historial/${esc(e.id)}"><span>${esc(e.rutinaNombre || 'Entrenamiento')}</span>
        <span class="suave chico">${esc(fechaCorta(e.fecha))} · ${e.resumen?.minutos ?? '–'} min · ${e.resumen ? kg(e.resumen.volumenKg) : ''} · ${e.resumen?.series ?? 0} series</span></a></li>`).join(''));
    if (!ul.children.length) ul.innerHTML = '<li class="suave">Aún no hay entrenamientos terminados.</li>';
    cursor = ultimo;
    main.querySelector('#mas').hidden = !ultimo;
  };
  main.querySelector('#mas').addEventListener('click', (ev) => conCarga(ev.currentTarget, cargar));
  await cargar();
}

async function detalle(main, ctx, id) {
  main.innerHTML = '<section class="cargando"><div class="spinner"></div></section>';
  const [e, b] = await Promise.all([leerEntreno(ctx.usuario.uid, id), biblioteca()]);
  if (!e) { main.innerHTML = '<section class="tarjeta vidrio"><p>No se encontró el entrenamiento.</p></section>'; return; }
  const recien = JSON.parse(sessionStorage.getItem('macros-recien-' + id) || 'null');
  const r = e.resumen || {};
  main.innerHTML = `
    ${recien ? `<section class="tarjeta vidrio destacada"><h2>¡Entrenamiento guardado!</h2>
      ${recien.length ? recien.map((x) => `<p>🏆 ${esc(x.nombre)}: récord de ${x.nuevos.map((n) => ({ peso: 'peso', unoRM: '1RM estimado', volumen: 'volumen' }[n])).join(', ')}</p>`).join('') : '<p class="suave">Sin récords nuevos esta vez.</p>'}
    </section>` : ''}
    <section class="tarjeta vidrio">
      <h2>${esc(e.rutinaNombre)}</h2>
      <p class="suave">${esc(fechaCorta(e.fecha))} · ${r.minutos ?? '–'} min · ${r.volumenKg !== undefined ? kg(r.volumenKg) : ''} · ${r.series ?? 0} series efectivas</p>
      ${r.porGrupo ? `<p class="chico">${Object.entries(r.porGrupo).map(([g, n]) => `${esc(b.grupos[g] || g)} ${n}`).join(' · ')}</p>` : ''}
      ${e.notas ? `<p class="chico nota">📝 ${esc(e.notas)}</p>` : ''}
    </section>
    ${ordenados(e.ejercicios).map(([, ej]) => { const marcas = marcasDeSeries(ej); return `
      <section class="tarjeta vidrio"><h2>${esc(ej.nombre)}</h2>
        ${ej.notas ? `<p class="chico nota">📝 ${esc(ej.notas)}</p>` : ''}
        <ul class="lista">${ordenados(ej.series).filter(([, s]) => s.hecha).map(([sid, s]) => `
          <li><span class="fila"><span class="marca-serie tipo-${s.tipo}" aria-hidden="true">${marcas[sid]}</span>${NOMBRE_TIPO[s.tipo]}</span><span><b>${s.valor ?? 0}</b> ${esc(s.unidad)} × <b>${s.reps}</b>${s.rir !== null && s.rir !== undefined ? ` · RIR ${s.rir}` : ''}</span></li>`).join('') || '<li class="suave">Sin series marcadas.</li>'}</ul>
      </section>`; }).join('')}
    <button class="boton peligro bloque" id="borrar">Eliminar este entrenamiento</button>
    <p class="suave chico">Eliminarlo no cambia los récords ni la "vez anterior" ya calculados.</p>`;
  main.querySelector('#borrar').addEventListener('click', () => {
    if (!confirm('¿Eliminar este entrenamiento?')) return;
    borrarEntreno(ctx.usuario.uid, id);
    quitarDelDia(ctx.usuario.uid, e.fecha, id);
    toast('Eliminado');
    location.hash = '#/historial';
  });
}
