// Poses de los ejercicios más comunes, por grupo. Mismo formato que tools/poses.mjs.
import { cojin, caja, tubo, disco, eje, mancuerna, mancuernaP, barraLarga, cable, polea, torre, rieles, banco, piso, linea, suma } from './figura.mjs';
const U = 222, H = (dx, dy) => ({ hombro }) => [hombro[0] + dx, hombro[1] + dy];
const pie = (x, x2) => ({ p: [x, U], p2: [x2 ?? x + 8, U - 3] });
const de = (x, o = {}) => ({ c: [x, 136], t: 0, ...pie(x), ...o }), sen = (x, o = {}) => ({ c: [x, 178], t: 0, ...pie(x + 44), ...o });
const fr = (o = {}) => ({ frente: true, c: [128, 136], p: [143, U], p2: [113, U], m: [152, 142], m2: [104, 142], ...o });
const frs = (o = {}) => fr({ c: [128, 176], p: [152, U], p2: [104, U], ...o });
const V = () => '', P = (f) => f.mano;
/* Implementos: barra (B), mancuerna (M), barra en la espalda (BE), Smith en la mano (SM) o en la espalda (SE), polea (C). */
const e = (a, b, atras, delante) => ({ poses: [a, b], atras, delante });
const B = (a, b, eq = V, r = 20) => e(a, b, (f, k) => eq(f, k) + piso() + disco(P(f), r), (f) => eje(P(f)));
const M = (a, b, eq = V) => e(a, b, (f, k) => eq(f, k) + piso(), (f) => mancuernaP(P(f)));
const ML = (a, b, eq = V, g = [0, 0]) => e(a, b, (f, k) => eq(f, k) + piso(), (f, k) => mancuerna(P(f), g[k]));
const nuca = (f) => [f.hombro[0] - 6, f.hombro[1] - 3];
const BE = (a, b, eq = V) => e(a, b, (f, k) => eq(f, k) + piso() + disco(nuca(f)), (f) => eje(nuca(f)));
const SM = (a, b, x, eq = V) => e(a, b, (f, k) => rieles(x) + eq(f, k) + piso() + disco([x, f.mano[1]]), (f) => eje([x, f.mano[1]]));
const SE = (a, b, x, eq = V) => e(a, b, (f, k) => rieles(x) + eq(f, k) + piso() + disco([x, nuca(f)[1]]), (f) => eje([x, nuca(f)[1]]));
const C = (a, b, xy, eq = V, tx = xy[0] + 6) => e(a, b, (f, k) => eq(f, k) + torre(tx, Math.min(60, xy[1] - 12)) + piso(), (f) => polea(xy) + cable(xy, P(f)) + eje(P(f)));
/* De frente, con barra o mancuernas en las dos manos. */
const BF = (a, b, eq = V, r = 18) => e(a, b, (f) => eq(f) + piso(), (f) => barraLarga([26, f.mano[1]], [230, f.mano[1]], r));
const MF = (a, b, eq = V, g = null) => e(a, b, (f) => eq(f) + piso(), (f) => [f.mano, f.mano2].map((m) => (g === null ? mancuernaP(m) : mancuerna(m, g))).join(''));
const BA = (a, b, eq = V) => e(a, b, (f) => eq(f) + piso() + barraLarga([26, f.mano[1]], [230, f.mano[1]], 18));   // de espaldas
/* Bancos y asientos */
const silla = (x, g = 0) => tubo([x + 2, 200], [x + 2, 228]) + cojin(x + 2, 195, 42, 9) + (g === null ? '' : cojin(x - 18, 148, 9, 66, g));
const plano = { c: [142, 178], t: -90, p: [186, U] }, eqP = () => banco(112, 196, 120);
const incl = { c: [132, 184], t: -48, cab: 8, p: [182, U] }, eqI = () => tubo([96, 184], [96, 228]) + tubo([136, 206], [136, 228]) + tubo([96, 226], [136, 226], 2.2) + cojin(98, 179, 80, 9, 42) + cojin(136, 203, 36, 9);
const decl = { c: [128, 168], t: -110, cab: 10, p: [176, 200], p2: [180, 196] }, eqD = () => tubo([70, 208], [70, 228]) + tubo([140, 184], [140, 228]) + cojin(100, 194, 110, 9, -20) + cojin(182, 208, 12, 12);
const eqF = () => tubo([128, 199], [128, 228], 3) + cojin(128, 196, 48, 10) + cojin(128, 142, 40, 84);
const arriba = { frente: true, c: [128, 150], p: [150, U], p2: [106, U] }, eqA = () => cojin(128, 112, 42, 160);   // acostado, visto desde arriba
/* Pájaros: visto de frente con el torso inclinado hacia quien mira */
const paj = [{ frente: true, corto: 0.42, c: [128, 134], p: [146, U], p2: [110, U], m: [148, 168], m2: [108, 168] }, { frente: true, corto: 0.42, c: [128, 134], p: [146, U], p2: [110, U], m: [202, 98], m2: [54, 98] }];
const enc = [fr({ atras: true, m: [156, 146], m2: [100, 146] }), fr({ atras: true, enc: 10, m: [156, 135], m2: [100, 135] })];
/* Cuerpos repetidos */
const sq = { c: [118, 136], t: 4, m: H(12, 8), ...pie(114) }, sqb = { c: [92, 184], t: 30, cab: -20, m: H(14, 6), ...pie(114) };
const lun = { c: [118, 178], t: 2, p: [152, U], p2: [72, 212], pg2: 140 };
const pm = { c: [94, 172], t: 46, cab: -28, m: [134, 194], ...pie(116) };
const rum = { c: [88, 146], t: 74, cab: -26, m: [128, 188], ...pie(110) };
const inc62 = { c: [92, 146], t: 62, cab: -24, ...pie(112) };
const prensa = { c: [92, 196], t: -48, cab: 10, m: [96, 204] };
const eqPr = (f) => { const q = suma(f.pie, [8, -8]); return tubo([70, 226], [214, 82], 3) + tubo([40, 227], [214, 227], 2.4) + tubo([204, 92], [204, 227]) + cojin(60, 190, 78, 10, 42) + cojin(100, 213, 40, 9, -12) + disco(suma(q, [20, -20]), 18) + cojin(q[0], q[1], 10, 64, -45); };
const alta = (f) => tubo([108, 172], [108, 228], 3) + tubo([80, 227], [140, 227], 2.4) + cojin(110, 167, 62, 10) + cojin(78, 120, 9, 62, -10);
const subB = { c: [96, 140], t: 6, p: [134, 178], p2: [92, U] }, subF = { c: [134, 92], t: 0, p: [134, 178], p2: [116, 172] }, eqC = () => caja(110, 184, 62, 44);
const pron = { c: [122, 176], t: 90, cab: -14, m: [190, 204] }, eqPron = () => banco(136, 194, 124);
const talon = (o) => [{ c: [122, 128], t: 0, p: [122, 214], p2: [130, 211], pg: 76, ...o }, { c: [122, 117], t: 0, p: [122, 203], p2: [130, 200], pg: 136, ...o }];
const bl = () => caja(118, 216, 40, 12);
const senT = [{ c: [92, 176], t: 0, p: [136, 214], p2: [142, 211], pg: 74 }, { c: [92, 176], t: 0, p: [136, 206], p2: [142, 203], pg: 132 }];
const eqT = () => tubo([92, 198], [92, 228]) + cojin(92, 194, 42, 9) + caja(130, 218, 40, 10);
const colE = (o) => fr({ atras: true, pg: 165, pg2: 195, ...o }), barra = (y = 22) => tubo([30, y], [226, y], 2.8);
const domi = (x) => e(colE({ c: [128, 138], p: [138, 222], p2: [118, 222], m: [128 + x, 22], m2: [128 - x, 22] }), colE({ c: [128, 104], p: [138, 180], p2: [118, 180], m: [128 + x, 22], m2: [128 - x, 22], cd: 1, cd2: -1 }), () => barra());
const jal = (x) => e(frs({ atras: true, c: [128, 180], m: [128 + x, 68], m2: [128 - x, 68] }), frs({ atras: true, c: [128, 180], m: [128 + x, 100], m2: [128 - x, 100], cd: 1, cd2: -1 }), () => tubo([128, 14], [128, 100], 3) + tubo([128, 200], [128, 228], 3) + piso(),
  (f) => cojin(128, 199, 52, 10) + cable([128, 18], [128, f.mano[1]]) + polea([128, 18]) + tubo([f.mano2[0] - 14, f.mano[1]], [f.mano[0] + 14, f.mano[1]], 2.4));
