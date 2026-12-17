// Alimentos propios (captura manual o código de barras) y selector de alimentos para recetas.
import { esc, toast } from '../util.js';
import { nuevoId } from '../ids.js';
import { aPor100g, errorPor100g, kcalDeMacros, buscar } from '../nutricion.js';
import { alimentosPropios, guardarAlimento, borrarAlimento, baseUSDA, recientes } from '../datos-comida.js';
import { abrirModal } from './modal.js';

const num = (x, d = 1) => Number(x).toLocaleString('es-MX', { maximumFractionDigits: d });

/**
 * Formulario de alimento propio en una ventana. `inicial` puede traer nombre, marca, código y porciones
 * (por ejemplo, de un código de barras). Al guardar llama alGuardar(alimentoParaAgregar).
 */
export function abrirFormAlimento(uid, inicial = {}, alGuardar, id = null) {
  const v = inicial.por100g || {};
  const porcion = inicial.porciones?.[0];
  abrirModal(`
    <form id="form-alimento" novalidate>
      <h2>${id ? 'Editar alimento' : 'Alimento nuevo'}</h2>
      <div class="campo"><label for="a-nombre">Nombre</label><input id="a-nombre" maxlength="80" value="${esc(inicial.nombre || '')}" required></div>
      <div class="campo"><label for="a-marca">Marca (opcional)</label><input id="a-marca" maxlength="60" value="${esc(inicial.marca || '')}"></div>
      <div class="campo"><label for="a-codigo">Código de barras (opcional)</label><input id="a-codigo" inputmode="numeric" maxlength="14" value="${esc(inicial.codigo || '')}"></div>
      <div class="campo"><span class="etiqueta">Valores de la etiqueta</span>
        <span class="segmentado" role="group" aria-label="Valores por" id="base">
          <button type="button" data-b="100" aria-pressed="true">Por 100 g</button>
          <button type="button" data-b="porcion" aria-pressed="false">Por porción</button>
        </span></div>
      <div class="campo" id="campo-porcion" hidden><label for="a-porcion">La porción pesa (g)</label>
        <input id="a-porcion" type="number" inputmode="decimal" min="1" max="2000" value="${esc(porcion?.g ?? '')}"></div>
      <div class="rejilla-2">
        <div class="campo"><label for="a-kcal">kcal</label><input id="a-kcal" type="number" inputmode="decimal" min="0" step="any" value="${esc(v.kcal ?? '')}"></div>
        <div class="campo"><label for="a-p">Proteína (g)</label><input id="a-p" type="number" inputmode="decimal" min="0" step="any" value="${esc(v.p ?? '')}"></div>
        <div class="campo"><label for="a-c">Carbohidratos (g)</label><input id="a-c" type="number" inputmode="decimal" min="0" step="any" value="${esc(v.c ?? '')}"></div>
        <div class="campo"><label for="a-g">Grasa (g)</label><input id="a-g" type="number" inputmode="decimal" min="0" step="any" value="${esc(v.g ?? '')}"></div>
      </div>
      <p class="suave chico" id="calc" aria-live="polite"></p>
      <button class="boton primario bloque" type="submit">Guardar</button>
      ${id ? '<button class="boton peligro bloque" type="button" id="borrar" style="margin-top:10px">Eliminar alimento</button>' : ''}
      <button class="boton bloque" data-cerrar type="button" style="margin-top:10px">Cancelar</button>
    </form>`, (d, cerrar) => {
    const val = (s) => d.querySelector(s).value;
    let base = '100';
    const calc = () => {
      const k = kcalDeMacros({ p: Number(val('#a-p')) || 0, c: Number(val('#a-c')) || 0, g: Number(val('#a-g')) || 0 });
      d.querySelector('#calc').textContent = `Con los macros serían ${num(k, 0)} kcal. Si no coincide con la etiqueta, revisa (la fibra y el alcohol cambian la cuenta).`;
    };
    calc();
    d.querySelectorAll('#a-p, #a-c, #a-g').forEach((i) => i.addEventListener('input', calc));
    d.querySelector('#base').addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      base = b.dataset.b;
      d.querySelectorAll('#base button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      d.querySelector('#campo-porcion').hidden = base !== 'porcion';
    });
    d.querySelector('#borrar')?.addEventListener('click', () => {
      if (!confirm('¿Eliminar este alimento? Lo que ya registraste no cambia.')) return;
      borrarAlimento(uid, id);
      cerrar();
      alGuardar?.(null);
    });
    d.querySelector('#form-alimento').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const nombre = val('#a-nombre').trim();
      const codigo = val('#a-codigo').replace(/\D/g, '');
      if (!nombre) { toast('Escribe el nombre.', 'error'); return; }
      if (codigo && (codigo.length < 6 || codigo.length > 14)) { toast('El código debe tener de 6 a 14 dígitos.', 'error'); return; }
      let valores = { kcal: Number(val('#a-kcal')), p: Number(val('#a-p')), c: Number(val('#a-c')), g: Number(val('#a-g')) };
      if (['#a-kcal', '#a-p', '#a-c', '#a-g'].some((s) => val(s) === '')) { toast('Escribe kcal, proteína, carbohidratos y grasa (0 si no tiene).', 'error'); return; }
      const gPorcion = Number(val('#a-porcion'));
      const porciones = [];
      if (base === 'porcion') {
        if (!(gPorcion > 0 && gPorcion <= 2000)) { toast('Escribe cuánto pesa la porción.', 'error'); return; }
        valores = aPor100g(valores, gPorcion);
      }
      if (gPorcion > 0 && gPorcion <= 2000) porciones.push({ n: '1 porción', g: gPorcion });
      const error = errorPor100g(valores);
      if (error) { toast(error, 'error', 5000); return; }
      const idFinal = id || 'a' + nuevoId();
      const a = { nombre, marca: val('#a-marca').trim(), codigo, por100g: valores, porciones, fuente: inicial.fuente === 'off' ? 'off' : 'propio' };
      guardarAlimento(uid, idFinal, a);
      cerrar();
      toast('Alimento guardado');
      alGuardar?.({ ref: idFinal, tipo: 'alimento', nombre, detalle: a.marca || 'Propio', por100g: valores, porciones });
    });
  });
}

