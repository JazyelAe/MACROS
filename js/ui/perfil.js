// Configuración: tu cuerpo (con "Subir estudio"), ajustes por grupos, unidades, datos, sesión y eliminación de cuenta.
import { esc, conCarga, toast, ICONOS } from '../util.js';
import { confirmar } from './modal.js';
import { actualizarPerfil, todoSubido } from '../datos.js';
import { quitarCampo } from '../datos-entreno.js';
import { registrarComposicion } from '../datos-progreso.js';
import { fechaLocal, fechaCorta } from '../fechas.js';
import { salir, eliminarCuenta } from '../auth.js';
import { VERSION_APP } from '../config.js';
import { buscarActualizacion, activarNueva, bajarDeNuevo, hayActividad } from '../pwa.js';
import { htmlDatos, htmlUnidades, activarPerfil, leerDatos, leerUnidades } from './perfil-form.js';
import { leerMedidas } from './progreso.js';
import { elegirEstudio } from './estudio.js';
import { abrirAsistente } from './chat.js';
import { resumenAvisos } from './novedades.js';
import { repetirGuias } from '../guias.js';
import { puedeFoto } from '../datos-asistente.js';

const TEMAS = { auto: 'Automático', claro: 'Claro', oscuro: 'Oscuro' };

function resumenUnidades(p) {
  const u = Object.values(p.unidades || {});
  return u.includes('lb') ? (u.includes('kg') ? 'kg y lb' : 'lb') : 'kg';
}
function resumenRespaldo(p) {
  if (!p.ultimoRespaldo) return 'ninguno';
  const d = Math.floor((Date.now() - p.ultimoRespaldo) / 86400000);
  return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`;
}

/** El aviso sale solo; esto es para no esperarlo, y para cuando algo no dejó que saliera. */
async function buscarVersion(b) {
  const dice = b.querySelector('span'), decir = (t) => { dice.textContent = t; };
  if (b.disabled) return;
  b.disabled = true; decir('buscando…');
  const { estado, version } = await buscarActualizacion((v) => decir(`bajando la ${v}…`)).catch((e) => { console.warn('Actualizar:', e); return { estado: 'sin-red' }; });
  b.disabled = false;
  if (estado === 'al-dia') { decir(`versión ${VERSION_APP}`); toast(`Ya tienes la más reciente, la ${VERSION_APP}.`); return; }
  if (estado === 'sin-red') { decir(`versión ${VERSION_APP}`); toast('No se pudo buscar. Revisa tu internet.', 'error', 4000); return; }
  if (estado === 'lista') {
    decir(version > Number(VERSION_APP) ? `la ${version} está lista` : 'lista');
    if (hayActividad()) { toast('Hay una versión nueva. Termina tu entrenamiento y vuelve a tocar aquí.', 'info', 5000); return; }
    if (await confirmar({ titulo: version > Number(VERSION_APP) ? `La versión ${version} está lista` : 'Hay una versión nueva', texto: 'La app se vuelve a abrir sola. No se pierde nada.', si: 'Actualizar', no: 'Después' })) activarNueva();
    return;
  }
  decir(`falta la ${version}`);
  if (await confirmar({ titulo: `No se pudo bajar la versión ${version}`, texto: 'Puede ser la señal. Si ya lo intentaste, bájala de nuevo completa: tus datos no se tocan.', si: 'Bajarla de nuevo', no: 'Después' })) {
    if (hayActividad()) toast('Primero termina tu entrenamiento.', 'info', 4000); else await bajarDeNuevo().catch(() => toast('No hay internet. Inténtalo con mejor señal.', 'error', 4000));
  }
}

export function pantallaConfiguracion(main, ctx) {
  const p = ctx.perfil, u = p.ultimoPeso || {};
  const fechas = [u.fecha, u.fechaGrasa, u.fechaMusculo].filter(Boolean).sort();
  const campo = (k, nombre) => `<div class="campo"><label for="c-${k}">${nombre}</label>
    <input id="c-${k}" data-medida="${k}" type="number" inputmode="decimal" step="0.1" placeholder="–" value="${u[k] ?? ''}"></div>`;
  main.innerHTML = `
    <form class="tarjeta vidrio" id="cuerpo" novalidate>
      <div class="fila entre"><h2 style="margin:0">Tu cuerpo</h2>${fechas.length ? `<span class="suave chico">${esc(fechaCorta(fechas[fechas.length - 1]))}</span>` : ''}</div>
      <div class="medidas">${campo('kg', 'Peso (kg)')}${campo('grasaPct', 'Grasa (%)')}${campo('musculoKg', 'Músculo (kg)')}</div>
      <button class="boton primario bloque" id="guardar-cuerpo" type="submit" hidden>Guardar con fecha de hoy</button>
      <button class="boton bloque" id="subir-estudio" type="button">${ICONOS.subir} Subir estudio</button>
      <p class="suave chico" style="margin:10px 0 0">PDF, Word o foto. Se lee en tu teléfono: el archivo no se envía ni se guarda.</p>
    </form>
    <p class="grupo">Entreno y comida</p>
    <nav class="tarjeta vidrio menu">
      <a href="#/metas/diarias">Metas <span>macros, agua, sueño ›</span></a>
      <a href="#/ajustes">Entrenamiento <span>descansos, progresión ›</span></a>
      ${puedeFoto() ? '<a href="#/tarjeta">Foto de comida <span>tarjeta y trastes ›</span></a>' : ''}
      <a href="#/unidades">Unidades <span>${resumenUnidades(p)} ›</span></a>
    </nav>
    <p class="grupo">App</p>
    <nav class="tarjeta vidrio menu">
      <button type="button" id="ir-semana">Mi semana <span>›</span></button>
      <a href="#/avisos">Avisos <span>${resumenAvisos(ctx.usuario.uid)} ›</span></a>
      <a href="#/widgets">Widgets <span>teléfono y reloj ›</span></a>
      <a href="#/apariencia">Apariencia y letra <span>${TEMAS[window.macrosApariencia?.leer().tema] || ''} ›</span></a>
      <a href="#/respaldo">Respaldo <span>${resumenRespaldo(p)} ›</span></a>
      <button type="button" id="ver-guias">Ver las guías otra vez <span>qué hacer en cada pantalla</span></button>
      <button type="button" id="buscar-version">Buscar actualizaciones <span role="status">versión ${esc(VERSION_APP)}</span></button>
    </nav>
    <p class="grupo">Cuenta</p>
    <nav class="tarjeta vidrio menu">
      <a href="#/datos">Nombre y estatura <span>${esc(p.nombre)} ›</span></a>
      ${ctx.claims.admin ? '<a href="#/admin">Invitaciones y acceso (admin) <span>›</span></a>' : ''}
      <a href="#/bloqueados">Personas bloqueadas <span>›</span></a>
      <a href="#/privacidad">Aviso de privacidad <span>›</span></a>
      <a href="#/cuenta">Sesión y cuenta <span>cerrar, eliminar ›</span></a>
    </nav>
    <p class="suave chico centro">Macros, versión ${esc(VERSION_APP)}</p>`;

  main.querySelector('#ir-semana').addEventListener('click', () => abrirAsistente('semana'));
  main.querySelector('#ver-guias').addEventListener('click', () => { repetirGuias(ctx.usuario.uid); toast('Listo. Salen otra vez al entrar a cada pantalla.', 'info', 4000); location.hash = '#/hoy'; });
  main.querySelector('#buscar-version').addEventListener('click', (ev) => buscarVersion(ev.currentTarget));
  const cuerpo = main.querySelector('#cuerpo');
  const campos = [...cuerpo.querySelectorAll('[data-medida]')];
  const cambiados = () => campos.filter((i) => i.value !== '' && i.value !== i.defaultValue);
  cuerpo.addEventListener('input', () => { cuerpo.querySelector('#guardar-cuerpo').hidden = !cambiados().length; });
  cuerpo.addEventListener('submit', (ev) => {
    ev.preventDefault();
    let v;
    try { v = leerMedidas(cuerpo); } catch (e) { toast(e.message, 'error'); return; }
    const nuevos = Object.fromEntries(cambiados().map((i) => [i.dataset.medida, v[i.dataset.medida]]));
    if (!Object.keys(nuevos).length) return;
    registrarComposicion(ctx.usuario.uid, ctx.perfil, fechaLocal(), nuevos);
    toast('Guardado en tu progreso');
    pantallaConfiguracion(main, ctx);
  });
  main.querySelector('#subir-estudio').addEventListener('click', () => elegirEstudio(ctx, () => { if (main.isConnected) pantallaConfiguracion(main, ctx); }));
}

export function pantallaUnidades(main, ctx) {
  main.innerHTML = `<section class="tarjeta vidrio" id="form"><div class="fila entre"><h2 style="margin:0">Unidad por tipo de equipo</h2><span class="guardado" id="guardado" role="status"></span></div>${htmlUnidades(ctx.perfil)}</section>`;
  const form = main.querySelector('#form'), dicho = main.querySelector('#guardado');
  let reloj = 0;
  activarPerfil(form);
  form.addEventListener('click', () => {
    const unidades = leerUnidades(form);
    if (JSON.stringify(unidades) === JSON.stringify(ctx.perfil.unidades)) return;
    ctx.perfil.unidades = unidades;
    actualizarPerfil(ctx.usuario.uid, { unidades });
    dicho.textContent = 'Guardado ✓';
    clearTimeout(reloj); reloj = setTimeout(() => { dicho.textContent = ''; }, 1800);
  });
}

export function pantallaDatos(main, ctx) {
  main.innerHTML = `<form class="tarjeta vidrio" id="form" novalidate>${htmlDatos(ctx.perfil)}
    <button class="boton primario bloque" type="submit">Guardar cambios</button></form>`;
  const form = main.querySelector('#form');
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    conCarga(form.querySelector('button[type=submit]'), async () => {
      const datos = leerDatos(form);
      actualizarPerfil(ctx.usuario.uid, { nombre: datos.nombre, estaturaCm: datos.estaturaCm ?? quitarCampo() });   // vacía = se borra
      Object.assign(ctx.perfil, datos);
      if (datos.estaturaCm == null) delete ctx.perfil.estaturaCm;
      toast('Guardado');
    });
  });
}

export function pantallaCuenta(main, ctx) {
  main.innerHTML = `
    <section class="tarjeta vidrio pila">
      <h2>Sesión</h2>
      <p class="suave chico">${esc(ctx.usuario.email)}</p>
      <button class="boton bloque" id="salir" type="button">Cerrar sesión</button>
    </section>
    <section class="tarjeta vidrio pila">
      <h2>Eliminar cuenta</h2>
      <p class="suave chico">Borra tu cuenta y <b>todos</b> tus datos. No se puede deshacer. Descarga antes un <a href="#/respaldo" style="color:var(--texto)">respaldo</a> si lo quieres conservar.</p>
      <div class="campo"><label for="clave-borrar">Escribe tu contraseña para confirmar</label>
        <input id="clave-borrar" type="password" autocomplete="current-password"></div>
      <button class="boton peligro bloque" id="borrar" type="button">Eliminar mi cuenta y mis datos</button>
    </section>`;
  main.querySelector('#salir').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
    if (!await todoSubido() && !await confirmar({ titulo: 'Hay cambios sin subir', texto: 'Este teléfono tiene cambios que todavía no llegan a tu cuenta. Si cierras sesión ahora, se pierden.', si: 'Cerrar de todos modos', peligro: true })) return;
    await salir();
  }));
  main.querySelector('#borrar').addEventListener('click', async (ev) => {
    const boton = ev.currentTarget;   // después de esperar la respuesta ya no está en el evento
    const clave = main.querySelector('#clave-borrar').value;
    if (!clave) { toast('Escribe tu contraseña.', 'error'); return; }
    if (!navigator.onLine) { toast('Necesitas conexión para eliminar la cuenta.', 'error'); return; }
    if (!await confirmar({ titulo: '¿Eliminar tu cuenta?', texto: 'Se borran todos tus datos. No se puede deshacer.', si: 'Eliminar', peligro: true })) return;
    conCarga(boton, () => eliminarCuenta(clave));
  });
}
