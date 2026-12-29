// La tarjeta para medir y tus trastes: imprimirla, comprobar que quedó del tamaño correcto y decir cuánto le cabe a lo que usas siempre.
import { esc, conCarga, toast, plural, ICONOS } from '../util.js';
import { abrirModal } from './modal.js';
import { guardarArchivos } from './respaldo.js';
import { actualizarPerfil } from '../datos.js';
import { TARJETA as T, trazoTarjeta } from '../tarjeta.js';
import { capacidad } from '../porcion.js';
import { medirFoto } from './foto-comida.js';

/** La misma de los archivos para imprimir (tools/tarjeta), en milímetros. */
export const dibujoTarjeta = () => `<svg class="dibujo-tarjeta" viewBox="0 0 ${T.ancho} ${T.alto}" shape-rendering="geometricPrecision" role="img" aria-label="Tarjeta blanca con marco negro y un código de cuadros"><rect width="${T.ancho}" height="${T.alto}" rx="3.2" fill="#fff"/><path d="${trazoTarjeta()}"/><g font-family="system-ui,sans-serif" fill="#000"><text x="46" y="21" font-size="6" font-weight="800">Macros</text><text x="46" y="28" font-size="3">Tarjeta para medir</text><text x="46" y="37" font-size="2.6">Marco negro: 80 × 48 mm</text></g></svg>`;
const ARCHIVOS = { casa: ['tarjeta/tarjeta-macros-carta.pdf', 'tarjeta-macros-carta.pdf'], imprenta: ['tarjeta/tarjeta-macros-imprenta.pdf', 'tarjeta-macros-imprenta.pdf'] };

export function pantallaTarjeta(main, ctx) {
  const mm = ctx.perfil.tarjetaMm || T.marcoAncho;
  main.innerHTML = `
    <section class="tarjeta vidrio pila">${dibujoTarjeta()}
      <p class="suave chico" style="margin:12px 0 0">Va junto al plato al tomar la foto. Como la app ya sabe cuánto mide, con ella calcula el tamaño de lo demás. Es del tamaño de una tarjeta bancaria.</p></section>
    <section class="tarjeta vidrio pila"><h2>Imprímela</h2>
      <button type="button" class="boton primario bloque" data-bajar="casa">${ICONOS.enviar} Para imprimir en casa o papelería</button>
      <ol class="pasos"><li>Imprímela en hoja carta al <b>100 %</b> o «tamaño real». Nunca «ajustar a la página».</li><li>Usa cartulina opalina <b>mate</b>. Si la enmicas, también mate: el brillo tapa el código.</li><li>Recorta por las marcas de las esquinas. La hoja trae seis: con una basta.</li></ol>
      <button type="button" class="boton bloque" data-bajar="imprenta">${ICONOS.enviar} Para imprenta o credencial de PVC</button>
      <p class="suave chico" style="margin:0">Pide una tarjeta tamaño credencial (CR80, 8.56 × 5.4 cm), a una cara, en <b>acabado mate</b> y sin cambiarle el tamaño al archivo. Donde hacen credenciales o gafetes las imprimen por pieza.</p></section>
    <section class="tarjeta vidrio pila"><h2>Comprueba que quedó bien</h2>
      <p class="suave chico" style="margin:0">Mide con una regla el marco negro, de orilla a orilla. Debe medir 80 mm de ancho; si la impresora lo cambió, escribe cuánto mide el tuyo.</p>
      <form class="fila" id="medida" novalidate><div class="campo" style="flex:1;margin:0"><label for="t-mm">Ancho del marco (mm)</label><input id="t-mm" type="number" inputmode="decimal" min="60" max="100" step="0.5" value="${mm}"></div><button type="submit" class="boton">Guardar</button></form>
      <button type="button" class="boton bloque" id="probar">${ICONOS.camara} Probar con una foto</button><input type="file" accept="image/*" capture="environment" id="foto-prueba" hidden>
      <div id="resultado" role="status"></div></section>
    <nav class="tarjeta vidrio menu"><a href="#/trastes">Tus trastes <span>${(ctx.perfil.trastes || []).length || 'ninguno'} ›</span></a></nav>`;
  main.querySelectorAll('[data-bajar]').forEach((b) => b.addEventListener('click', () => conCarga(b, async () => {
    const [ruta, nombre] = ARCHIVOS[b.dataset.bajar], r = await fetch(ruta);
    if (!r.ok) throw new Error('Necesitas conexión para bajarla la primera vez.');
    await guardarArchivos([[nombre, await r.blob(), 'application/pdf']]);
  })));
  main.querySelector('#medida').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const v = Number(main.querySelector('#t-mm').value);
    if (!(v >= 60 && v <= 100)) { toast('Escribe entre 60 y 100 mm.', 'error'); return; }
    ctx.perfil.tarjetaMm = v; actualizarPerfil(ctx.usuario.uid, { tarjetaMm: v }); toast('Guardado');
  });
  const foto = main.querySelector('#foto-prueba'), res = main.querySelector('#resultado');
  main.querySelector('#probar').addEventListener('click', () => foto.click());
  foto.addEventListener('change', () => {
    const f = foto.files[0]; foto.value = '';
    if (f) conCarga(main.querySelector('#probar'), async () => {
      const { lienzo, tarjeta } = await medirFoto(f, ctx.perfil.tarjetaMm);
      lienzo.className = 'foto-medida';
      res.innerHTML = tarjeta ? `<p class="ok-texto">Encontrada, a unos ${Math.round(tarjeta.camara.alto / 10)} cm de la mesa. Cada cuadro mide 5 cm.</p>` : '<p class="aviso-texto">No la encontré. Que salga completa, sin brillo encima y con el blanco de la orilla a la vista.</p>';
      res.append(lienzo);
    });
  });
}

