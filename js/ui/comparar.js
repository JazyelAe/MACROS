// Comparar: tabla entre amigos por ejercicio y duelo uno a uno, en fuerza total o relativa (puntos DOTS).
import { esc, conCarga, toast } from '../util.js';
import { abrirModal } from './modal.js';
import { htmlCarga } from './carga.js';
import { avatar } from './publicacion.js';
import { miniatura } from './ilustracion.js';
import { biblioteca } from '../datos-entreno.js';
import { tabla, comparables, duelo } from '../social.js';
import { personas, leerPrivado, sincronizarSocial, guardarRelativa, leerSocial } from '../datos-social.js';

const vista = { modo: 'total', medida: 'rm', ejercicio: null };   // se conserva al volver a la pantalla

export async function pantallaComparar(main, ctx) {
  const uid = ctx.usuario.uid;
  main.innerHTML = htmlCarga('Cargando');
  if (!await leerSocial(uid)) { location.hash = '#/perfil'; return; }
  await sincronizarSocial(uid, ctx.perfil).catch((e) => console.warn(e));   // con mi último peso y mis récords de hoy
  const [gente, priv, { ejercicios }] = await Promise.all([personas(uid), leerPrivado(uid), biblioteca()]);
  const ej = Object.fromEntries(ejercicios.map((e) => [e.id, e]));
  let yo = gente.find((p) => p.yo), rival = gente.find((p) => p.uid === ctx.params[0]) || gente.find((p) => !p.yo);
  const nombre = (p) => (p.yo ? 'Tú' : p.username);

  const pintar = () => {
    const relativa = vista.modo === 'relativa', medida = relativa ? 'pts' : vista.medida, u = relativa ? 'pts' : 'kg';
    const lista = comparables(gente);
    if (!lista.some((e) => e.id === vista.ejercicio)) vista.ejercicio = lista[0]?.id;
    const e = lista.find((x) => x.id === vista.ejercicio);
    const filas = e ? tabla(gente, e.id, medida) : [], fuera = e ? gente.filter((p) => !filas.some((f) => f.uid === p.uid)) : [];
    const mia = filas.findIndex((f) => f.yo), arriba = filas.slice(0, Math.max(0, mia)).reverse().find((f) => f.valor > filas[mia].valor);
    const falta = arriba && Math.round((arriba.valor - filas[mia].valor) * 10) / 10;
    const d = rival && duelo(yo.records, rival.records, medida);
    main.innerHTML = `
      <div class="segmentado tres" role="group" aria-label="Tipo de fuerza" id="modo"><button type="button" data-modo="total" aria-pressed="${!relativa}">Fuerza total</button><button type="button" data-modo="relativa" aria-pressed="${relativa}">Fuerza relativa</button></div>
      ${relativa ? `<section class="tarjeta vidrio" id="ajuste-relativa"><p class="suave chico" style="margin:0 0 12px">Puntos DOTS: lo que levantas tomando en cuenta tu peso corporal y tu sexo. Así se comparan personas de distinto tamaño.</p>
        ${priv?.relativa ? `<button type="button" class="boton bloque" id="salir-relativa">Dejar de participar</button>` : '<button type="button" class="boton primario bloque" id="participar">Participar</button>'}</section>` : ''}
      ${!e ? '<section class="tarjeta vidrio"><p class="suave" style="margin:0">Aún no hay récords para comparar. Aparecen al terminar un entrenamiento con peso.</p></section>' : `
      <section class="tarjeta vidrio" id="tabla">
        <button type="button" class="elegir-ej" id="ejercicio">${miniatura(ej[e.id])}<span><b>${esc(e.nombre)}</b><small class="sub">Toca para cambiar de ejercicio</small></span><span aria-hidden="true">›</span></button>
        ${relativa ? '' : `<div class="segmentado tres" role="group" aria-label="Medida"><button type="button" data-medida="rm" aria-pressed="${medida === 'rm'}">1RM estimado</button><button type="button" data-medida="kg" aria-pressed="${medida === 'kg'}">Mejor peso</button></div>`}
        <ol class="ranking">${filas.map((f) => `<li class="${f.yo ? 'mio' : ''}"><b class="lugar">${f.lugar}</b>${avatar(f, 38)}<span class="barra-rk"><span class="fila entre"><b>${esc(nombre(f))}</b><b>${f.valor} ${u}</b></span><span class="pista"><i style="width:${f.pct}%"></i></span></span></li>`).join('')}</ol>
        ${!filas.length ? '<p class="suave chico">Nadie participa todavía con este ejercicio.</p>' : ''}
        ${arriba ? `<p class="suave chico">Te faltan ${falta} ${u} para alcanzar a ${esc(arriba.username)}.</p>` : mia === 0 && filas.length > 1 ? '<p class="suave chico">Vas en primer lugar.</p>' : ''}
        ${fuera.length ? `<p class="suave chico">${relativa ? 'Sin participar o sin récord' : 'Sin récord'}: ${fuera.map((p) => esc(nombre(p))).join(', ')}.</p>` : ''}
      </section>`}
      ${rival ? `<section class="tarjeta vidrio" id="duelo"><div class="fila entre cab-duelo"><span class="fila">${avatar(yo, 36)}<b>Tú</b></span><b class="marcador">${d.a} – ${d.b}</b>
        <button type="button" class="fila" id="rival" ${gente.length > 2 ? '' : 'disabled'}><b>${esc(rival.username)}</b>${avatar(rival, 36)}</button></div>${gente.length > 2 ? '<p class="suave chico centro" style="margin:6px 0 0">Toca a tu rival para cambiarlo.</p>' : ''}
        <div class="filas-duelo">${d.filas.map((f) => `<div><b class="${f.a > f.b ? 'gana' : ''}">${f.a}</b><span>${esc(f.nombre)}</span><b class="${f.b > f.a ? 'gana' : ''}">${f.b}</b></div>`).join('') || `<p class="suave chico">${relativa ? 'Para el duelo los dos tienen que participar y tener algún ejercicio en común.' : 'Aún no tienen ejercicios en común.'}</p>`}</div></section>`
        : '<section class="tarjeta vidrio pila"><p class="suave" style="margin:0">Agrega a un amigo para compararte.</p><a class="boton primario bloque" href="#/qr">Agregar con QR</a></section>'}`;
    main.querySelector('#modo').onclick = (ev) => { const b = ev.target.closest('[data-modo]'); if (b) { vista.modo = b.dataset.modo; pintar(); } };
    main.querySelector('#ejercicio')?.addEventListener('click', () => elegir('Elige el ejercicio', lista.map((x) => ({ id: x.id, html: `${miniatura(ej[x.id])}<span class="fila-ej-texto"><b>${esc(x.nombre)}</b><small class="sub">${x.personas} ${x.personas === 1 ? 'persona' : 'personas'} con récord</small></span>` })), (id) => { vista.ejercicio = id; pintar(); }));
    main.querySelector('#tabla .segmentado')?.addEventListener('click', (ev) => { const b = ev.target.closest('[data-medida]'); if (b) { vista.medida = b.dataset.medida; pintar(); } });
    main.querySelector('#rival')?.addEventListener('click', () => elegir('¿Contra quién?', gente.filter((p) => !p.yo).map((p) => ({ id: p.uid, html: `${avatar(p, 40)}<span class="fila-ej-texto"><b>${esc(p.nombre)}</b><small class="sub">@${esc(p.username)}</small></span>` })), (id) => { rival = gente.find((p) => p.uid === id); pintar(); }));
    main.querySelector('#participar')?.addEventListener('click', participar);
    main.querySelector('#salir-relativa')?.addEventListener('click', (ev) => conCarga(ev.currentTarget, () => cambiar(false)));
  };
  const cambiar = async (si, sexo) => {
    const s = await guardarRelativa(uid, ctx.perfil, si, sexo);
    priv.relativa = si; if (sexo) priv.sexo = sexo;
    Object.assign(yo, s);
    setTimeout(pintar);   // después de que el botón recupere su texto
  };
  const participar = () => {
    if (!ctx.perfil.ultimoPeso?.kg) { toast('Primero registra tu peso en Configuración › Tu cuerpo.', 'error', 5000); return; }
    abrirModal(`<h2>Fuerza relativa</h2><p class="suave chico">Se calcula con tu último peso registrado. Tus amigos ven solo los puntos, pero con ellos y tus kilos alguien podría calcular cuánto pesas aproximadamente.</p>
      <p>La fórmula tiene una curva para cada sexo. ¿Cuál usamos?</p>
      <div class="fila"><button type="button" class="boton" style="flex:1" data-sexo="m">Mujer</button><button type="button" class="boton" style="flex:1" data-sexo="h">Hombre</button></div>
      <button type="button" class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (dlg, cerrar) => dlg.querySelectorAll('[data-sexo]').forEach((b) => b.addEventListener('click', () => conCarga(b, async () => { await cambiar(true, b.dataset.sexo); cerrar(); }))), 'hoja');
  };
  pintar();
}

function elegir(titulo, opciones, alElegir) {
  abrirModal(`<h2>${titulo}</h2><div class="opciones">${opciones.map((o) => `<button type="button" class="elegir-ej" data-id="${esc(o.id)}">${o.html}</button>`).join('')}</div><button type="button" class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`,
    (d, cerrar) => d.querySelector('.opciones').addEventListener('click', (ev) => { const b = ev.target.closest('[data-id]'); if (b) { cerrar(); alElegir(b.dataset.id); } }), 'hoja');
}