/** Pantalla "Mis alimentos". */
export async function pantallaAlimentos(main, ctx) {
  const uid = ctx.usuario.uid;
  main.innerHTML = '<section class="cargando"><div class="spinner"></div></section>';
  const lista = await alimentosPropios(uid);
  main.innerHTML = `<section class="tarjeta vidrio">
      <div class="fila entre"><h2 style="margin:0">Mis alimentos</h2><button class="boton chico" id="nuevo">+ Nuevo</button></div>
      <ul class="lista">${lista.map((a) => `<li><button class="elegir" data-id="${esc(a.id)}"><span>${esc(a.nombre)}</span>
        <span class="suave chico">${num(a.por100g.kcal, 0)} kcal / 100 g · P ${num(a.por100g.p)} · C ${num(a.por100g.c)} · G ${num(a.por100g.g)}${a.marca ? ' · ' + esc(a.marca) : ''}${a.codigo ? ' · ' + esc(a.codigo) : ''}</span></button></li>`).join('')
        || '<li class="suave">Aún no tienes alimentos propios. Se crean aquí, al escanear un código o desde "Agregar alimento".</li>'}</ul>
    </section>`;
  const recargar = () => pantallaAlimentos(main, ctx);
  main.querySelector('#nuevo').addEventListener('click', () => abrirFormAlimento(uid, {}, recargar));
  main.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => {
    const a = lista.find((x) => x.id === b.dataset.id);
    abrirFormAlimento(uid, a, recargar, a.id);
  }));
}

/** Selector para recetas: busca en la base USDA y en tus alimentos; resuelve con { alimento, gramos } o null. */
export function elegirAlimento(uid) {
  return new Promise(async (resolver) => {
    const [b, propios, rec] = await Promise.all([baseUSDA(), alimentosPropios(uid).catch(() => []), recientes(uid).catch(() => [])]);
    const cat = [
      ...propios.map((a) => ({ ref: a.id, tipo: 'alimento', nombre: a.nombre, detalle: a.marca || 'Propio', por100g: a.por100g, porciones: a.porciones || [] })),
      ...b.alimentos.map((a) => ({ ref: a.id, tipo: 'usda', nombre: a.n, detalle: b.categorias[a.cat], por100g: a.por100g, porciones: a.porciones || [] }))
    ];
    const recientesIng = rec.filter((r) => r.tipo !== 'receta').slice(0, 8).map((r) => cat.find((x) => x.ref === r.ref)).filter(Boolean);
    let listo = false;
    const fin = (x) => { if (!listo) { listo = true; resolver(x); } };
    const { d, cerrar } = abrirModal(`<h2>Ingrediente</h2>
      <input id="buscar" type="search" placeholder="Buscar ingrediente" autocomplete="off" aria-label="Buscar ingrediente">
      <div id="resultados" class="resultados"></div>
      <button class="boton bloque" data-cerrar type="button" style="margin-top:10px">Cancelar</button>`);
    d.addEventListener('close', () => fin(null));
    const res = d.querySelector('#resultados');
    const fila = (x) => `<li><button class="elegir" data-ref="${esc(x.ref)}"><span>${esc(x.nombre)}</span><span class="suave chico">${num(x.por100g.kcal, 0)} kcal / 100 g · ${esc(x.detalle || '')}</span></button></li>`;
    const pintar = () => {
      const q = d.querySelector('#buscar').value;
      const l = q.trim() ? buscar(cat, q, 40) : recientesIng;
      res.innerHTML = l.length ? `${q.trim() ? '' : '<h3>Recientes</h3>'}<ul class="lista">${l.map(fila).join('')}</ul>` : `<p class="suave chico">${q.trim() ? 'Sin resultados.' : 'Escribe para buscar.'}</p>`;
    };
    pintar();
    d.querySelector('#buscar').addEventListener('input', pintar);
    res.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ref]');
      if (!btn) return;
      const a = cat.find((x) => x.ref === btn.dataset.ref);
      const gramos = Number(prompt(`¿Cuántos gramos de ${a.nombre}?`, String(a.porciones[0]?.g ?? 100)));
      if (!(gramos > 0 && gramos <= 20000)) { toast('Cantidad no válida.', 'error'); return; }
      fin({ alimento: a, gramos });
      cerrar();
    });
  });
}