const jalL = (x) => C({ c: [104, 176], t: -4, m: H(14, -56), ...pie(142) }, { c: [104, 176], t: -14, m: H(x, 0), ...pie(142) }, [122, 24], () => silla(102, null) + tubo([116, 18], [190, 18]) + cojin(140, 162, 22, 10), 190);
const press = [de(116, { m: H(16, 2) }), de(116, { m: H(4, -58) })];
const men = [fr({ m: [150, 140], m2: [106, 140] }), fr({ m: [154, 96], m2: [102, 96] })];
const curl = [de(116, { m: H(6, 58) }), de(116, { m: H(26, 9) })];
const pred = [{ c: [84, 178], t: 10, m: H(44, 38), ...pie(128) }, { c: [84, 178], t: 10, m: H(32, -8), ...pie(128) }];
const eqPd = (f) => silla(84, null) + tubo([124, 158], [124, 228], 3) + cojin(f.hombro[0] + 14, f.hombro[1] + 34, 58, 10, 42);
const tri = [de(100, { t: 10, m: H(28, 10), ...pie(98, 108) }), de(100, { t: 10, m: H(15, 56), ...pie(98, 108) })];
const eqTr = () => tubo([134, 18], [186, 18]);
const T1 = (a, b, extra = V) => e(a, b, () => eqTr() + torre(186) + piso(), (f) => polea([140, 26]) + cable([140, 32], f.mano) + extra(f));
const cab = [de(118, { m: H(-20, -16) }), de(118, { m: H(3, -58) })];
const fra = [{ ...plano, m: H(-22, -26) }, { ...plano, m: H(3, -58) }];
const flex = [{ c: [124, 180], t: 66, cab: -10, m: [178, U], p: [42, 216], p2: [46, 215], pg: 150 }, { c: [126, 204], t: 85, cab: -10, m: [172, U + 2], p: [42, 217], p2: [46, 216], pg: 150 }];
const crA = { c: [140, 214], t: -90, m: H(-6, -16), m2: H(-3, -17), cd: -1, ...pie(186) }, crB = { c: [140, 214], t: [-86, -54], cab: 8, m: H(-3, -17), m2: H(0, -18), cd: -1, ...pie(186) };

