// Recetas: ingredientes → valores por 100 g y por porción. Se agregan a una comida como cualquier alimento.
import { esc, toast } from '../util.js';
import { nuevoId } from '../ids.js';
import { calcularReceta, valoresDe } from '../nutricion.js';
import { recetas, leerReceta, guardarReceta, borrarReceta } from '../datos-comida.js';
import { elegirAlimento } from './alimentos.js';

const num = (x, d = 1) => Number(x).toLocaleString('es-MX', { maximumFractionDigits: d });

export async function pantallaRecetas(main, ctx) {
  main.innerHTML = '<section class="cargando"><div class="spinner"></div></section>';
  const lista = await recetas(ctx.usuario.uid);
  main.innerHTML = `<section class="tarjeta vidrio">
    <div class="fila entre"><h2 style="margin:0">Recetas</h2><a class="boton chico" href="#/receta/nueva">+ Nueva</a></div>
    <ul class="lista">${lista.map((r) => {
      const p = valoresDe(r.por100g, r.porcionG || 100);
      return `<li><a class="elegir" href="#/receta/${esc(r.id)}"><span>${esc(r.nombre)}</span>
        <span class="suave chico">${r.porciones} porciones · ${num(p.kcal, 0)} kcal por porción (${num(r.porcionG || 100, 0)} g)</span></a></li>`;
    }).join('') || '<li class="suave">Aún no tienes recetas.</li>'}</ul></section>`;
}

export async function pantallaReceta(main, ctx) {
  const uid = ctx.usuario.uid;
  const id = ctx.params[0] && ctx.params[0] !== 'nueva' ? ctx.params[0] : null;
  main.innerHTML = '<section class="cargando"><div class="spinner"></div></section>';
  const r = id ? await leerReceta(uid, id) : { nombre: '', ingredientes: [], porciones: 1 };
  if (!r) { main.innerHTML = '<section class="tarjeta vidrio"><p>No se encontró la receta.</p></section>'; return; }

  const htmlResumen = () => {
    if (!r.ingredientes.length) return '';
    const c = calcularReceta(r.ingredientes, r.porciones, r.pesoFinalG || null);
    return `<div class="resumen-receta">
        <p><b>Por porción</b> (${num(c.porcion.gramos, 0)} g): ${num(c.porcion.kcal, 0)} kcal · P ${num(c.porcion.p)} · C ${num(c.porcion.c)} · G ${num(c.porcion.g)}</p>
        <p class="suave chico">Total ${num(c.totales.kcal, 0)} kcal en ${num(c.pesoG, 0)} g · por 100 g: ${num(c.por100g.kcal, 0)} kcal</p></div>`;
  };

  const pintar = () => {
    main.innerHTML = `<form class="tarjeta vidrio" id="form" novalidate>
      <div class="campo"><label for="nombre">Nombre</label><input id="nombre" maxlength="80" value="${esc(r.nombre)}"></div>
      <div class="rejilla-2">
        <div class="campo"><label for="porciones">Porciones</label><input id="porciones" type="number" inputmode="numeric" min="1" max="100" value="${esc(r.porciones)}"></div>
        <div class="campo"><label for="peso">Peso cocinado (g, opcional)</label><input id="peso" type="number" inputmode="decimal" min="1" value="${esc(r.pesoFinalG ?? '')}"></div>
      </div>
      <h3>Ingredientes</h3>
      <ul class="lista" id="ingredientes">${r.ingredientes.map((i, n) => {
        const v = valoresDe(i.por100g, i.gramos);
        return `<li><span class="columna"><span>${esc(i.nombre)}</span><span class="suave chico">${num(i.gramos)} g · ${num(v.kcal, 0)} kcal · P ${num(v.p)} · C ${num(v.c)} · G ${num(v.g)}</span></span>
          <button class="boton chico" type="button" data-quitar="${n}" aria-label="Quitar ${esc(i.nombre)}">✕</button></li>`;
      }).join('') || '<li class="suave chico">Agrega el primer ingrediente.</li>'}</ul>
      <button class="boton bloque" type="button" id="agregar" style="margin-top:8px">+ Ingrediente</button>
      <div id="resumen" aria-live="polite">${htmlResumen()}</div>
      <button class="boton primario bloque" type="submit" style="margin-top:12px">Guardar receta</button>
      ${id ? '<button class="boton peligro bloque" type="button" id="borrar" style="margin-top:10px">Eliminar receta</button>' : ''}
    </form>`;
    const leerCampos = () => {
      r.nombre = main.querySelector('#nombre').value;
      r.porciones = Math.round(Number(main.querySelector('#porciones').value)) || 1;
      const p = Number(main.querySelector('#peso').value);
      r.pesoFinalG = p > 0 ? p : null;
    };
    // Al escribir solo se actualiza el resumen: redibujar todo quitaría el foco (y el teclado) del campo siguiente.
    main.querySelectorAll('#nombre, #porciones, #peso').forEach((i) => i.addEventListener('input', () => { leerCampos(); main.querySelector('#resumen').innerHTML = htmlResumen(); }));
    main.querySelector('#agregar').addEventListener('click', async () => {
      leerCampos();
      const x = await elegirAlimento(uid);
      if (!x) return;
      r.ingredientes.push({ ref: x.alimento.ref, nombre: x.alimento.nombre.slice(0, 80), gramos: x.gramos, por100g: x.alimento.por100g });
      pintar();
    });
    main.querySelectorAll('[data-quitar]').forEach((b) => b.addEventListener('click', () => { leerCampos(); r.ingredientes.splice(Number(b.dataset.quitar), 1); pintar(); }));
    main.querySelector('#borrar')?.addEventListener('click', () => {
      if (!confirm('¿Eliminar esta receta? Lo que ya registraste no cambia.')) return;
      borrarReceta(uid, id);
      location.hash = '#/recetas';
    });
    main.querySelector('#form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      leerCampos();
      if (!r.nombre.trim()) { toast('Escribe el nombre.', 'error'); return; }
      if (!r.ingredientes.length) { toast('Agrega al menos un ingrediente.', 'error'); return; }
      if (!(r.porciones >= 1 && r.porciones <= 100)) { toast('Las porciones van de 1 a 100.', 'error'); return; }
      if (r.ingredientes.length > 40) { toast('Máximo 40 ingredientes.', 'error'); return; }
      const calc = calcularReceta(r.ingredientes, r.porciones, r.pesoFinalG);
      if (calc.por100g.kcal > 950) { toast('Revisa el peso cocinado: da más de 950 kcal por 100 g.', 'error'); return; }
      guardarReceta(uid, id || 'r' + nuevoId(), { nombre: r.nombre.trim(), ingredientes: r.ingredientes, porciones: r.porciones, pesoFinalG: r.pesoFinalG, por100g: calc.por100g, porcionG: calc.porcion.gramos });
      toast('Receta guardada');
      location.hash = '#/recetas';
    });
  };
  pintar();
}
