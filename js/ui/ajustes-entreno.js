// Ajustes de entrenamiento del perfil: plantilla heavy duty, descansos, rango, redondeo y discos.
import { esc, conCarga, toast } from '../util.js';
import { actualizarPerfil } from '../datos.js';
import { ajustes, NOMBRE_TIPO, TIPOS } from '../entreno.js';

const EQUIPOS = { barra: 'Barra', mancuerna: 'Mancuernas', maquina: 'Máquinas', polea: 'Poleas', otro: 'Otro' };

export function pantallaAjustes(main, ctx) {
  const aj = structuredClone(ajustes(ctx.perfil));
  const filasAprox = (lista, clave) => lista.map((a, i) => `
    <div class="fila aprox" data-lista="${clave}" data-i="${i}" style="gap:6px;margin-bottom:6px">
      <input type="number" inputmode="numeric" data-campo="pct" value="${a.pct}" aria-label="Porcentaje"><span>% ×</span>
      <input type="number" inputmode="numeric" data-campo="reps" value="${a.reps}" aria-label="Repeticiones"><span>reps</span>
      <button type="button" class="boton chico peligro" data-quitar aria-label="Quitar">✕</button>
    </div>`).join('');
  const pintar = () => {
    main.innerHTML = `
      <form id="form" novalidate>
      <section class="tarjeta vidrio">
        <h2>Plantilla heavy duty</h2>
        <h3>1.er ejercicio del músculo: aproximaciones</h3>
        ${filasAprox(aj.plantillaHD.principal.aprox, 'principal')}
        <button type="button" class="boton chico" data-agregar="principal">+ Aproximación</button>
        <h3>2.º ejercicio del mismo músculo: aproximaciones</h3>
        ${filasAprox(aj.plantillaHD.segunda.aprox, 'segunda')}
        <button type="button" class="boton chico" data-agregar="segunda">+ Aproximación</button>
        <h3>Series al fallo</h3>
        <p class="suave chico">Serie tope al 100 % al fallo y luego una back-off al fallo, bajando el peso:</p>
        <div class="fila" style="gap:6px"><input id="backoff" type="number" inputmode="numeric" value="${Math.abs(aj.plantillaHD.backoffPct)}" style="max-width:110px" aria-label="Cuánto baja el peso en la back-off, en porcentaje"><span>% menos</span></div>
        <h3>Rango de repeticiones (doble progresión)</h3>
        <div class="fila" style="gap:6px"><input id="rmin" type="number" inputmode="numeric" value="${aj.rango[0]}" aria-label="Repeticiones mínimas"><span>a</span><input id="rmax" type="number" inputmode="numeric" value="${aj.rango[1]}" aria-label="Repeticiones máximas"></div>
      </section>
      <section class="tarjeta vidrio">
        <h2>Descanso por tipo de serie (segundos)</h2>
        <ul class="lista">${TIPOS.map((t) => `<li><span>${NOMBRE_TIPO[t]}</span><input class="mini" type="number" inputmode="numeric" data-descanso="${t}" aria-label="Descanso, ${NOMBRE_TIPO[t]}, en segundos" value="${aj.descansoPorTipo[t] ?? 0}"></li>`).join('')}</ul>
      </section>
      <section class="tarjeta vidrio">
        <h2>Redondeo por equipo</h2>
        <p class="suave chico">En la unidad de cada equipo (Configuración). Cada ejercicio puede tener el suyo.</p>
        <ul class="lista">${Object.entries(EQUIPOS).map(([k, n]) => `<li><span>${n} (${esc(ctx.perfil.unidades?.[k] || 'kg')})</span><input class="mini" type="number" inputmode="decimal" step="any" data-inc="${k}" aria-label="Redondeo, ${n}" value="${aj.incrementos[k]}"></li>`).join('')}</ul>
      </section>
      <section class="tarjeta vidrio">
        <h2>Barra y discos</h2>
        <div class="campo"><label for="barra">Barra (kg)</label><input id="barra" type="number" inputmode="decimal" step="any" value="${aj.barraKg}"></div>
        <div class="campo"><label for="dkg">Discos en kg (separados por coma)</label><input id="dkg" value="${aj.discosKg.join(', ')}"></div>
        <div class="campo"><label for="dlb">Discos en lb (separados por coma)</label><input id="dlb" value="${aj.discosLb.join(', ')}"></div>
      </section>
      <button class="boton primario bloque" type="submit">Guardar ajustes</button>
      </form>`;
    conectar();
  };
  const leerAprox = () => {
    for (const clave of ['principal', 'segunda']) {
      aj.plantillaHD[clave].aprox = [...main.querySelectorAll(`.aprox[data-lista=${clave}]`)].map((f) => ({
        pct: Number(f.querySelector('[data-campo=pct]').value), reps: Number(f.querySelector('[data-campo=reps]').value)
      }));
    }
  };
  const conectar = () => {
    main.querySelectorAll('[data-agregar]').forEach((b) => b.addEventListener('click', () => {
      leerAprox(); aj.plantillaHD[b.dataset.agregar].aprox.push({ pct: 70, reps: 5 }); pintar();
    }));
    main.querySelectorAll('[data-quitar]').forEach((b) => b.addEventListener('click', () => {
      leerAprox();
      const f = b.closest('.aprox');
      aj.plantillaHD[f.dataset.lista].aprox.splice(Number(f.dataset.i), 1);
      pintar();
    }));
    main.querySelector('#form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      conCarga(main.querySelector('button[type=submit]'), async () => {
        leerAprox();
        const num = (sel) => Number(main.querySelector(sel).value);
        const lista = (sel) => main.querySelector(sel).value.split(',').map((x) => Number(x.trim())).filter((x) => x > 0).slice(0, 15);
        for (const a of [...aj.plantillaHD.principal.aprox, ...aj.plantillaHD.segunda.aprox]) {
          if (!(a.pct > 0 && a.pct < 100 && a.reps >= 1 && a.reps <= 30)) throw new Error('Cada aproximación: % entre 1 y 99 y reps entre 1 y 30.');
        }
        aj.plantillaHD.backoffPct = -Math.abs(num('#backoff'));
        if (!(aj.plantillaHD.backoffPct > -60 && aj.plantillaHD.backoffPct < 0)) throw new Error('En la back-off el peso baja entre 1 y 59 %.');
        aj.rango = [num('#rmin'), num('#rmax')];
        if (!(aj.rango[0] >= 1 && aj.rango[1] >= aj.rango[0] && aj.rango[1] <= 50)) throw new Error('Revisa el rango de repeticiones.');
        main.querySelectorAll('[data-descanso]').forEach((i) => { aj.descansoPorTipo[i.dataset.descanso] = Math.max(0, Math.min(900, Number(i.value) || 0)); });
        main.querySelectorAll('[data-inc]').forEach((i) => { const v = Number(i.value); if (v > 0) aj.incrementos[i.dataset.inc] = v; });
        aj.barraKg = num('#barra');
        if (!(aj.barraKg >= 0 && aj.barraKg <= 50)) throw new Error('La barra pesa entre 0 y 50 kg.');
        aj.discosKg = lista('#dkg');
        aj.discosLb = lista('#dlb');
        actualizarPerfil(ctx.usuario.uid, { entreno: aj });
        ctx.perfil.entreno = aj;
        toast('Ajustes guardados');
      });
    });
  };
  pintar();
}