export const BASE = {
  /* Cuádriceps */
  'b-sentadilla-barra': BE(sq, sqb),
  'b-sentadilla-frontal': B(de(116, { m: H(17, 3) }), { c: [94, 184], t: 14, cab: -8, m: H(17, 3), ...pie(114) }),
  'b-sentadilla-hack': e({ c: [122, 134], t: -14, m: H(16, 10), p: [168, 206], p2: [174, 203], pg: 70 }, { c: [133, 176], t: -14, m: H(16, 10), p: [168, 206], p2: [174, 203], pg: 70 }, (f) => tubo([70, 22], [120, 222], 3) + tubo([60, 226], [210, 226], 3) + tubo([72, 30], [40, 226], 2.4) + cojin(f.hombro[0] - 11, f.hombro[1] + 34, 10, 76, -14), (f) => cojin(f.hombro[0] + 1, f.hombro[1] - 12, 24, 9, -14) + cojin(178, 216, 52, 8, -20)),
  'b-prensa-piernas': e({ ...prensa, p: [128, 160], p2: [133, 155], pg: -45 }, { ...prensa, p: [151, 137], p2: [156, 132], pg: -45 }, eqPr),
  'b-extension-cuadriceps': e({ c: [98, 150], t: -8, m: [112, 162], p: [136, 194], p2: [142, 192] }, { c: [98, 150], t: -8, m: [112, 162], p: [184, 148], p2: [186, 144], pg: 8 }, alta, (f, k) => tubo([140, 166], k ? [178, 158] : [146, 186], 2.4) + cojin(f.pie[0] + (k ? -3 : 9), f.pie[1] - (k ? 11 : 5), 13, 13)),
  'b-zancada-mancuernas': M(de(118, { m: H(2, 59) }), { ...lun, m: H(2, 59) }),
  'b-sentadilla-smith': SE(sq, sqb, 115),
  'b-hack-smith': SM(de(118, { t: 4, m: [106, 138] }), { c: [94, 182], t: 22, cab: -12, m: [104, 186], ...pie(116) }, 105),
  'b-sentadilla-mancuernas': M(de(116, { m: H(2, 59) }), { ...sqb, m: H(2, 58) }),
  'b-sentadilla-cajon': BE(sq, { ...sqb, c: [88, 180] }, () => caja(58, 194, 50, 34)),
  'b-sentadilla-overhead': B(de(116, { m: H(2, -56) }), { c: [94, 184], t: 18, cab: -8, m: H(-4, -56), ...pie(114) }),
  'b-sentadilla-zercher': e(de(116, { m: H(16, 2) }), { ...sqb, t: 22, m: H(16, 2) }, (f) => piso() + disco(suma(f.codo, [6, -6])), (f) => eje(suma(f.codo, [6, -6]))),
  'b-sentadilla-sissy': e({ c: [104, 136], t: 0, m: [146, 108], ...pie(104) }, { c: [106, 164], t: -26, cab: 12, m: [138, 120], p: [104, 212], p2: [111, 210], pg: 130 }, () => tubo([146, 70], [146, 228], 3) + piso()),
  'b-zancada-barra': BE({ ...sq, c: [74, 136], ...pie(72) }, lun.m ? lun : { ...lun, m: H(12, 8) }),
  'b-zancada-atras-barra': BE({ ...sq, c: [150, 136], ...pie(150) }, { ...lun, m: H(12, 8) }),
  'b-zancada-atras-mancuernas': M(de(150, { m: H(2, 59) }), { ...lun, m: H(2, 59) }),
  'b-subida-banco-barra': BE({ ...subB, m: H(12, 8) }, { ...subF, m: H(12, 8) }, eqC),
  'b-subida-banco-mancuernas': M({ ...subB, m: H(2, 59) }, { ...subF, m: H(2, 59) }, eqC),
  /* Isquiotibiales */
  'b-peso-muerto': B(pm, de(118, { m: H(9, 58) }), V, 28),
  'b-peso-muerto-rumano': B(de(118, { m: H(7, 58) }), rum),
  'b-rumano-mancuernas': M(de(118, { m: H(5, 58) }), rum),
  'b-peso-muerto-mancuernas': M({ ...pm, m: [132, 192] }, de(118, { m: H(4, 59) })),
  'b-peso-muerto-smith': SM({ ...pm, m: [130, 192] }, de(118, { m: [128, 140] }), 129),
  'b-buenos-dias': BE({ ...sq, m: H(10, 10) }, { ...rum, c: [86, 142], m: H(12, 12) }),
  'b-buenos-dias-smith': SE({ ...sq, c: [112, 136], m: H(10, 10), ...pie(108) }, { c: [68, 146], t: 66, cab: -22, m: H(12, 12), ...pie(92) }, 113),
  'b-curl-femoral-acostado': e({ ...pron, p: [35, 176], p2: [35, 172], pg: 200 }, { ...pron, p: [74, 134], p2: [78, 132], pg: 290 }, eqPron, (f, k) => tubo([78, 192], k ? [88, 142] : [44, 170], 2.4) + cojin(f.pie[0] + (k ? 11 : 2), f.pie[1] - (k ? 0 : 11), 13, 13)),
  'b-curl-femoral-sentado': e({ c: [98, 150], t: -10, m: [128, 138], p: [184, 150], p2: [186, 146], pg: 8 }, { c: [98, 150], t: -10, m: [128, 138], p: [126, 192], p2: [131, 191], pg: 70 }, alta, (f, k) => cojin(126, 132, 26, 10) + tubo([142, 166], k ? [118, 190] : [180, 162], 2.4) + cojin(f.pie[0] - (k ? 10 : 2), f.pie[1] + (k ? 0 : 11), 13, 13)),
  'b-curl-femoral-pie': e({ c: [112, 136], t: 18, cab: -8, m: [164, 112], ...pie(108, 120) }, { c: [112, 136], t: 18, cab: -8, m: [164, 112], p: [66, 176], p2: [120, U - 2], pg: 200, pg2: 90 }, () => tubo([172, 60], [172, 228], 3) + tubo([150, 112], [172, 112]) + piso(), (f, k) => cojin(130, 156, 10, 40) + tubo([134, 170], [172, 176], 2.4) + cojin(f.pie[0] - (k ? 1 : 10), f.pie[1] - (k ? 11 : 6), 13, 13)),
  /* Glúteo y aductor */
  'b-abduccion-cadera': e(frs({ m: [166, 178], m2: [90, 178], p: [142, U], p2: [114, U] }), frs({ m: [166, 178], m2: [90, 178], p: [186, U - 4], p2: [70, U - 4] }), eqF, (f) => cojin(f.rod[0] + 13, f.rod[1] + 2, 9, 28) + cojin(f.rod2[0] - 13, f.rod2[1] + 2, 9, 28)),
  'b-aductor-maquina': e(frs({ m: [166, 178], m2: [90, 178], p: [190, U - 4], p2: [66, U - 4] }), frs({ m: [166, 178], m2: [90, 178], p: [146, U], p2: [110, U] }), eqF, (f) => cojin(f.rod[0] - 13, f.rod[1] + 2, 9, 28) + cojin(f.rod2[0] + 13, f.rod2[1] + 2, 9, 28)),
  'b-aductor-polea': e(fr({ solo: true, t: -4, m: [170, 122], m2: [92, 130], p: [184, 200], p2: [112, U] }), fr({ solo: true, t: -2, m: [170, 122], m2: [92, 130], p: [120, 214], p2: [108, U] }), () => torre(228, 60) + piso(), (f) => polea([222, 212]) + cable([216, 212], suma(f.pie, [2, -4])) + linea([suma(f.pie, [-6, -6]), suma(f.pie, [6, -4])], 3.4)),
  'b-puente-gluteo': e({ c: [120, 214], t: -90, m: [122, 224], ...pie(160) }, { c: [122, 184], t: -116, cab: 30, m: [128, 224], ...pie(160) }, () => piso()),
  'b-patada-gluteo-polea': e({ c: [116, 136], t: 16, m: [164, 108], ...pie(116) }, { c: [116, 136], t: 28, cab: -14, m: [164, 108], p: [50, 192], p2: [122, U - 1], pg: 140, pg2: 90 }, () => torre(212, 40) + tubo([164, 108], [212, 108]) + piso(), (f) => polea([206, 212]) + cable([200, 212], f.pie) + linea([suma(f.pie, [-3, -7]), suma(f.pie, [4, 2])], 3.4)),
  'b-sentadilla-sumo-mancuerna': e(fr({ c: [128, 142], m: [133, 146], m2: [123, 146], p: [176, U], p2: [80, U] }), fr({ c: [128, 176], m: [133, 180], m2: [123, 180], p: [180, U], p2: [76, U] }), () => piso(), (f) => mancuerna([128, f.mano[1] + 12], 90)),
  'b-sentadilla-sumo-barra': e(fr({ c: [128, 142], m: H(50, 0), m2: H(-50, 0), cd: 1, cd2: -1, p: [176, U], p2: [80, U] }), fr({ c: [128, 176], m: H(50, 0), m2: H(-50, 0), cd: 1, cd2: -1, p: [180, U], p2: [76, U] }), (f) => piso() + barraLarga([22, f.hombro[1] - 2], [234, f.hombro[1] - 2], 20)),
  /* Pantorrilla */
  'b-pantorrilla-de-pie': e(...talon({ m: H(20, 4) }), (f) => bl() + torre(196) + tubo([124, f.hombro[1] - 14], [196, f.hombro[1] - 14]) + piso(), (f) => cojin(f.hombro[0] + 2, f.hombro[1] - 12, 26, 9)),
  'b-pantorrilla-barra': BE(...talon({ m: H(12, 8) }), bl),
  'b-pantorrilla-sentado': e(...senT.map((x) => ({ ...x, m: H(38, 36) })), (f) => eqT() + tubo([f.rod[0], f.rod[1] - 16], [196, f.rod[1] - 10]) + tubo([196, f.rod[1] - 10], [196, 228], 3) + disco([176, f.rod[1] - 13], 18) + piso(), (f) => cojin(f.rod[0] - 6, f.rod[1] - 14, 30, 10)),
  'b-pantorrilla-sentado-barra': e(...senT.map((x) => ({ ...x, m: ({ hombro }) => [hombro[0] + 28, hombro[1] + 38] })), (f) => eqT() + piso() + disco([f.rod[0] - 8, f.rod[1] - 14]), (f) => eje([f.rod[0] - 8, f.rod[1] - 14])),
  'b-pantorrilla-prensa': e({ ...prensa, p: [150, 138], p2: [155, 133], pg: -64 }, { ...prensa, p: [150, 138], p2: [155, 133], pg: -8 }, (f, k) => eqPr({ pie: k ? [159, 129] : [150, 138] })),
  'b-pantorrilla-burro': e({ c: [110, 130], t: 80, cab: -16, m: [172, 170], p: [108, 214], p2: [116, 211], pg: 76 }, { c: [110, 119], t: 76, cab: -16, m: [172, 170], p: [108, 203], p2: [116, 200], pg: 136 }, () => caja(100, 216, 40, 12) + banco(186, 178, 56) + piso()),
  /* Pecho */
  'b-press-banca': B({ ...plano, m: H(12, -16) }, { ...plano, m: H(4, -58) }, eqP),
  'b-press-agarre-abierto': B({ ...plano, m: H(8, -13) }, { ...plano, m: H(4, -52) }, eqP),
  'b-press-banca-smith': SM({ ...plano, m: [93, 162] }, { ...plano, m: [91, 120] }, 92, eqP),
  'b-press-banca-mancuernas': M({ ...plano, m: H(12, -14) }, { ...plano, m: H(4, -58) }, eqP),
  'b-press-una-mancuerna': M({ ...plano, m: H(12, -14), m2: [146, 172] }, { ...plano, m: H(4, -58), m2: [146, 172] }, eqP),
  'b-press-inclinado-barra': B({ ...incl, m: H(16, -12) }, { ...incl, m: H(10, -57) }, eqI),
  'b-press-inclinado-smith': SM({ ...incl, m: [104, 132] }, { ...incl, m: [102, 90] }, 103, eqI),
  'b-press-inclinado-mancuernas': M({ ...incl, m: H(16, -10) }, { ...incl, m: H(10, -57) }, eqI),
  'b-press-inclinado-neutro': ML({ ...incl, m: H(16, -10) }, { ...incl, m: H(10, -57) }, eqI),
  'b-press-declinado-barra': B({ ...decl, m: [84, 168] }, { ...decl, m: [82, 128] }, eqD),
  'b-press-declinado-mancuernas': M({ ...decl, m: [84, 168] }, { ...decl, m: [82, 128] }, eqD),
  'b-press-pecho-maquina': e(sen(92, { t: -4, m: H(20, 14) }), sen(92, { t: -4, m: H(57, 12) }), (f) => tubo([50, 40], [50, 228], 3) + silla(92, -4) + tubo([50, 50], f.mano, 2.4) + piso(), (f) => tubo(suma(f.mano, [0, -9]), suma(f.mano, [0, 9]), 2.4)),
  'b-press-declinado-maquina': e(sen(92, { t: -10, m: H(22, 22) }), sen(92, { t: -10, m: H(50, 34) }), (f) => tubo([44, 40], [44, 228], 3) + silla(90, -10) + tubo([44, 60], f.mano, 2.4) + piso(), (f) => tubo(suma(f.mano, [4, -8]), suma(f.mano, [-4, 8]), 2.4)),
  'b-aperturas-maquina': e(frs({ m: [202, 122], m2: [54, 122] }), frs({ m: [136, 112], m2: [120, 112], cd: -1, cd2: 1 }), () => tubo([128, 18], [128, 110], 4) + eqF() + piso(), (f) => [f.mano, f.mano2].map((m, i) => tubo([m[0], m[1] - 12], [m[0], m[1] + 10], 2.6) + cable([m[0], m[1] - 12], [128 + (i ? -8 : 8), 24])).join('')),
  'b-cruce-poleas': e(fr({ m: [198, 82], m2: [58, 82] }), fr({ m: [136, 138], m2: [120, 138] }), () => torre(232, 24) + torre(24, 24) + piso(), (f) => polea([226, 36]) + polea([30, 36]) + cable([224, 42], f.mano) + cable([32, 42], f.mano2) + eje(f.mano) + eje(f.mano2)),
  'b-fondos': e({ c: [112, 124], t: 4, m: [120, 122], p: [84, 196], p2: [90, 194], pg: 170 }, { c: [110, 156], t: 18, m: [120, 122], p: [82, 222], p2: [88, 220], pg: 170 }, () => tubo([150, 126], [150, 228], 3), () => tubo([90, 127], [166, 127], 3)),
  'b-flexiones': e(...flex, () => piso()),
  'b-flexiones-cerradas': e({ ...flex[0], m: [170, U] }, { ...flex[1], m: [158, U + 2] }, () => piso()),
  'b-flexiones-declinadas': e({ c: [118, 172], t: 80, cab: -10, m: [176, U], p: [36, 178], p2: [36, 175], pg: 160 }, { c: [118, 186], t: 97, cab: -10, m: [170, U + 2], p: [36, 178], p2: [36, 175], pg: 160 }, () => banco(38, 194, 52) + piso()),
  'b-aperturas-mancuernas': MF({ ...arriba, m: [208, 96], m2: [48, 96] }, { ...arriba, m: [137, 100], m2: [119, 100] }, eqA, 90),
  'b-aperturas-declinadas': MF({ ...arriba, c: [128, 156], m: [204, 114], m2: [52, 114] }, { ...arriba, c: [128, 156], m: [137, 114], m2: [119, 114] }, () => eqA() + cojin(150, 224, 16, 12) + cojin(106, 224, 16, 12), 90),
  'b-aperturas-inclinadas-mancuernas': MF(frs({ m: [202, 112], m2: [54, 112] }), frs({ m: [138, 98], m2: [118, 98] }), eqF, 90),
  'b-aperturas-banco-polea': e({ ...arriba, m: [198, 96], m2: [58, 96] }, { ...arriba, m: [137, 100], m2: [119, 100] }, eqA, (f) => polea([238, 104]) + polea([18, 104]) + cable([232, 104], f.mano) + cable([24, 104], f.mano2) + eje(f.mano) + eje(f.mano2)),
  'b-pullover-mancuerna': M({ ...plano, m: H(-57, -4) }, { ...plano, m: H(4, -58) }, eqP),
  'b-pullover-barra': B({ ...plano, m: H(-57, -4) }, { ...plano, m: H(4, -58) }, eqP),
  /* Espalda */
  'b-dominadas': domi(32), 'b-dominadas-abiertas': domi(48),
  'b-dominadas-neutras': e({ c: [118, 138], t: 0, m: [122, 22], p: [116, 222], pg: 140 }, { c: [112, 104], t: -8, m: [122, 22], p: [96, 180], pg: 150 }, () => tubo([70, 20], [180, 20], 2.8), (f) => eje(f.mano)),
  'b-jalon-pecho': jal(46), 'b-jalon-supino': jal(22), 'b-jalon-agarre-cerrado': jalL(24), 'b-jalon-neutro': jalL(20),
  'b-remo-barra': B({ ...inc62, m: [140, 176] }, { ...inc62, m: [124, 146] }),
  'b-remo-barra-supino': B({ ...inc62, t: 48, m: [136, 164] }, { ...inc62, t: 48, m: [116, 142] }),
  'b-remo-t': e({ ...inc62, m: [142, 174] }, { ...inc62, m: [126, 146] }, () => piso(), (f) => tubo([24, 224], suma(f.mano, [30, -2]), 2.4) + disco(suma(f.mano, [24, 0]), 19)),
  'b-remo-mancuerna': M({ c: [96, 146], t: 74, cab: -16, m: H(-2, 58), m2: [166, 188], p: [84, U], p2: [54, 186], pg2: 180 }, { c: [96, 146], t: 74, cab: -16, m: H(-20, 22), m2: [166, 188], p: [84, U], p2: [54, 186], pg2: 180 }, () => banco(110, 198, 130)),
  'b-remo-sentado-polea': C({ c: [80, 184], t: 12, m: H(56, 12), p: [156, 200], p2: [158, 196], pg: 10 }, { c: [80, 184], t: -6, m: H(20, 34), p: [156, 200], p2: [158, 196], pg: 10 }, [214, 146], () => cojin(82, 202, 70, 9) + tubo([82, 206], [82, 228]) + cojin(172, 196, 8, 38) + tubo([172, 212], [172, 228])),
  'b-pullover-polea': C(de(100, { t: 18, m: H(55, -18) }), de(100, { t: 12, m: H(14, 57) }), [210, 40]),
  'b-remo-invertido': e({ c: [128, 200], t: -78, cab: 6, m: [74, 132], p: [212, 216], p2: [212, 212], pg: 20 }, { c: [132, 184], t: -62, cab: 6, m: [74, 132], p: [212, 216], p2: [212, 212], pg: 20 }, () => tubo([44, 126], [44, 228], 3) + tubo([44, 130], [78, 130]) + piso(), (f) => eje([74, 130])),
  'b-hiperextension': e({ c: [116, 140], t: 150, cab: -10, m: [128, 178], cd: -1, p: [54, 200], p2: [57, 203], pg: 135 }, { c: [116, 140], t: 46, cab: -6, m: [152, 122], p: [54, 200], p2: [57, 203], pg: 135 }, () => tubo([120, 166], [120, 228], 3) + tubo([44, 226], [150, 226], 3) + tubo([60, 214], [72, 226]), () => cojin(122, 160, 40, 13, 45) + cojin(50, 190, 13, 13)),
  'b-extension-lumbar-balon': e({ c: [112, 164], t: 112, cab: -10, m: H(-4, -16), cd: 1, p: [42, 216], p2: [46, 215], pg: 140 }, { c: [112, 160], t: 66, cab: -10, m: H(-14, -10), cd: 1, p: [42, 216], p2: [46, 215], pg: 140 }, () => piso() + disco([120, 196], 33)),
  'b-superman': e({ c: [122, 214], t: 90, cab: -6, m: H(58, 2), p: [34, 216], p2: [34, 212], pg: 230 }, { c: [122, 214], t: [82, 70], cab: -8, m: H(54, -22), p: [38, 192], p2: [38, 188], pg: 250 }, () => piso()),
  /* Hombro */
  'b-press-militar': B(...press),
  'b-press-hombro-mancuernas': MF(frs({ m: [174, 92], m2: [82, 92], cd: 1, cd2: -1 }), frs({ m: [150, 64], m2: [106, 64], cd: 1, cd2: -1 }), eqF, 0),
  'b-press-hombro-maquina': e(sen(96, { t: -4, m: H(18, 0) }), sen(96, { t: -4, m: H(14, -56) }), (f) => tubo([50, 34], [50, 228], 3) + silla(96, -4) + tubo([50, 96], f.mano, 2.4) + piso(), (f) => tubo(suma(f.mano, [-8, 0]), suma(f.mano, [8, 0]), 2.4)),
  'b-elevaciones-laterales': MF(fr({ m: [154, 140], m2: [102, 140] }), fr({ m: [205, 84], m2: [51, 84] })),
  'b-remo-menton-barra': BF(...men),
  'b-remo-menton-mancuernas': MF(...men, V, 0),
  'b-remo-menton-smith': BF(...men, () => rieles(48) + rieles(208)),
  'b-remo-menton-polea': e(...men, () => piso(), (f) => polea([128, 222]) + cable([128, 216], [128, f.mano[1]]) + tubo([f.mano2[0] - 10, f.mano[1]], [f.mano[0] + 10, f.mano[1]], 2.6)),
  'b-frontal-mancuernas': M(de(112, { m: H(8, 58) }), de(112, { m: H(59, -3) })),
  'b-frontal-polea': C(de(118, { m: H(10, 57) }), de(118, { m: H(59, -3) }), [40, 212], V, 34),
  'b-pajaros-mancuernas': MF(...paj),
  'b-pajaros-cabeza-apoyada': e(...paj, () => piso(), (f) => mancuernaP(f.mano) + mancuernaP(f.mano2) + tubo([128, 142], [128, 228], 3) + cojin(128, 138, 50, 9)),
  'b-pajaros-polea': e({ ...paj[0], solo: true, m: [120, 164], m2: [100, 158] }, { ...paj[1], solo: true, m2: [100, 158] }, () => torre(30, 60) + piso(), (f) => polea([36, 212]) + cable([42, 211], f.mano) + eje(f.mano)),
  'b-pajaros-polea-sentado': e(frs({ atras: true, m: [140, 150], m2: [116, 150] }), frs({ atras: true, m: [202, 112], m2: [54, 112] }), () => torre(232, 60) + torre(24, 60) + tubo([128, 199], [128, 228], 3) + piso(), (f) => cojin(128, 199, 52, 10) + polea([226, 204]) + polea([30, 204]) + cable([30, 204], f.mano) + cable([226, 204], f.mano2) + eje(f.mano) + eje(f.mano2)),
  'b-remo-deltoide-barra': B({ ...inc62, t: 74, m: H(2, 58) }, { ...inc62, t: 74, m: H(6, 14), cd: 1 }),
  'b-rotacion-interna': e(fr({ solo: true, m: [180, 112], m2: [102, 134], cd: 1 }), fr({ solo: true, m: [126, 114], m2: [102, 134] }), () => torre(226, 40) + piso(), (f) => polea([220, 112]) + cable([214, 112], f.mano) + eje(f.mano)),
  /* Trapecio */
  'b-encogimientos': MF(...enc),
  'b-encogimientos-barra': BA(...enc),
  'b-encogimientos-smith': BA(...enc, () => rieles(48) + rieles(208)),
  'b-encogimientos-polea': e(...enc, (f) => piso() + polea([128, 222]) + cable([128, 216], [128, f.mano[1]]) + tubo([f.mano2[0] - 10, f.mano[1]], [f.mano[0] + 10, f.mano[1]], 2.6)),
  /* Bíceps y antebrazo */
  'b-curl-barra': B(...curl), 'b-curl-barra-z': B(...curl, V, 15), 'b-curl-mancuernas': M(...curl), 'b-curl-inverso': M(...curl),
  'b-curl-martillo': ML(...curl, V, [0, -50]), 'b-curl-zottman': ML(...curl, V, [90, 0]),
  'b-curl-arrastre': B(curl[0], de(116, { m: H(15, 24) })),
  'b-curl-polea': C(...curl, [206, 212]), 'b-curl-martillo-cuerda': e(...curl, () => torre(212, 60) + piso(), (f) => polea([206, 212]) + cable([200, 210], f.mano) + tubo(suma(f.mano, [-2, -8]), suma(f.mano, [3, 6]), 2)),
  'b-curl-polea-una-mano': C(...curl.map((x) => ({ ...x, m2: [126, 128] })), [206, 212]),
  'b-curl-martillo-cruzado': e(fr({ solo: true }), fr({ solo: true, m: [122, 94] }), () => piso(), (f, k) => mancuerna(f.mano, k ? -30 : 90) + mancuerna(f.mano2, 90)),
  'b-curl-polea-alta': e(fr({ m: [204, 82], m2: [52, 82] }), fr({ m: [166, 58], m2: [90, 58], cd: 1, cd2: -1 }), () => torre(236, 40) + torre(20, 40) + piso(), (f) => polea([230, 68]) + polea([26, 68]) + cable([224, 68], f.mano) + cable([32, 68], f.mano2) + eje(f.mano) + eje(f.mano2)),
  'b-curl-predicador': B(...pred, eqPd), 'b-curl-predicador-mancuerna': M(...pred.map((x) => ({ ...x, m2: [122, 160] })), eqPd),
  'b-curl-predicador-polea': C(...pred, [214, 212], eqPd),
  'b-curl-maquina': e(...pred, (f) => eqPd(f) + tubo([170, 40], [170, 228], 3) + tubo([170, 150], f.mano, 2.4) + piso(), (f) => tubo(suma(f.mano, [-5, -7]), suma(f.mano, [5, 7]), 2.4)),
  'b-curl-inclinado': M({ ...incl, m: H(0, 59) }, { ...incl, m: H(28, 24) }, eqI),
  'b-curl-concentrado': M({ c: [84, 178], t: 40, cab: -4, m: [122, 192], m2: [138, 176], ...pie(130) }, { c: [84, 178], t: 40, cab: -4, m: [146, 146], m2: [138, 176], ...pie(130) }, () => banco(76, 195, 60)),
  'b-curl-arana': B({ c: [92, 162], t: 44, cab: -8, m: H(2, 58), p: [58, 216], p2: [64, 214], pg: 110 }, { c: [92, 162], t: 44, cab: -8, m: H(26, 14), p: [58, 216], p2: [64, 214], pg: 110 }, () => tubo([128, 156], [140, 228], 3) + cojin(124, 155, 84, 9, -46), 16),
  /* Tríceps */
  'b-press-frances': B(...fra, eqP, 16), 'b-press-frances-mancuernas': M(...fra, eqP),
  'b-press-cerrado': B({ ...plano, m: H(20, -14) }, { ...plano, m: H(6, -58) }, eqP), 'b-press-cerrado-smith': SM({ ...plano, m: [102, 162] }, { ...plano, m: [98, 121] }, 100, eqP),
  'b-press-jm': B({ ...plano, m: H(-2, -26) }, { ...plano, m: H(4, -58) }, eqP), 'b-press-tate': ML({ ...plano, m: H(16, -26) }, { ...plano, m: H(4, -58) }, eqP, [90, 90]),
  'b-extension-triceps-polea': T1(...tri, (f) => eje(f.mano)), 'b-extension-triceps-supino': T1(...tri, (f) => eje(f.mano)),
  'b-extension-triceps-v': T1(...tri, (f) => tubo(suma(f.mano, [0, -5]), suma(f.mano, [6, 3]), 2.4)),
  'b-extension-triceps-cuerda': T1(...tri, (f) => tubo(suma(f.mano, [-1, -6]), suma(f.mano, [3, 9]), 2)),
  'b-extension-triceps-una-mano': T1(...tri.map((x) => ({ ...x, m2: [112, 128] })), (f) => eje(f.mano)),
  'b-extension-sobre-cabeza': M(...cab), 'b-extension-cabeza-una-mano': M(...cab.map((x) => ({ ...x, m2: [128, 126] }))), 'b-press-frances-pie': B(...cab, V, 16),
  'b-patada-triceps': M({ c: [94, 146], t: 70, cab: -16, m: H(-12, 26), m2: [164, 186], ...pie(84, 104) }, { c: [94, 146], t: 70, cab: -16, m: H(-57, 4), m2: [164, 186], ...pie(84, 104) }, () => banco(166, 196, 76)),
  'b-extension-triceps-maquina': e({ ...pred[0], t: 0, m: H(34, -10) }, { ...pred[0], t: 0, m: H(46, 36) }, (f) => silla(84, -2) + tubo([124, 158], [124, 228], 3) + cojin(f.hombro[0] + 14, f.hombro[1] + 34, 58, 10, 42) + tubo([174, 40], [174, 228], 3) + tubo([174, 140], f.mano, 2.4) + piso(), (f) => tubo(suma(f.mano, [-5, -7]), suma(f.mano, [5, 7]), 2.4)),
  'b-fondos-maquina': e(sen(96, { t: -2, m: H(20, 18) }), sen(96, { t: -2, m: H(20, 54) }), (f) => silla(96, -2) + tubo([56, 40], [56, 228], 3) + tubo([56, 150], f.mano, 2.4) + piso(), (f) => tubo(suma(f.mano, [-10, 0]), suma(f.mano, [10, 0]), 2.6)),
  'b-fondos-banco': e({ c: [116, 172], t: -2, m: [100, 172], p: [200, 218], p2: [202, 214], pg: 30 }, { c: [118, 204], t: -4, m: [100, 172], p: [200, 218], p2: [202, 214], pg: 30 }, () => banco(74, 182, 66) + piso()),
  /* Abdomen */
  'b-crunch-polea': C({ c: [88, 178], t: 12, m: H(14, -14), p: [48, 218], p2: [50, 214], pg: 180, cd: -1 }, { c: [88, 178], t: [40, 96], cab: 10, m: H(16, 2), p: [48, 218], p2: [50, 214], pg: 180, cd: -1 }, [170, 30], V, 180),
  'b-crunch': e(crA, crB, () => piso()),
  'b-crunch-cruzado': e(crA, { ...crB, c: [138, 214], p: [172, 172], p2: [192, U - 3], pg: 40, pg2: 90 }, () => piso()),
  'b-bicicleta': e({ ...crB, p: [226, 204], p2: [168, 172], pg: 40 }, { ...crB, p: [166, 172], p2: [226, 202], pg: 40 }, () => piso()),
  'b-crunch-inverso': e({ c: [132, 214], t: -90, m: [133, 221], ...pie(178) }, { c: [126, 200], t: [-112, -92], cab: 6, m: [129, 221], p: [128, 142], p2: [133, 142], pg: 0 }, () => piso()),
  'b-crunch-declinado': e({ ...decl, m: H(-4, -17), cd: -1 }, { ...decl, t: [-96, -58], m: H(-2, -17), cd: -1 }, () => eqD() + piso()),
  'b-crunch-balon': e({ c: [130, 170], t: -100, m: H(-4, -17), cd: -1, ...pie(176) }, { c: [130, 172], t: [-84, -48], m: H(-2, -17), cd: -1, ...pie(176) }, () => piso() + disco([106, 204], 25)),
  'b-piernas-acostado': e({ c: [128, 214], t: -90, m: [130, 221], p: [214, 214], p2: [214, 210], pg: 30 }, { c: [128, 214], t: -90, m: [130, 221], p: [148, 128], p2: [152, 129], pg: 20 }, () => piso()),
  'b-rollout-barra': B({ c: [84, 176], t: 56, cab: -8, m: [138, 206], p: [36, 214], p2: [38, 210], pg: 190 }, { c: [104, 190], t: 82, cab: -14, m: [210, 206], p: [36, 214], p2: [38, 210], pg: 190 }),
  'b-inclinacion-lateral': e(fr({ solo: true, m: H(6, 60), m2: [92, 130] }), fr({ solo: true, t: [8, 26], m: H(20, 60), m2: [98, 124] }), () => piso(), (f) => mancuernaP(f.mano)),
  'b-plancha-lateral': e({ frente: true, c: [130, 200], t: -75, m: [136, 184], m2: [40, 222], cd2: -1, p: [214, 214], p2: [214, 220], pg: 60, pg2: 70 }, { frente: true, c: [130, 192], t: -72, m: [132, 176], m2: [44, 224], cd2: -1, p: [214, 210], p2: [214, 219], pg: 60, pg2: 70 }, () => piso()),
  'b-encogimiento-balon': e({ c: [120, 174], t: 78, cab: -10, m: [174, U], p: [36, 180], p2: [38, 177], pg: 160 }, { c: [124, 158], t: 92, cab: -10, m: [178, U - 2], p: [98, 186], p2: [102, 184], pg: 150 }, (f) => piso() + disco([f.pie[0] + 2, 207], 21))
};

