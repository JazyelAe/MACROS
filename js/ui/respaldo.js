// Respaldo: copias de los martes, descargar JSON (completo, restaurable) y CSV (para hojas de cálculo); restaurar con vista previa.
import { esc, toast, conCarga, mensajeError, plural, explica, ICONOS } from '../util.js';
import { fechaLocal, fechaCompleta } from '../fechas.js';
import { actualizarPerfil } from '../datos.js';
import { crearRespaldo, prepararRestauracion, restaurar, leerCopias, bajarCopia } from '../datos-progreso.js';
import { leerRespaldo, tablasCSV } from '../respaldo.js';
import { olvidarMemoria } from '../datos-comida.js';
import { abrirModal } from './modal.js';

const NOMBRES = { entrenos: 'Entrenamientos', rutinas: 'Rutinas', ejercicios: 'Ejercicios', dias: 'Días', alimentos: 'Alimentos propios',
  recetas: 'Recetas', favoritos: 'Favoritos y recientes', metas: 'Metas', reportes: 'Reportes' };

/**
 * Guarda archivos: en iPhone abre UNA hoja de Compartir con todos (Guardar en Archivos), porque iOS
 * solo permite compartir una vez por toque; si no se puede compartir, los descarga.
 */
export async function guardarArchivos(lista) {
  const archivos = lista.map(([nombre, texto, tipo]) => new File([texto], nombre, { type: tipo }));
  if (navigator.canShare?.({ files: archivos })) {
    try { await navigator.share({ files: archivos }); return true; } catch (e) {
      if (e.name === 'AbortError') return false;
      // Preparar el archivo tardó y iOS ya no cuenta el toque original: se pide uno nuevo.
      if (e.name === 'NotAllowedError') return compartirConToque(archivos);
    }
  }
  for (const archivo of archivos) {
    const url = URL.createObjectURL(archivo);
    const a = Object.assign(document.createElement('a'), { href: url, download: archivo.name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  return true;
}

function compartirConToque(archivos) {
  return new Promise((listo) => {
    abrirModal(`<h2>Archivo listo</h2><p class="suave chico">${archivos.map((f) => esc(f.name)).join('<br>')}</p>
      <button class="boton primario bloque" id="m-compartir">Guardar o compartir</button>
      <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
      d.querySelector('[data-cerrar]').addEventListener('click', () => listo(false));
      d.querySelector('#m-compartir').addEventListener('click', async () => {
        try { await navigator.share({ files: archivos }); cerrar(); listo(true); } catch { cerrar(); listo(false); }
      });
    });
  });
}

export function pantallaRespaldo(main, ctx) {
  const uid = ctx.usuario.uid;
  const ultimo = ctx.perfil.ultimoRespaldo;
  main.innerHTML = `
    <section class="tarjeta vidrio pila">
      <h2>Copias automáticas</h2>
      <p class="suave chico">Cada martes a las 3 de la mañana se guarda una copia de tus datos, aunque no abras la app. Se conservan las últimas 8.</p>
      <div id="copias"><p class="suave chico" style="margin:0">Buscando tus copias…</p></div>
      <div id="vista-copia"></div>
    </section>
    <section class="tarjeta vidrio pila">
      <h2>Descargar respaldo</h2>
      <p class="suave chico">${ultimo ? `Último respaldo: ${esc(new Date(ultimo).toLocaleString('es-MX'))}` : 'Aún no has hecho un respaldo.'}</p>
      <button class="boton primario bloque" id="json">Respaldo completo (JSON)</button>
      <button class="boton bloque" id="csv">Tablas para Excel/Numbers (CSV)</button>
      ${explica('Las copias automáticas viven en la misma base que tus datos; este archivo es tuyo y sirve aunque esa base falle. Con uno al mes basta. En iPhone se abre <b>Compartir</b>: elige «Guardar en Archivos», por ejemplo en iCloud Drive.', '¿Dónde se guarda?')}
    </section>
    <section class="tarjeta vidrio pila">
      <h2>Restaurar un archivo</h2>
      <p class="suave chico">Primero verás qué se va a recuperar. Nada se duplica.</p>
      <input id="archivo" class="fuera-de-vista" type="file" accept="application/json,.json" aria-label="Archivo de respaldo">
      <label class="boton bloque" for="archivo">${ICONOS.subir} Elegir respaldo</label>
      <p class="suave chico centro" id="archivo-nombre" hidden></p>
      <div id="vista"></div>
    </section>`;

  main.querySelector('#json').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
    const r = await crearRespaldo(uid);
    const ok = await guardarArchivos([[`macros-respaldo-${fechaLocal()}.json`, JSON.stringify(r), 'application/json']]);
    if (ok) { ctx.perfil.ultimoRespaldo = Date.now(); actualizarPerfil(uid, { ultimoRespaldo: ctx.perfil.ultimoRespaldo }); toast('Respaldo listo'); }
  }));
  main.querySelector('#csv').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
    const r = await crearRespaldo(uid);
    const t = tablasCSV(r.colecciones);
    // BOM: Excel abre bien los acentos.
    await guardarArchivos(Object.entries(t).map(([nombre, texto]) => [`macros-${nombre}-${fechaLocal()}.csv`, '\ufeff' + texto, 'text/csv']));
  }));
  /** Qué se va a recuperar, y el botón para hacerlo. Igual para un archivo y para una copia de los martes. */
  const vistaPrevia = async (vista, texto) => {
    const respaldo = leerRespaldo(texto), plan = await prepararRestauracion(uid, respaldo);
    const filas = Object.entries(plan.colecciones).filter(([, p]) => p.nuevos.length + p.cambian.length + p.iguales.length);
    vista.innerHTML = `
      <p>Respaldo del <b>${esc(new Date(respaldo.exportado).toLocaleString('es-MX'))}</b></p>
      <table class="tabla"><thead><tr><th>Datos</th><th class="num">Se recuperan</th><th class="num">Se reemplazan</th><th class="num">Iguales</th></tr></thead><tbody>
      ${filas.map(([n, p]) => `<tr><td>${esc(NOMBRES[n] || n)}</td><td class="num">${p.nuevos.length}</td><td class="num">${p.cambian.length}</td><td class="num">${p.iguales.length}</td></tr>`).join('')}
      </tbody></table>
      <p class="suave chico">"Se reemplazan": existen con otro contenido y volverán a como estaban en el respaldo. Los datos que no estén en el respaldo no se tocan. También se restaura tu configuración (metas, unidades, objetivos).</p>
      ${plan.ignoradas.length ? `<p class="suave chico">Se ignoran: ${esc(plan.ignoradas.join(', '))}.</p>` : ''}
      <button class="boton primario bloque" id="restaurar" ${plan.total.nuevos + plan.total.cambian ? '' : 'disabled'}>${plan.total.nuevos + plan.total.cambian ? `Restaurar ${plural(plan.total.nuevos + plan.total.cambian, 'documento', 'documentos')}` : 'No hay nada que restaurar'}</button>`;
    vista.querySelector('#restaurar').addEventListener('click', (e2) => conCarga(e2.currentTarget, async () => {
      const { guardados, fallidos } = await restaurar(uid, respaldo, plan, ctx.perfil);
      olvidarMemoria();
      vista.innerHTML = `<p class="ok-texto">Listo: ${plural(guardados, 'documento restaurado', 'documentos restaurados')}.</p>${fallidos ? `<p class="error-texto">${fallidos === 1 ? '1 documento no se pudo guardar porque traía datos inválidos.' : `${fallidos} documentos no se pudieron guardar porque traían datos inválidos.`}</p>` : ''}`;
      toast('Respaldo restaurado');
    }));
  };
  main.querySelector('#archivo').addEventListener('change', async (ev) => {
    const vista = main.querySelector('#vista'), f = ev.target.files[0], nombre = main.querySelector('#archivo-nombre');
    if (!f) return;
    nombre.textContent = f.name; nombre.hidden = false;
    try { await vistaPrevia(vista, await f.text()); } catch (e) { vista.innerHTML = `<p class="error-texto">${esc(e.message)}</p>`; }
  });

  const lista = main.querySelector('#copias'), vistaCopia = main.querySelector('#vista-copia');
  let copias = [];
  leerCopias(uid).then((l) => {
    copias = l;
    lista.innerHTML = l.length ? `<div class="renglones">${l.map((c, i) => `<div class="renglon"><span class="renglon-texto"><b>${esc(fechaCompleta(c.ts))}</b><small>${plural(c.registros, 'registro', 'registros')}</small></span><button type="button" class="boton chico" data-copia="${i}" aria-label="Restaurar la copia del ${esc(fechaCompleta(c.ts))}">Restaurar</button></div>`).join('')}</div>`
      : '<p class="suave chico" style="margin:0">Todavía no hay ninguna. La primera se hace el próximo martes.</p>';
  }).catch((e) => { lista.innerHTML = `<p class="suave chico" style="margin:0">${navigator.onLine && e.code !== 'unavailable' ? esc(mensajeError(e)) : 'Con internet verás aquí tus copias.'}</p>`; });
  lista.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-copia]');
    if (b) conCarga(b, async () => { vistaCopia.innerHTML = ''; await vistaPrevia(vistaCopia, await bajarCopia(uid, copias[b.dataset.copia])); vistaCopia.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  });
}
