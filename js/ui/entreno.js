// Pestaña Entreno: rutina de hoy, rutinas, historial y detalle de una sesión.
import { prepararAudio } from '../sonido.js';
import { htmlCarga } from './carga.js';
import { esc, conCarga, toast, plural, ICONOS } from '../util.js';
import { cardioDe, textoCardio } from '../cardio.js';
import { registrarCardio, textoEnCurso } from './cardio.js';
import { confirmar } from './modal.js';
import { rutinas, ordenarRutina, historial, leerEntreno, borrarEntreno, quitarDelDia, biblioteca, catalogo } from '../datos-entreno.js';
import { activa, iniciar } from '../sesion-estado.js';
import { ordenados, NOMBRE_TIPO, marcasDeSeries, reordenar } from '../entreno.js';
import { fechaLocal, diaSemana, fechaCorta } from '../fechas.js';
import { abrirCalculadora } from './calculadora.js';
import { miniatura } from './ilustracion.js';
import { calendarioPropio } from './calendario.js';
import { abrirPublicar } from './publicar.js';
import { leerSocial, estaPublicado, sincronizarSocial } from '../datos-social.js';

const DIAS = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const kg = (v) => `${Math.round(v).toLocaleString('es-MX')} kg`;
/** « · 1,200 kg · 12 series · cardio 30 min»: si fue solo cardio, sin pesas en cero. */
const loHecho = (r, una, varias) => [...(r?.cardio && !r.series ? [] : [r?.volumenKg !== undefined ? kg(r.volumenKg) : '', plural(r?.series ?? 0, una, varias)]), r?.cardio ? `cardio ${r.cardio.min} min` : ''].filter(Boolean).map((x) => ` · ${x}`).join('');