/* ---------- Músculo principal que se rellena ---------- */
const POR_GRUPO = { cuadriceps: ['cuadriceps', 'gluteo'], isquios: ['isquios', 'gluteo'], gluteo: ['gluteo'], pantorrilla: ['pantorrilla'], pecho: ['pecho', 'triceps'], espalda: ['dorsal'], hombro: ['deltoides'], trapecio: ['trapecio'], biceps: ['biceps'], triceps: ['triceps'], abdomen: ['abdomen'], antebrazo: ['antebrazo'], otro: ['cuadriceps', 'gluteo'] };
const CASOS = [
  [/extension-cuadriceps|sissy|pared$/, ['cuadriceps']], [/curl-femoral|nordico/, ['isquios']], [/buenos-dias/, ['isquios', 'gluteo', 'lumbar']], [/ghr/, ['isquios', 'gluteo']],
  [/aductor/, ['aductor']], [/zancada-lateral|sumo-mancuerna|sumo-barra/, ['aductor', 'cuadriceps']], [/peso-muerto-sumo/, ['aductor', 'cuadriceps']],
  [/pull-through|hiperextension-inversa|swing/, ['gluteo', 'isquios']],
  [/aperturas|cruce/, ['pecho']], [/pullover-(mancuerna|barra)/, ['pecho', 'dorsal']], [/flexiones-(pica|pino)/, ['deltoides', 'triceps']], [/flexiones-cerradas|press-cerrado/, ['triceps', 'pecho']],
  [/extension-lumbar|b-hiperextension$|superman/, ['lumbar', 'gluteo']], [/remo-(barra|t$|smith|landmine|maquina|sentado|alto|pecho|mancuerna|invertido|polea)/, ['dorsal', 'trapecio']], [/muscle-up/, ['dorsal', 'triceps']], [/colgarse/, ['antebrazo', 'dorsal']],
  [/remo-menton/, ['deltoides', 'trapecio']], [/press-(militar|hombro|landmine)|push-press/, ['deltoides', 'triceps']], [/face-pull/, ['deltoides', 'trapecio']],
  [/curl-martillo/, ['biceps', 'antebrazo']], [/lateral$|giro-ruso|rotacion-maquina|lenador|pallof|cruzado$|bicicleta|toque-talones/, ['abdomen', 'oblicuo']],
  [/granjero/, ['antebrazo', 'trapecio']], [/cargada|arranque/, ['cuadriceps', 'gluteo', 'trapecio']], [/thruster/, ['cuadriceps', 'deltoides']], [/turco/, ['deltoides', 'cuadriceps']], [/burpee/, ['cuadriceps', 'pecho']], [/azote/, ['abdomen', 'dorsal']], [/perro-pajaro/, ['lumbar', 'gluteo']], [/plancha-inversa/, ['gluteo', 'lumbar']]
];
export const musculos = (e) => (e.grupo === 'biceps' && /cruzado/.test(e.id) ? ['biceps', 'antebrazo'] : CASOS.find(([r]) => r.test(e.id))?.[1] || POR_GRUPO[e.grupo]);
