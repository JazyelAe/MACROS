// Busca fallas en las 254 posturas sin dibujarlas: brincos, huesos que se voltean, pies bajo el piso, manos que no alcanzan y nombres que faltan.
// Las barras que atraviesan el cuerpo las busca atraviesa.mjs. Uso: node tools/figuras/revisar.mjs     Los movimientos explosivos y las cargadas siempre salen con algún brinco: es su velocidad.
import { readFileSync } from 'node:fs';
import { armar, postura, V } from './pose.mjs';
import { POSES } from './ejercicios.mjs';
import { arreglos } from './arreglos.mjs';

const P = Object.fromEntries(Object.entries(POSES).map(([id, m]) => [id, { ...m, ...(arreglos[id] || {}) }]));
const { ejercicios } = JSON.parse(readFileSync(new URL('../../datos/ejercicios.json', import.meta.url), 'utf8')), ids = ejercicios.map((e) => e.id.slice(2)); console.log('faltan', ids.filter((x) => !P[x]).join(' ') || 'ninguno', '| sobran', Object.keys(P).filter((x) => !ids.includes(x)).join(' ') || 'ninguno');
const esp = (v) => [-v[0], v[1], v[2]], N = 60, angulo = (a, b) => Math.acos(Math.max(-1, Math.min(1, V.punto(a, b)))) * 180 / Math.PI;
for (const id of ids) {
  let a = null, ha = null, giro = [0, '', 0], brinco = [0, '', 0], piso = [], lejos = [0, '', 0], piezas = 0;
  for (let i = 0; i <= N; i++) { const k = i / N, o = postura(P[id], k), r = armar(o), e = P[id].e(r, k); piezas = Math.max(piezas, e.length);
    if (ha) r.huesos.forEach((x, s) => { for (const q of Object.keys(x)) for (const j of ['x', 'z']) { const g = angulo(x[q][j], ha[s][q][j]); if (g > giro[0]) giro = [g, q, k]; } }); ha = r.huesos;
    const pts = { codoD: r.codos[0], codoI: r.codos[1], rodD: r.rodillas[0], rodI: r.rodillas[1], manoD: r.palma[0], manoI: r.palma[1], tobD: r.tobillos[0], tobI: r.tobillos[1], cab: r.cabeza.o };
    if (a) for (const n in pts) { const d = V.largo(V.resta(pts[n], a[n])); if (d > brinco[0]) brinco = [d, n, k]; } a = pts;
    for (const [n, m] of [['tobD', 0.058], ['tobI', 0.058], ['rodD', 0.035], ['rodI', 0.035], ['manoD', 0.02], ['manoI', 0.02], ['codoD', 0.02], ['codoI', 0.02]]) if (pts[n][1] < m) piso.push(`${n} ${pts[n][1].toFixed(2)}@${k.toFixed(2)}`);
    for (const [l, K] of [[0, 'D'], [1, 'I']]) { let m = o['m' + K]; const q = { hombro: r.hombros[l], torax: r.torax, lado: l ? -1 : 1 }; if (m == null && l && o.brI == null) m = o.mD != null ? (typeof o.mD === 'function' ? esp(o.mD({ ...q, hombro: esp(q.hombro), torax: { o: esp(r.torax.o), x: V.por(esp(r.torax.x), -1), y: esp(r.torax.y), z: esp(r.torax.z) } })) : esp(o.mD)) : null; if (typeof m === 'function') m = m(q); if (!m) continue; const ab = Array.isArray(o.abre) ? o.abre[l] : o.abre, d = V.largo(V.resta(m, V.suma(r.codos[l], V.norma(V.resta(r.munecas[l], r.codos[l])), 0.262 + (ab ? 0 : 0.062)))); if (d > lejos[0]) lejos = [d, K, k]; } }
  const q = []; if (brinco[0] > 0.075) q.push(`brinca ${brinco[1]} ${(brinco[0] * 100).toFixed(0)} cm en k=${brinco[2].toFixed(2)}`); if (giro[0] > 25) q.push(`gira ${giro[1]} ${giro[0].toFixed(0)}° de golpe en k=${giro[2].toFixed(2)}`); if (piso.length) q.push('bajo el piso: ' + piso[0] + (piso.length > 1 ? ` (+${piso.length - 1})` : '')); if (lejos[0] > 0.02) q.push(`mano ${lejos[1]} no llega por ${(lejos[0] * 100).toFixed(1)} cm en k=${lejos[2].toFixed(2)}`); if (piezas > 56) q.push('piezas ' + piezas); if (q.length) console.log(id.padEnd(30), q.join(' · '));
}
