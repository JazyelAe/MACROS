// De una postura (cadera, inclinaciones, a dónde llegan manos y pies) a las matrices de cada hueso. Codos y rodillas se calculan solos.
import { L, CRUZAN } from './cuerpo.mjs';
export const V = {
  suma: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], resta: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], por: (a, k) => a.map((x) => x * k),
  punto: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cruz: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  largo: (a) => Math.hypot(...a), norma: (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, mezcla: (a, b, t) => a.map((x, i) => x + (b[i] - x) * t),
  perp: (a, eje) => { const k = V.punto(a, eje); return [a[0] - eje[0] * k, a[1] - eje[1] * k, a[2] - eje[2] * k]; }
};
const G = Math.PI / 180;
/** Marco con y a lo largo del hueso (hacia arriba) y z lo más cerca de `frente`. lado = 1 derecho, −1 izquierdo: x siempre hacia afuera. */
function marco(o, y, frente, lado = 1) {
  y = V.norma(y); let z = V.perp(frente, y); if (V.largo(z) < 1e-3) z = V.perp([0, 0, 1], y); if (V.largo(z) < 1e-3) z = V.perp([0, 1, 0], y); z = V.norma(z);
  const x = V.por(V.cruz(y, z), lado);
  return { o, x, y, z };
}
/** Inversa de un marco, en columnas (para GLSL). */
const inversa = ({ o, x, y, z }) => [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.punto(x, o), -V.punto(y, o), -V.punto(z, o), 1];
export const aMundo = (m, p) => V.suma(V.suma(V.suma(m.o, m.x, p[0]), m.y, p[1]), m.z, p[2]);

/** Articulación del medio entre a y b, doblada hacia `polo`. */
function doblar(a, b, l1, l2, polo) {
  let d = V.resta(b, a), l = V.largo(d); const max = l1 + l2 - 0.002, min = Math.abs(l1 - l2) + 0.02;
  if (l > max) { b = V.suma(a, d, max / l); l = max; } if (l < min) { b = V.suma(a, V.norma(d), min); l = min; }
  const u = V.norma(V.resta(b, a)); let p = V.perp(polo, u); if (V.largo(p) < 1e-3) p = V.perp([0, 0, 1], u); p = V.norma(p);
  const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
  return { medio: V.suma(V.suma(a, u, x), p, h), fin: b, polo: p };
}
/**
 * Postura: todo en metros, x a la derecha de la figura visto desde ella (afuera del brazo derecho), y arriba, z al frente.
 *  c: cadera · t: inclinación al frente (grados) del torso, o [cadera, pecho] · lad: inclinación lateral · giro: rotación sobre la espalda · gira: hacia dónde ve toda la figura
 *  cab: [arriba/abajo, lado] · mD, mI: manos (o función con { hombro }) · codoD, codoI: hacia dónde apunta el codo · pD, pI: tobillos · rodD, rodI: hacia dónde apunta la rodilla
 *  puntaD, puntaI: dirección de la punta del pie · agD, agI: eje de lo que agarra la mano · abre: manos abiertas
 */
