// Subir una rutina en PDF, Word o foto: elegir → leer → revisar y corregir → guardar en Mis rutinas.
// Se lee en el teléfono. Si la persona lo permite, la IA ayuda con las fotos y con lo que no quedó claro.
import { esc, conCarga, toast, plural, ICONOS } from '../util.js';
import { abrirModal, confirmar } from './modal.js';
import { elegirEjercicio, DIAS, NOMBRE_DIA } from './rutinas.js';
import { miniatura, EQUIPOS } from './ilustracion.js';
import { editarDetalle, aplicarDetalle } from './detalle-rutina.js';
import { abrirConColumnas, leerFotos, aJPEG } from '../leer-archivo.js';
import { leerRutina, desdeIA, compararLecturas, textoParaIA, distinguir, itemDe } from '../rutina.js';
import { textoPlan } from '../plan.js';
import { biblioteca, catalogo, rutinas as misRutinas, guardarRutina, guardarEjercicio, valoresPorEquipo } from '../datos-entreno.js';
import { estadoGuardado, leerEstado, leerRutinaConIA } from '../datos-asistente.js';
import { nuevoId } from '../ids.js';

const SIN_IA = 'macros-rutina-sin-ia';   // la persona prefirió leer solo en su teléfono

/** Ventana para elegir el archivo. Dice qué se hace con él antes de pedirlo. */
export function subirRutina(ctx, alGuardar) {
  const ia = () => estadoGuardado()?.ia === true;
  abrirModal(`<h2>Subir rutina</h2>
    <p>Elige un PDF, un Word o fotos. Se arma con todo lo que traiga: días, ejercicios, series, repeticiones, peso, descanso y notas.</p>
    <label class="interruptor" id="con-ia" hidden><span><b>Leer con IA</b><small></small></span><input type="checkbox" role="switch"></label>
    <p class="suave chico" id="sin-ia">Se lee en tu teléfono: el archivo no se envía ni se guarda.</p>
    <input type="file" id="archivo-rutina" accept=".pdf,.docx,.txt,.csv,image/*,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/csv" multiple hidden>
    <button type="button" class="boton primario bloque" id="elegir-rutina">${ICONOS.subir} Elegir archivo</button>
    <button type="button" class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
    const caja = d.querySelector('#con-ia'), casilla = caja.querySelector('input'), archivo = d.querySelector('#archivo-rutina');
    const pintar = () => {
      caja.hidden = !ia(); d.querySelector('#sin-ia').hidden = ia();
      casilla.checked = localStorage.getItem(SIN_IA) !== '1';
      caja.querySelector('small').textContent = casilla.checked ? 'Entiende mejor las fotos y los formatos poco comunes. Lo que haga falta se manda a Groq solo para leerlo, sin tu nombre.' : 'Se lee en tu teléfono y no se envía a ningún lado.';
    };
    casilla.addEventListener('change', () => { if (casilla.checked) localStorage.removeItem(SIN_IA); else localStorage.setItem(SIN_IA, '1'); pintar(); });
    pintar();
    if (navigator.onLine && !estadoGuardado()) leerEstado().then(() => { if (d.isConnected) pintar(); }).catch(() => {});
    d.querySelector('#elegir-rutina').addEventListener('click', () => archivo.click());
    archivo.addEventListener('change', () => { const a = [...archivo.files]; if (!a.length) return; cerrar(); leer(ctx, a, ia() && casilla.checked, alGuardar); });
  }, 'hoja');
}

async function leer(ctx, archivos, conIA, alGuardar) {
  const corte = new AbortController(), otra = () => subirRutina(ctx, alGuardar);
  const { d, cerrar } = abrirModal(`<h2>Leyendo tu rutina</h2>
    <div class="leyendo" role="status"><press-carga avance="0.08"></press-carga><b id="que">Buscando ejercicios, series y descansos</b><span class="suave chico" id="paso">${esc(archivos.length > 1 ? `${archivos.length} archivos` : archivos[0].name || 'Foto')}</span></div>
    <button class="boton bloque" data-cerrar>Cancelar</button>`, (x) => x.addEventListener('close', () => corte.abort()), 'hoja');
  const avance = (desde, hasta) => (a, paso) => {
    d.querySelector('press-carga')?.setAttribute('avance', String(desde + (hasta - desde) * a));
    const p = d.querySelector('#paso');
    if (p && paso && paso !== p.textContent) p.textContent = paso;
  };
  const vivo = () => { if (corte.signal.aborted) throw Object.assign(new Error(), { cancelado: true }); };
  let r = null, aviso = '', extra;
  try {
    const [cat, { grupos }, previas] = await Promise.all([catalogo(ctx.usuario.uid, ctx.perfil), biblioteca(), misRutinas(ctx.usuario.uid, { rapida: true })]);
    const { lineas, imagenes } = await abrirConColumnas(archivos, avance(0.08, imagenesDe(archivos) ? 0.2 : 0.9), corte.signal);
    vivo();
    if (!imagenes.length) r = leerRutina(lineas, cat);
    if (conIA && navigator.onLine && (imagenes.length || !r.claro)) {   // un archivo que ya se entendió no sale del teléfono
      d.querySelector('press-carga')?.removeAttribute('avance');
      d.querySelector('#paso').textContent = 'La IA está ordenando la rutina. Tarda unos segundos.';
      try {
        const x = desdeIA(await leerRutinaConIA({ texto: textoParaIA(lineas), imagenes: imagenes.map((i) => aJPEG(i, 1.8e6 / imagenes.length)) }, corte.signal), cat, imagenes.length ? null : lineas);
        if (x.rutinas.length) r = { ...x, foto: imagenes.length > 0 };
      } catch (e) { vivo(); console.warn('Lectura con IA:', e.message); aviso = `${e.message} Se leyó en tu teléfono.`; }
      vivo();
    }
    if (!r) {   // fotos sin IA
      const [a, b] = await leerFotos(imagenes, avance(0.2, 0.95), corte.signal);
      r = { ...compararLecturas(leerRutina([...lineas, ...a], cat), leerRutina([...lineas, ...b], cat)), foto: true };
    }
    vivo();
    await d.querySelector('press-carga')?.terminar?.();
    vivo();
    distinguir(r.rutinas, previas.map((x) => x.nombre));
    extra = { cat, grupos, orden: previas.length };
  } catch (e) {
    if (e.cancelado || corte.signal.aborted) return;
    console.warn(e);
    cerrar();
    abrirModal(`<h2>No se pudo leer</h2><p>${esc(e.message)}</p><button class="boton primario bloque" id="otro">Elegir otro archivo</button>
      <button class="boton bloque" data-cerrar style="margin-top:10px">Cerrar</button>`, (m, c) => m.querySelector('#otro').addEventListener('click', () => { c(); otra(); }), 'hoja');
    return;
  }
  cerrar();
  if (!r.rutinas.length) { nada(otra); return; }
  if (aviso) toast(aviso, 'info', 5000);
  revisar(ctx, r, extra, alGuardar);
}
const imagenesDe = (archivos) => archivos.some((a) => a.type.startsWith('image/'));

function nada(otra) {
  abrirModal(`<h2>No encontré ejercicios</h2><p>El archivo se abrió, pero no reconocí una rutina. En una foto ayuda que esté derecha, con buena luz y que la hoja llene la pantalla.</p>
    <button class="boton primario bloque" id="otro">Elegir otro archivo</button><a class="boton bloque" href="#/rutina/nueva" id="a-mano" style="margin-top:10px">Crearla a mano</a>
    <button class="boton bloque" data-cerrar style="margin-top:10px">Cerrar</button>`, (m, c) => { m.querySelector('#otro').addEventListener('click', () => { c(); otra(); }); m.querySelector('#a-mano').addEventListener('click', c); }, 'hoja');
}

const DUDA = {
  ejercicio: 'Confirma que es este ejercicio', series: 'No decía cuántas series: puse 3', reps: 'No decía las repeticiones', orden: 'Confirma series y repeticiones', peso: 'Confirma el peso',
  foto: 'Compáralo con tu foto', dato: 'Compara los números con tu archivo', inventado: 'No encontré esto en tu archivo'
};

function revisar(ctx, leido, { cat, grupos, orden }, alGuardar) {
  const uid = ctx.usuario.uid, { rutinas } = leido;
  const nombreDe = (e) => (e.ejercicioId ? cat[e.ejercicioId]?.nombre : e.nombre) || e.nombre, unidadDe = (e) => e.plan?.find((p) => p.unidad)?.unidad || cat[e.ejercicioId]?.unidad || 'kg';
  let guardado = false;
  const { d, cerrar } = abrirModal(`
    <div class="picker-cab"><div class="fila entre"><button type="button" class="enlace" id="cancelar-leidas" data-salir>Cancelar</button><h2 style="margin:0">Revisa tu rutina</h2><span style="width:64px"></span></div>
      <p class="suave chico" id="leido-resumen"></p></div>
    <div class="picker-lista" id="leidas"></div>
    <div class="picker-pie"><button type="button" class="boton primario bloque" id="guardar-leidas"></button></div>`, null, 'completa leidas fija', () => { if (!guardado) toast('No se guardó la rutina.'); });
  const lista = d.querySelector('#leidas');

  const filaDe = (e, k) => {
    const dudas = e.dudas.map((q) => DUDA[q]).filter(Boolean), plan = textoPlan(e, unidadDe(e));
    return `<button type="button" class="renglon leido${dudas.length ? ' con-duda' : ''}" data-e="${k}">${miniatura(cat[e.ejercicioId])}<span class="renglon-texto"><b>${esc(nombreDe(e))}</b>
      ${plan ? `<small>${esc(plan)}</small>` : ''}${e.nota ? `<small class="leido-nota">${esc(e.nota)}</small>` : ''}
      ${e.superserie ? `<small>Superserie ${esc(e.superserie)}</small>` : ''}${e.ejercicioId ? '' : `<small>No está en la biblioteca: se creará como tuyo (${esc((grupos[e.nuevo.grupo] || 'Otro').toLowerCase())})</small>`}
      ${dudas.map((x) => `<small class="duda">${esc(x)}</small>`).join('')}</span><span class="suave" aria-hidden="true">›</span></button>`;
  };
  const pintar = () => {
    const y = lista.scrollTop, ejs = rutinas.flatMap((r) => r.ejercicios), dudosos = ejs.filter((e) => e.dudas.length).length;
    d.querySelector('#leido-resumen').innerHTML = `${plural(rutinas.length, 'rutina', 'rutinas')} con ${plural(ejs.length, 'ejercicio', 'ejercicios')}. ${dudosos ? `<b class="duda">${plural(dudosos, 'necesita', 'necesitan')} que lo revises.</b> ` : ''}${leido.foto ? 'Viene de una foto: compárala con el original. ' : ''}Toca un ejercicio para corregirlo.`;
    lista.innerHTML = `${leido.semanas > 1 ? `<p class="aviso-caja chico">El archivo trae ${leido.semanas} semanas. Usé la primera; al avanzar puedes subir el peso o editar la rutina.</p>` : ''}
      ${rutinas.map((r, i) => `<section class="rutina-leida" data-r="${i}"><div class="fila"><input class="leida-nombre" maxlength="40" value="${esc(r.nombre)}" aria-label="Nombre de la rutina ${i + 1}" autocomplete="off">${rutinas.length > 1 ? `<button type="button" class="boton-icono error-texto" data-quitar-rutina aria-label="Quitar ${esc(r.nombre)}">✕</button>` : ''}</div>
        <div class="fila dias" role="group" aria-label="Días de ${esc(r.nombre)}">${DIAS.map((x, k) => `<button type="button" class="chip-boton" data-dia="${k + 1}" aria-pressed="${r.dias.includes(k + 1)}" aria-label="${NOMBRE_DIA[k]}">${x}</button>`).join('')}</div>
        <div class="renglones">${r.ejercicios.map(filaDe).join('')}</div></section>`).join('')}
      ${leido.sobrantes?.length ? `<details class="leido-sobrante"><summary>${plural(leido.sobrantes.length, 'renglón que no usé', 'renglones que no usé')}</summary><ul>${leido.sobrantes.slice(0, 40).map((t) => `<li>${esc(t.replace(/\s+/g, ' ').slice(0, 200))}</li>`).join('')}</ul></details>` : ''}`;
    d.querySelector('#guardar-leidas').textContent = rutinas.length > 1 ? `Guardar ${rutinas.length} rutinas` : 'Guardar rutina';
    lista.scrollTop = y;
  };

  lista.addEventListener('input', (ev) => { if (ev.target.matches('.leida-nombre')) rutinas[Number(ev.target.closest('[data-r]').dataset.r)].nombre = ev.target.value; });
  lista.addEventListener('click', async (ev) => {
    const caja = ev.target.closest('[data-r]');
    if (!caja) return;
    const r = rutinas[Number(caja.dataset.r)], dia = ev.target.closest('[data-dia]'), fila = ev.target.closest('[data-e]');
    if (dia) { const n = Number(dia.dataset.dia); r.dias = r.dias.includes(n) ? r.dias.filter((x) => x !== n) : [...r.dias, n].sort(); dia.setAttribute('aria-pressed', String(r.dias.includes(n))); }
    else if (fila) corregir(r, Number(fila.dataset.e));
    else if (ev.target.closest('[data-quitar-rutina]') && await confirmar({ titulo: `¿Quitar ${r.nombre || 'esta rutina'}?`, texto: 'No se guardará. Las demás se quedan.', si: 'Quitar', peligro: true })) { rutinas.splice(rutinas.indexOf(r), 1); pintar(); }
  });

  function corregir(r, k) {
    const e = r.ejercicios[k], nuevo = !e.ejercicioId;
    const opciones = (o, v) => Object.entries(o).map(([x, n]) => `<option value="${x}" ${x === v ? 'selected' : ''}>${esc(n)}</option>`).join('');
    editarDetalle(e, { nombre: nombreDe(e), unidad: unidadDe(e) }, (c) => { aplicarDetalle(e, c); e.plan ||= []; e.dudas = []; pintar(); }, {
      arriba: `<p class="suave chico leido-dice">Dice: «${esc(e.dice)}»</p>
        ${nuevo ? `<p class="chico">No está en la biblioteca. Se creará como ejercicio tuyo:</p><div class="fila" style="gap:8px"><div class="campo" style="flex:1"><label for="nuevo-grupo">Músculo</label><select id="nuevo-grupo">${opciones(grupos, e.nuevo.grupo)}</select></div><div class="campo" style="flex:1"><label for="nuevo-equipo">Equipo</label><select id="nuevo-equipo">${opciones(EQUIPOS, e.nuevo.equipo)}</select></div></div>` : ''}
        <button type="button" class="boton bloque" id="cambiar-ej" style="margin-bottom:14px">${nuevo ? 'Elegir uno de la biblioteca' : 'Es otro ejercicio'}</button>`,
      abajo: '<button type="button" class="boton peligro bloque" id="quitar-ej" style="margin-bottom:10px">Quitar ejercicio</button>',
      alMontar: (m, cerrarHoja) => {
        m.querySelector('#nuevo-grupo')?.addEventListener('change', (ev) => { e.nuevo.grupo = ev.target.value; });
        m.querySelector('#nuevo-equipo')?.addEventListener('change', (ev) => { e.nuevo.equipo = ev.target.value; });
        m.querySelector('#cambiar-ej').addEventListener('click', () => elegirEjercicio(ctx, async ([id]) => {
          if (!cat[id]) Object.assign(cat, await catalogo(uid, ctx.perfil));   // lo acaba de crear
          e.ejercicioId = id; e.nuevo = null; e.dudas = e.dudas.filter((q) => q !== 'ejercicio' && q !== 'inventado');
          cerrarHoja(); pintar(); corregir(r, k);
        }, { varios: false }));
        m.querySelector('#quitar-ej').addEventListener('click', () => { cerrarHoja(); r.ejercicios.splice(k, 1); if (!r.ejercicios.length && rutinas.length > 1) rutinas.splice(rutinas.indexOf(r), 1); pintar(); });
      }
    });
  }

  d.querySelector('#cancelar-leidas').addEventListener('click', async () => { if (await confirmar({ titulo: '¿Salir sin guardar?', texto: 'Se pierde lo que leí de tu archivo.', si: 'Salir', peligro: true })) cerrar(); });
  d.querySelector('#guardar-leidas').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
    if (rutinas.some((r) => !r.nombre.trim())) throw new Error('Ponle nombre a la rutina.');
    if (!rutinas.some((r) => r.ejercicios.length)) throw new Error('No queda ningún ejercicio.');
    const creados = {};   // el mismo ejercicio nuevo en dos días es uno solo
    rutinas.filter((r) => r.ejercicios.length).forEach((r, i) => {
      const ejercicios = r.ejercicios.map((e) => {
        const u = e.plan?.find((p) => p.unidad)?.unidad, enLibras = u === 'lb' ? { unidad: 'lb', incremento: 5 } : {};
        if (e.ejercicioId) {   // los de la biblioteca se guardan como propios para tener su memoria y récords; la unidad del archivo solo cuenta si es nuevo para ti
          if (cat[e.ejercicioId].esBase && !cat[e.ejercicioId].modificado) { cat[e.ejercicioId] = { ...cat[e.ejercicioId], ...enLibras, modificado: true }; guardarEjercicio(uid, e.ejercicioId, cat[e.ejercicioId]); }
          return itemDe(e, e.ejercicioId);
        }
        const clave = e.nombre.toLowerCase();
        if (!creados[clave]) { creados[clave] = `p-${nuevoId(10)}`; guardarEjercicio(uid, creados[clave], { nombre: e.nombre, grupo: e.nuevo.grupo, equipo: e.nuevo.equipo, ...valoresPorEquipo(e.nuevo.equipo, ctx.perfil), ...enLibras }); }
        return itemDe(e, creados[clave]);
      });
      guardarRutina(uid, nuevoId(), { nombre: r.nombre.trim().slice(0, 40), dias: r.dias, ejercicios, orden: orden + i });
    });
    guardado = true;
    cerrar();
    toast(rutinas.length > 1 ? `Guardé ${rutinas.length} rutinas` : `${rutinas[0].nombre} está en tus rutinas`);
    alGuardar();
  }));
  pintar();
}