export async function empezar(ctx, rutina) {
  if (activa.sesion) { location.hash = '#/sesion'; return; }
  prepararAudio();   // con este toque: así marcar la primera serie no espera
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
  main.innerHTML = htmlCarga('Cargando');
  const [lista, cat] = await Promise.all([rutinas(ctx.usuario.uid, { rapida: true }), catalogo(ctx.usuario.uid, ctx.perfil, { rapida: true })]);
  const hoy = diaSemana(fechaLocal());
  const tocaHoy = (r) => Boolean(r.dias?.includes(hoy));
  const libre = !activa.sesion;
  const deHoy = libre ? lista.filter(tocaHoy) : [];
  const otras = lista.filter((r) => !deHoy.includes(r));
  const ejsDe = (r) => r.ejercicios.map((it) => cat[it.ejercicioId]).filter(Boolean);
  const dibujos = (ejs) => `<span class="tira-ej">${ejs.slice(0, 5).map((e) => miniatura(e)).join('')}</span>`;
  main.innerHTML = `
    ${tarjetaSesionActiva()}
    ${deHoy.map((r) => `<section class="tarjeta vidrio rutina">
        <a class="rutina-ver" href="#/rutina/${esc(r.id)}" aria-label="Editar ${esc(r.nombre)}">
          <span class="fila entre"><b class="rutina-nombre">${esc(r.nombre)}</b><span class="etiqueta">Hoy</span></span>
          ${dibujos(ejsDe(r))}</a>
        <button class="boton primario bloque" data-empezar="${esc(r.id)}" aria-label="Empezar ${esc(r.nombre)}">Empezar rutina</button>
      </section>`).join('')}
    <div class="fila entre cab-seccion"><h2 class="titulo-seccion">Mis rutinas</h2><span class="fila" style="gap:8px"><button type="button" class="boton chico" id="subir-rutina">${ICONOS.subir} Subir</button><a class="boton chico" href="#/rutina/nueva">+ Nueva</a></span></div>
    <section class="tarjeta vidrio renglones">
      ${otras.map((r) => { const ejs = ejsDe(r); return `<div class="rutina">
        <div class="renglon"><button class="desplegar" aria-expanded="false" aria-controls="rutina-${esc(r.id)}">
            <span class="renglon-texto"><b class="rutina-nombre">${esc(r.nombre)}</b><small>${tocaHoy(r) ? 'Hoy' : r.dias?.length ? r.dias.map((d) => DIAS[d]).join(', ') : 'Sin día'}, ${plural(r.ejercicios.length, 'ejercicio', 'ejercicios')}</small></span>${ICONOS.abrir}</button>
          ${libre ? `<button class="boton redondo" data-empezar="${esc(r.id)}" aria-label="Empezar ${esc(r.nombre)}">${ICONOS.empezar}</button>` : ''}</div>
        <div class="panel" id="rutina-${esc(r.id)}" data-id="${esc(r.id)}" hidden>${dibujos(ejs)}
          <p class="suave chico" style="margin:6px 0 0">${ejs.map((e) => esc(e.nombre)).join(', ')}</p>
          <div class="fila entre"><a class="discreto" href="#/rutina/${esc(r.id)}">Editar rutina</a>
            ${otras.length > 1 ? `<span class="fila mover" role="group" aria-label="Mover ${esc(r.nombre)}"><span class="suave chico" aria-hidden="true">Mover</span><button type="button" class="boton redondo" data-mover="-1" aria-label="Subir">↑</button><button type="button" class="boton redondo" data-mover="1" aria-label="Bajar">↓</button></span>` : ''}</div></div></div>`; }).join('')}
      ${!lista.length ? '<p class="suave" style="margin:14px 0">Aún no tienes rutinas. Crea la primera o sube la que ya tengas en PDF, Word o foto.</p>' : ''}
      ${libre ? `<div class="renglon"><span class="renglon-texto"><b>Entreno libre</b><small>Empieza vacío y agrega ejercicios</small></span>
        <button class="boton redondo" id="libre" aria-label="Entreno libre">${ICONOS.empezar}</button></div>` : ''}
      <div class="renglon" id="fila-cardio"><a class="renglon-texto" href="#/cardio"><b>Cardio <span class="suave" aria-hidden="true">›</span></b><small></small></a>
        <button class="boton redondo" id="cardio-aparte" aria-label="Registrar cardio">${ICONOS.mas}</button></div>
    </section>
    <section class="tarjeta vidrio" id="calendario" aria-label="Calendario de entrenamientos"></section>
    <nav class="tarjeta vidrio menu">
      <a href="#/historial">Historial <span>›</span></a>
      <a href="#/ejercicios">Ejercicios y récords <span>›</span></a>
      <button id="calc">Calculadora de discos <span>›</span></button>
      <a href="#/ajustes">Ajustes de entrenamiento <span>›</span></a>
    </nav>`;
  calendarioPropio(main.querySelector('#calendario'), ctx.usuario.uid, lista);
  main.querySelectorAll('.desplegar').forEach((b) => b.addEventListener('click', () => {
    const abrir = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', String(abrir));
    document.getElementById(b.getAttribute('aria-controls')).hidden = !abrir;
  }));
  moverRutinas(main, ctx.usuario.uid, lista);
  const cardio = main.querySelector('#fila-cardio'), ticCardio = () => { const t = textoEnCurso(ctx.usuario.uid), s = cardio.querySelector('small'), dice = t || 'Aparte del entrenamiento'; if (s.textContent !== dice) s.textContent = dice; };
  ticCardio();
  const relojCardio = setInterval(() => { if (!main.contains(cardio)) clearInterval(relojCardio); else ticCardio(); }, 1000);
  cardio.querySelector('button').addEventListener('click', () => registrarCardio(ctx, ticCardio));
  main.querySelectorAll('[data-empezar]').forEach((b) => b.addEventListener('click', () =>
    conCarga(b, () => empezar(ctx, lista.find((r) => r.id === b.dataset.empezar)))));
  main.querySelector('#libre')?.addEventListener('click', (ev) => conCarga(ev.currentTarget, () => empezar(ctx, null)));
  main.querySelector('#subir-rutina').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
    const { subirRutina } = await import('./subir-rutina.js');   // solo quien sube una rutina carga el lector
    subirRutina(ctx, () => { if (main.isConnected) pantallaEntreno(main, ctx); else location.hash = '#/entreno'; });
  }));
  main.querySelector('#calc').addEventListener('click', () => abrirCalculadora(ctx.perfil));
}