let REPOSO = null;
export function armar(o) {
  const t = Array.isArray(o.t) ? o.t : [o.t ?? 0, o.t ?? 0], giro = (o.giro ?? 0) * G, lad = Array.isArray(o.lad) ? o.lad : [o.lad ?? 0, o.lad ?? 0], gira = (o.gira ?? 0) * G;
  // ejes del torso: sin inclinar, y arriba y z al frente
  const eje = (inc, la, gi) => {
    const a = inc * G, b = la * G; let y = [Math.sin(b), Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a)], z = [0, -Math.sin(a), Math.cos(a)];
    let x = V.norma(V.cruz(y, z)); z = V.norma(V.cruz(x, y));
    const cg = Math.cos(gi), sg = Math.sin(gi); const x2 = V.suma(V.por(x, cg), z, -sg), z2 = V.suma(V.por(z, cg), x, sg);
    const r = (v) => [v[0] * Math.cos(gira) + v[2] * Math.sin(gira), v[1], -v[0] * Math.sin(gira) + v[2] * Math.cos(gira)];
    return { x: r(x2), y: r(y), z: r(z2) };
  };
  const eP = eje(t[0], lad[0], (o.giroCadera ?? 0) * G), eM = eje((t[0] + t[1]) / 2, (lad[0] + lad[1]) / 2, giro / 2), eT = eje(t[1], lad[1], giro);
  const pelvis = { o: o.c, ...eP }, cint = V.suma(V.suma(o.c, eP.y, 0.060), eM.y, 0.065), cintura = { o: cint, ...eM }, torax = { o: V.suma(V.suma(cint, eM.y, 0.095), eT.y, 0.120), ...eT };
  const sube = o.enc ?? 0, enc = Array.isArray(sube) ? sube : [sube, sube], junta = o.junta ?? 0;   // encoger hombros · juntar escápulas (+) o adelantar (−)
  const hombro = (l) => aMundo(torax, [l * 0.182, 0.132 + enc[l > 0 ? 0 : 1], -0.006 - junta]), cadera = (l) => aMundo(pelvis, [l * 0.090, -0.012, 0.004]);
  const cab = Array.isArray(o.cab) ? o.cab : [o.cab ?? 0, 0], base = aMundo(torax, [0, 0.262, -0.006]);
  const ca = cab[0] * G, cb = cab[1] * G, yC = V.norma(V.suma(V.por(eT.y, Math.cos(ca)), eT.z, Math.sin(ca) * 1)), zC0 = V.norma(V.suma(V.por(eT.z, Math.cos(ca)), eT.y, -Math.sin(ca)));
  const zC = V.norma(V.suma(V.por(zC0, Math.cos(cb)), eT.x, Math.sin(cb))), cabeza = marco(V.suma(V.suma(base, yC, 0.110), zC0, 0.016), yC, zC);
  const f = (v, h, l) => (typeof v === 'function' ? v({ hombro: h, torax, lado: l }) : v), esp = (v) => v && (Array.isArray(v[0]) ? v.map(esp) : [-v[0], v[1], v[2]]);
  const r = { torax, cintura, pelvis, cabeza, manos: [], codos: [], tobillos: [], rodillas: [], hombros: [], caderas: [] }, lista = [torax, cintura, pelvis, cabeza];
  for (const l of [1, -1]) {
    const K = l > 0 ? 'D' : 'I', h = hombro(l), dato = (k) => o[k + K] ?? (l < 0 && typeof o[k + 'D'] !== 'function' ? esp(o[k + 'D']) : l < 0 && typeof o[k + 'D'] === 'function' ? (q) => { const v = o[k + 'D']({ ...q, hombro: esp(q.hombro), torax: { o: esp(q.torax.o), x: V.por(esp(q.torax.x), -1), y: esp(q.torax.y), z: esp(q.torax.z) }, lado: 1 }); return esp(v); } : null);
    const mano = f(dato('m'), h, l) || V.suma(h, [l * 0.05, -0.54, 0.02]), polo = f(dato('codo'), h, l) || [l * 0.35, -0.5, -0.8];
    const palma = (Array.isArray(o.abre) ? o.abre[l > 0 ? 0 : 1] : o.abre) ? 0.0 : 0.062;   // la mano agarra a 6 cm de la muñeca
    // la muñeca queda antes del agarre, en la línea del antebrazo
    let br = doblar(h, mano, L.brazo, L.ante + palma, polo); const porMano = l > 0 ? o.mD != null : o.brI == null && (o.mI != null || o.mD != null), fk = porMano ? null : f(dato('br'), h, l);   // una mano fijada en su lugar manda sobre la dirección del brazo
      // br: [dirección del brazo, dirección del antebrazo] en lugar de calcularlo desde la mano
    if (fk) { const co = V.suma(h, V.norma(fk[0]), L.brazo), fi = V.suma(co, V.norma(fk[1]), L.ante + palma); br = { medio: co, fin: fi, polo: V.norma(V.perp(V.resta(co, V.mezcla(h, fi, 0.5)), V.norma(V.resta(fi, h)))) }; }
    const dirA = V.norma(V.resta(br.fin, br.medio)), muneca = V.suma(br.fin, dirA, -palma);
    const brazo = marco(h, V.resta(h, br.medio), V.por(br.polo, -1), l), ante = marco(br.medio, V.resta(br.medio, muneca), V.por(br.polo, -1), l);
    // antebrazo: el lado interno del codo mira al hombro
    ante.z = V.norma(V.perp(V.resta(h, br.medio), ante.y)); if (V.largo(V.perp(V.resta(h, br.medio), ante.y)) < 0.03) ante.z = brazo.z; ante.x = V.por(V.cruz(ante.y, ante.z), l);
    const ag = V.norma(f(dato('ag'), h, l) || [1, 0, 0]), dm = f(dato('dedos'), h, l), yM = V.norma(dm ? V.por(dm, -1) : ante.y); let xM = V.perp(ag, yM); if (V.largo(xM) < 0.05) xM = V.perp([0, 0, 1], yM); xM = V.norma(xM);
    let zM = V.cruz(xM, yM); const pal = f(dato('palma'), h, l); if (pal && V.punto(zM, pal) < 0) { zM = V.por(zM, -1); } const manoM = { o: muneca, x: xM, y: yM, z: zM };
    if (V.punto(xM, [l, 0, 0]) * 1 < 0 && !pal) manoM.x = V.por(xM, -1);
    // el pulgar queda hacia adentro
    const cad = cadera(l), tob = dato('p'), rod = f(dato('rod'), h, l) || [l * 0.12, 0.1, 1]; const pi = doblar(cad, tob, L.muslo, L.pierna, rod);
    const muslo = marco(cad, V.resta(cad, pi.medio), pi.polo, l), pierna = marco(pi.medio, V.resta(pi.medio, pi.fin), pi.polo, l);
    const punta = V.norma(dato('punta') || [l * 0.16, 0, 1]); let yF = V.perp(V.resta(pi.medio, pi.fin), punta); if (V.largo(yF) < 0.08) yF = V.perp(pi.polo, punta); const sue = dato('suela'); const pie = { o: pi.fin, y: V.norma(sue ? V.perp(sue, punta) : V.perp(Math.abs(punta[1]) < 0.35 ? [0, 1, 0] : yF, punta)), z: punta }; pie.x = V.por(V.cruz(pie.y, pie.z), l);
    lista.push(brazo, ante, manoM, muslo, pierna, pie); (r.huesos ??= []).push({ brazo, ante, manoM, muslo, pierna, pie }); (r.flexion ??= []).push(Math.min(1, Math.acos(Math.max(-1, Math.min(1, V.punto(brazo.y, ante.y)))) / 2.4));
    r.hombros.push(h); r.caderas.push(cad); r.codos.push(br.medio); r.manos.push(V.suma(muneca, V.por(manoM.y, -1), 0.062)); r.palma ??= []; r.palma.push(V.suma(V.suma(muneca, manoM.y, -0.062), manoM.z, 0.014)); r.rodillas.push(pi.medio); r.tobillos.push(pi.fin); r.ag ??= []; r.ag.push(xM); r.munecas ??= []; r.munecas.push(muneca);
  }
  // músculos que cruzan: sus puntas en el mundo, más gruesos cuando se acortan
  const de = (hueso, i) => (hueso === 'escapula' ? { ...torax, o: V.suma(V.suma(torax.o, torax.y, enc[i]), torax.z, -junta) } : r.huesos[i][hueso] || { torax, cintura, pelvis }[hueso]), central = { escapula: 1, torax: 1, cintura: 1, pelvis: 1 };
  const pon = ([hueso, p], i) => aMundo(de(hueso, i), central[hueso] && i ? [-p[0], p[1], p[2]] : p), dir = ([hueso, p], i) => { const m = de(hueso, i), x = central[hueso] && i ? -p[0] : p[0]; return V.norma(V.suma(V.suma(V.por(m.x, x), m.y, p[1]), m.z, p[2])); };
  r.ma = []; r.mb = []; r.mn = []; r.largos = []; for (const grupo of ['torso', 'brazo']) for (const i of [0, 1]) for (const m of CRUZAN[grupo]) {
    const a = pon(m.A, i); let b = pon(m.B, i); if (m.en) b = V.mezcla(pon([m.A[0], m.en], i), b, m.w); const l = V.largo(V.resta(b, a)), n = r.largos.length, base = REPOSO?.[n] ?? l; r.largos.push(l);
    const eng = Math.min(1.22, Math.max(0.84, Math.sqrt(base / l))) * (m.flex ? 1 + m.flex * r.flexion[i] : 1); r.ma.push(...a, m.r * eng); r.mb.push(...b, m.e); r.mn.push(...(m.n ? dir(m.n, i) : [0, 0, 0]), m.s);
  }
  r.matrices = lista.flatMap(inversa);
  r.torso = [aMundo(torax, [0, 0.12, 0]), aMundo(pelvis, [0, -0.02, 0])];
  return r;
}
REPOSO = armar({ c: [0, 0.957, 0], pD: [0.11, 0.082, 0] }).largos;   // largo de cada músculo de pie y con los brazos abajo
