// Cambios de equipo o postura que pide la cámara nueva.
import { barra, cap, banquito } from './equipo.mjs'; import { V, X, Y, aMundo, mez, m3, G, sen, cos } from './base.mjs'; import { POSES } from './ejercicios.mjs';
const con = (mas) => (id) => ({ p: (k) => ({ ...POSES[id].p(k), ...(typeof mas === 'function' ? mas(k) : mas) }) }), varios = (ids, f) => Object.fromEntries(ids.split(' ').map((id) => [id, f(id)]));
// d metros más allá de donde iba la mano · un empujón suave alrededor del momento c
const mas = (v, d) => (q) => V.suma(typeof v === 'function' ? v(q) : v, d), pulso = (k, c, w) => Math.exp(-(((k - c) / w) ** 2)), sube = (k, a, b) => { const x = Math.max(0, Math.min(1, (k - a) / (b - a))); return x * x * (3 - 2 * x); };
const cambia = (f) => (id) => ({ p: (k) => { const o = POSES[id].p(k); return { ...o, ...f(o, k) }; } });
export const arreglos = {
  // la barra pasa por delante de la cara, de las espinillas y de la cadera, no a través
  ...varios('arranque', cambia((o, k) => ({ mD: mas(o.mD, [0, 0, 0.17 * pulso(k, 0.57, 0.13) + 0.045 * (1 - sube(k, 0.05, 0.4))]) }))),
  ...varios('cargada-press', cambia((o, k) => ({ mD: mas(o.mD, [0, 0, 0.11 * pulso(k, 0.78, 0.13) + 0.05 * pulso(k, 0.30, 0.10) + 0.035 * (1 - sube(k, 0.05, 0.3))]) }))), ...varios('push-press', cambia((o, k) => ({ mD: mas(o.mD, [0, 0, 0.07 * pulso(k, 0.58, 0.16)]) }))),
  ...varios('cargada', cambia((o, k) => ({ mD: mas(o.mD, [0, 0, 0.055 * pulso(k, 0.42, 0.12) + 0.035 * (1 - sube(k, 0.05, 0.35))]) }))), ...varios('peso-muerto', cambia((o, k) => ({ mD: mas(o.mD, [0, 0, 0.072 * pulso(k, 0.30, 0.32)]) }))),
  ...varios('peso-muerto-smith', cambia((o) => ({ mD: mas(o.mD, [0, 0, 0.075]) }))), ...varios('peso-muerto-sumo', cambia((o, k) => ({ mD: mas(o.mD, [0, 0, 0.092 * pulso(k, 0.32, 0.32)]) }))),
  ...varios('muscle-up', cambia((o, k) => { const z = -0.12 * sube(k, 0.5, 0.95); return { c: V.suma(o.c, [0, 0, z]), pD: V.suma(o.pD, [0, 0, z]) }; })),
  // el pie gira con la pierna, sin voltearse
  ...varios('curl-femoral-acostado', con((k) => { const a = mez(6, 108, k) * G; return { suelaD: [0, -sen(a), cos(a)] }; })), ...varios('perro-pajaro', con((k) => { const s = k * k * (3 - 2 * k), a = (0.06 + 0.86 * s) * Math.PI / 2; return { puntaI: [0, -sen(a), -cos(a)], suelaI: [0, -cos(a), sen(a)] }; })),
  // las mancuernas, por fuera de las piernas o por delante
  ...varios('inclinacion-lateral', con((k) => ({ brD: () => [[mez(0.12, 0.34, k), -1, 0.02], [mez(0.06, 0.20, k), -1, 0.05]] }))), ...varios('rumano-una-pierna', con((k) => ({ brD: () => [[0.05, -1, mez(0.02, 0.20, k)], [0.02, -1, mez(0.06, 0.29, k)]] }))),
  ...varios('sentadilla-mancuernas', con({ brD: () => [[0.40, -1, 0.04], [0.20, -1, 0.05]] })), ...varios('remo-landmine', cambia((o) => ({ mD: V.suma(o.mD, [0.06, 0, 0]) }))),
  ...varios('press-tate', con((k) => ({ mD: m3([0.075, 0.822, -0.27], [0.145, 1.155, -0.355], k), agD: m3([0, -1, 0.1], [1, 0, 0.15], k), palmaD: [0, 0, 1] }))),
  ...varios('abduccion-polea', con((k) => ({ pD: m3([0.055, 0.105, 0.135], [0.615, 0.33, 0.13], k), pI: [-0.095, 0.082, -0.05] }))),
  // curls: se toma por abajo (o empieza con las palmas viéndose y gira al subir)
  ...varios('curl-predicador curl-predicador-mancuerna curl-predicador-polea curl-maquina', con({ palmaD: [0, 1, 0.3], pD: [0.24, 0.082, 0.53] })),
  ...varios('curl-barra-z curl-polea curl-polea-una-mano curl-concentrado curl-arana curl-arrastre', con({ palmaD: [0, 0.3, 1] })),
  ...varios('curl-mancuernas curl-zottman', con({ palmaD: [-1, 0, 0] })), ...varios('curl-inclinado', con((k) => { const a = mez(4, 128, k) * G; return { palmaD: [-1, 0, 0], brD: () => [[0.26, -1, mez(-0.06, 0.05, k)], [mez(0.16, 0.08, k), -cos(a), sen(a)]] }; })),
  ...varios('press-declinado-maquina press-polea', con({ palmaD: [0, -1, 0.4] })),
  ...varios('rueda-abdominal rollout-barra', con({ palmaD: [0, -0.3, -1] })),
  ...varios('cruce-poleas', con((k) => ({ agD: m3([0.2, 0.75, 0.6], [0.1, 0.35, 0.9], k), palmaD: [-1, 0, 0] }))),
  ...varios('empuje-trineo', con({ palmaD: [-1, 0, 0.3] })), ...varios('pantorrilla-burro', con({ palmaD: [0, -1, 0] })),
  // la barra se toma por abajo, con las palmas al frente, y empieza delante de los muslos en vez de atravesarlos
  'curl-barra': { p: (k) => { const a = mez(21, 136, k) * G; return { ...POSES['curl-barra'].p(k), palmaD: [0, 0.3, 1], brD: () => [[0.10, -1, mez(0.02, 0.12, k)], [0.02, -cos(a), sen(a)]] }; } },
  // la barra llega a la parte alta del pecho
  'jalon-pecho': { p: (k) => ({ ...POSES['jalon-pecho'].p(k), t: [mez(2, -12, k), mez(0, -17, k)], mD: m3([0.39, 1.665, 0.12], [0.385, 1.165, 0.105], k), codoD: m3([1, -0.5, 0.1], [0.62, -1, -0.45], k) }) },
  // discos más chicos: con los grandes no se ve la cadera
  'hip-thrust': { e: (r, k) => { const c = POSES['hip-thrust'].e(r, k), i = c.findIndex((p) => p.t === 'capsula' && Math.abs(p.r - 0.036) < 1e-6 && p.m === 2), centro = V.mezcla(c[i].a, c[i].b, 0.5); return [...barra(centro, X, { largo: 1.56, manga: 0.25, disco: 0.135 }), ...c.slice(i)]; } },
  // los cojines se apoyan en los hombros y los mangos salen de sus brazos
  'pantorrilla-de-pie': { e: (r, k) => { const baja = { ...r, torax: { ...r.torax, o: V.suma(r.torax.o, Y, -0.036) } }, y = aMundo(baja.torax, [0, 0.215, 0])[1]; return [...POSES['pantorrilla-de-pie'].e(baja, k), ...r.manos.map((m) => cap([Math.sign(m[0]) * 0.14, y + 0.07, m[2]], m, 0.013, 3))]; } }
};
// A un brazo o una pierna solo se enciende el lado que trabaja: 1 = derecho, -1 = izquierdo. En zancadas y búlgaras trabajan las dos piernas.
const UN_LADO = `press-una-mancuerna extension-triceps-una-mano extension-cabeza-una-mano patada-triceps patada-polea remo-landmine remo-mancuerna remo-renegado remo-polea-una-mano press-landmine
  laterales-polea pajaros-polea rotacion-externa rotacion-interna curl-martillo-cruzado curl-polea-una-mano curl-predicador-mancuerna curl-concentrado pistol rumano-una-pierna curl-femoral-pie puente-una-pierna
  patada-gluteo-polea patada-gluteo-maquina patada-gluteo-suelo abduccion-polea aductor-polea pantorrilla-una-pierna subida-banco-barra subida-banco-mancuernas`.split(/\s+/);
for (const id of UN_LADO) arreglos[id] = { ...arreglos[id], lado: 1 };
arreglos['abduccion-suelo'] = { ...arreglos['abduccion-suelo'], lado: -1 };
export const DE_UN_LADO = [...UN_LADO, 'abduccion-suelo'];