/** Flechas para ordenar «Mis rutinas». Se mueve en su lugar, con el panel abierto, y se guarda solo el número de las que cambiaron. */
function moverRutinas(main, uid, lista) {
  const filas = () => [...main.querySelectorAll('.renglones > .rutina')], id = (f) => f.querySelector('.panel').dataset.id;
  const topes = () => filas().forEach((f, i, l) => { const [sube, baja] = f.querySelectorAll('[data-mover]'); if (sube) { sube.disabled = i === 0; baja.disabled = i === l.length - 1; } });
  topes();
  main.querySelector('.renglones').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-mover]');
    if (!b) return;
    const fila = b.closest('.rutina'), l = filas(), paso = Number(b.dataset.mover), vecina = l[l.indexOf(fila) + paso];
    if (!vecina) return;
    for (const x of reordenar(lista, id(fila), id(vecina), paso)) { lista.find((r) => r.id === x.id).orden = x.orden; ordenarRutina(uid, x.id, x.orden); }
    lista.sort((a, z) => a.orden - z.orden);
    if (paso < 0) vecina.before(fila); else vecina.after(fila);
    topes();
    (b.disabled ? fila.querySelector('[data-mover]:not(:disabled)') : b)?.focus({ preventScroll: true });
  });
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
        <span class="suave chico">${esc(fechaCorta(e.fecha))} · ${e.resumen?.minutos ?? '–'} min${loHecho(e.resumen, 'serie', 'series')}</span></a></li>`).join(''));
    if (!ul.children.length) ul.innerHTML = '<li class="suave">Aún no hay entrenamientos terminados.</li>';
    cursor = ultimo;
    main.querySelector('#mas').hidden = !ultimo;
  };
  main.querySelector('#mas').addEventListener('click', (ev) => conCarga(ev.currentTarget, cargar));
  await cargar();
}

async function detalle(main, ctx, id) {
  main.innerHTML = htmlCarga('Cargando');
  const [e, b] = await Promise.all([leerEntreno(ctx.usuario.uid, id), biblioteca()]);
  if (!e) { main.innerHTML = '<section class="tarjeta vidrio"><p>No se encontró el entrenamiento.</p></section>'; return; }
  const r = e.resumen || {};
  main.innerHTML = `
    <section class="tarjeta vidrio">
      <h2>${esc(e.rutinaNombre)}</h2>
      <p class="suave">${esc(fechaCorta(e.fecha))} · ${r.minutos ?? '–'} min${loHecho(r, 'serie efectiva', 'series efectivas')}</p>
      ${r.porGrupo ? `<p class="chico">${Object.entries(r.porGrupo).map(([g, n]) => `${esc(b.grupos[g] || g)} ${n}`).join(' · ')}</p>` : ''}
      ${e.notas ? `<p class="chico nota">📝 ${esc(e.notas)}</p>` : ''}
    </section>
    ${ordenados(e.ejercicios).map(([, ej]) => { if (ej.cardio) return `
      <section class="tarjeta vidrio"><div class="cab-cardio">${miniatura(ej)}<h2>${esc(ej.nombre)}</h2></div>
        ${ej.notas ? `<p class="chico nota">📝 ${esc(ej.notas)}</p>` : ''}
        <p style="margin:0">${esc(textoCardio(cardioDe(ej))) || '<span class="suave">Sin marcar.</span>'}</p></section>`;
      const marcas = marcasDeSeries(ej); return `
      <section class="tarjeta vidrio"><h2>${esc(ej.nombre)}</h2>
        ${ej.notas ? `<p class="chico nota">📝 ${esc(ej.notas)}</p>` : ''}
        <ul class="lista">${ordenados(ej.series).filter(([, s]) => s.hecha).map(([sid, s]) => `
          <li><span class="fila"><span class="marca-serie tipo-${s.tipo}" aria-hidden="true">${marcas[sid]}</span>${NOMBRE_TIPO[s.tipo]}</span><span>${ej.tiempo && !s.valor ? '' : `<b>${s.valor ?? 0}</b> ${esc(s.unidad)} × `}<b>${s.reps}</b>${ej.tiempo ? ` ${esc(ej.tiempo)}` : ''}${s.rir !== null && s.rir !== undefined ? ` · RIR ${s.rir}` : ''}</span></li>`).join('') || '<li class="suave">Sin series marcadas.</li>'}</ul>
      </section>`; }).join('')}
    <div id="publicar-aqui"></div>
    <button class="boton peligro bloque" id="borrar">Eliminar este entrenamiento</button>
    <p class="suave chico">Eliminarlo no cambia los récords ni la "vez anterior" ya calculados.</p>`;
  zonaPublicar(main.querySelector('#publicar-aqui'), ctx, e).catch((err) => console.warn('Publicar no disponible:', err));
  main.querySelector('#borrar').addEventListener('click', async () => {
    if (!await confirmar({ titulo: '¿Eliminar este entrenamiento?', texto: 'Sale de tu historial. No se puede deshacer.', si: 'Eliminar', peligro: true })) return;
    borrarEntreno(ctx.usuario.uid, id);
    quitarDelDia(ctx.usuario.uid, e.fecha, id, e);
    sincronizarSocial(ctx.usuario.uid, ctx.perfil, { calendario: true }).catch((err) => console.warn(err));
    toast('Eliminado');
    location.hash = '#/historial';
  });
}

/** Botón «Publicar»: al acabar de terminar y en el detalle. */
export async function zonaPublicar(zona, ctx, e, recien = false) {
  const uid = ctx.usuario.uid;
  if (!navigator.onLine || e.estado !== 'terminado') return;
  const s = await leerSocial(uid);
  const pintar = (publicado) => {
    zona.querySelector('.zona-publicar')?.remove();
    zona.insertAdjacentHTML('beforeend', `<div class="zona-publicar">${publicado ? '<a class="boton bloque" href="#/perfil">Publicado: ver en tu perfil</a>'
      : s ? '<button type="button" class="boton primario bloque" id="publicar">Publicar</button>' : '<a class="boton bloque" href="#/perfil">Crea tu perfil para publicarlo</a>'}</div>`);
    zona.querySelector('#publicar')?.addEventListener('click', () => abrirPublicar(uid, e, () => pintar(true)));
  };
  pintar(Boolean(s) && await estaPublicado(uid, e.id));
}