/* ---------- Trastes ---------- */
const TIPOS = { recto: 'Vaso o taza', hondo: 'Tazón o plato hondo', plano: 'Plato' };
export function pantallaTrastes(main, ctx) {
  const l = ctx.perfil.trastes || [];
  main.innerHTML = `<section class="tarjeta vidrio renglones">
      ${l.map((t, i) => `<button type="button" class="renglon enlace-renglon" data-i="${i}"><span class="renglon-texto"><b>${esc(t.nombre)}</b><small>${[t.boca && `${t.boca} cm de ancho`, t.alto && `${t.alto} cm de alto`, t.ml && `${t.ml} ml`].filter(Boolean).join(', ')}</small></span><span class="suave" aria-hidden="true">›</span></button>`).join('') || '<p class="suave" style="margin:14px 0">Agrega el vaso, el plato y el tazón que más usas. Mídelos una vez y las bebidas y sopas salen mucho mejor.</p>'}
    </section><button type="button" class="boton primario bloque" id="nuevo" ${l.length >= 12 ? 'disabled' : ''}>+ Traste</button>
    <p class="suave chico centro">${plural(l.length, 'traste', 'trastes')} de 12</p>`;
  const guardar = (nuevos) => { ctx.perfil.trastes = nuevos; actualizarPerfil(ctx.usuario.uid, { trastes: nuevos }); pantallaTrastes(main, ctx); };
  const editar = (i) => {
    const t = l[i] || { nombre: '', forma: 'recto' };
    abrirModal(`<h2>${l[i] ? 'Editar traste' : 'Nuevo traste'}</h2><form novalidate>
      <div class="campo"><label for="tr-nombre">Nombre</label><input id="tr-nombre" maxlength="24" autocomplete="off" placeholder="Ej. Vaso azul" value="${esc(t.nombre)}"></div>
      <div class="campo"><label for="tr-forma">Tipo</label><select id="tr-forma">${Object.entries(TIPOS).map(([k, n]) => `<option value="${k}" ${k === t.forma ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="fila"><div class="campo" style="flex:1"><label for="tr-boca">Ancho de la boca (cm)</label><input id="tr-boca" type="number" inputmode="decimal" min="1" max="60" step="0.5" value="${t.boca ?? ''}"></div>
        <div class="campo" style="flex:1" data-hondo><label for="tr-alto">Alto por dentro (cm)</label><input id="tr-alto" type="number" inputmode="decimal" min="1" max="40" step="0.5" value="${t.alto ?? ''}"></div></div>
      <div class="campo" data-hondo><label for="tr-ml">Cuánto le cabe (ml)</label><input id="tr-ml" type="number" inputmode="numeric" min="20" max="5000" value="${t.ml ?? ''}"><small class="suave">Lo más exacto: llénalo con agua y mídela con una taza medidora o una báscula (1 g = 1 ml).</small></div>
      <button type="submit" class="boton primario bloque">Guardar</button>${l[i] ? '<button type="button" class="boton peligro bloque" id="tr-quitar" style="margin-top:10px">Quitar</button>' : ''}<button type="button" class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button></form>`, (d, cerrar) => {
      const v = (id) => Number(d.querySelector(id).value) || 0, ml = d.querySelector('#tr-ml');
      const ajustar = () => { const plano = d.querySelector('#tr-forma').value === 'plano'; d.querySelectorAll('[data-hondo]').forEach((x) => { x.hidden = plano; }); const c = capacidad({ boca: v('#tr-boca'), alto: v('#tr-alto'), forma: d.querySelector('#tr-forma').value }); ml.placeholder = c ? `Unos ${c}` : ''; };
      d.querySelector('form').addEventListener('input', ajustar); ajustar();
      d.querySelector('form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const nombre = d.querySelector('#tr-nombre').value.replace(/[;,]/g, ' ').replace(/\s+/g, ' ').trim(), forma = d.querySelector('#tr-forma').value, plano = forma === 'plano', boca = v('#tr-boca'), alto = plano ? 0 : v('#tr-alto'), cabe = plano ? 0 : Math.round(v('#tr-ml')) || capacidad({ boca, alto, forma }) || 0;
        if (!nombre) { toast('Ponle un nombre.', 'error'); return; }
        if (l.some((x, k) => k !== i && x.nombre.toLowerCase() === nombre.toLowerCase())) { toast('Ya tienes uno con ese nombre.', 'error'); return; }
        if (!(boca > 0 && boca <= 60) || (!plano && !cabe)) { toast(plano ? 'Escribe cuánto mide de ancho.' : 'Escribe cuánto le cabe, o su ancho y su alto.', 'error', 4000); return; }
        const nuevo = { nombre, forma, boca, ...(alto ? { alto } : {}), ...(cabe ? { ml: Math.min(5000, cabe) } : {}) };
        cerrar(); guardar(l[i] ? l.map((x, k) => (k === i ? nuevo : x)) : [...l, nuevo]);
      });
      d.querySelector('#tr-quitar')?.addEventListener('click', () => { cerrar(); guardar(l.filter((_, k) => k !== i)); });
    });
  };
  main.querySelector('#nuevo').addEventListener('click', () => editar(-1));
  main.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => editar(Number(b.dataset.i))));
}
