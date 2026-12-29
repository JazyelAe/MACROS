// Anatomía: cada músculo es un huso entre dos puntos, en las coordenadas de su hueso. x = hacia afuera, y = hacia arriba, z = al frente. Metros.
// [grupo, a, b, grosor, puntas, aplanado (normal y factor), suavizado]
export const HUESOS = ['torax', 'cintura', 'pelvis', 'cabeza', 'brazo', 'antebrazo', 'mano', 'muslo', 'pierna', 'pie'];   // desde 'brazo' hay dos: derecho e izquierdo
export const GRUPOS = ['piel', 'pecho', 'espalda', 'trapecio', 'hombro', 'biceps', 'triceps', 'antebrazo', 'abdomen', 'lumbar', 'gluteo', 'cuadriceps', 'isquios', 'aductor', 'pantorrilla', 'tibial', 'oblicuo', 'cuello'];
export const L = { brazo: 0.292, ante: 0.262, muslo: 0.445, pierna: 0.425, tobillo: 0.082 };

const M = (g, a, b, r, e = 0.3, plano = null, k = 0.012) => ({ g, a, b, r, e, plano, k });
/** Pares: se repiten en espejo (x → −x). */
export const MUSCULOS = {
  torax: [
    M('cuello', [0.052, 0.290, -0.020], [0.014, 0.176, 0.050], 0.0165, 0.62, null, 0.012),
    M('cuello', [0.030, 0.290, -0.050], [0.052, 0.205, -0.028], 0.0200, 0.75, null, 0.016),
    M('abdomen', [0.014, -0.040, 0.080], [0.046, -0.038, 0.074], 0.031, 0.85, [[0, 0, 1], 1.45], 0.011),   // el primer cuadro, que nace en las costillas, bajo el pecho
    // serrato
    M('oblicuo', [0.139, 0.012, 0.026], [0.108, -0.014, 0.066], 0.0145, 0.35, null, 0.020),
    M('oblicuo', [0.138, -0.028, 0.022], [0.104, -0.054, 0.062], 0.0150, 0.35, null, 0.020),
    M('oblicuo', [0.134, -0.068, 0.016], [0.100, -0.094, 0.057], 0.0150, 0.35, null, 0.020),
    M('oblicuo', [0.128, -0.106, 0.010], [0.096, -0.132, 0.052], 0.0145, 0.35, null, 0.020)
  ],
  cintura: [
    M('abdomen', [0.014, 0.122, 0.076], [0.050, 0.118, 0.066], 0.031, 0.85, [[0, 0, 1], 1.45], 0.011),
    M('abdomen', [0.014, 0.064, 0.079], [0.049, 0.062, 0.070], 0.031, 0.85, [[0, 0, 1], 1.45], 0.010),
    M('abdomen', [0.014, 0.006, 0.079], [0.046, 0.005, 0.070], 0.031, 0.85, [[0, 0, 1], 1.45], 0.010),
    M('abdomen', [0.024, -0.044, 0.077], [0.016, -0.140, 0.070], 0.031, 0.6, [[0, 0, 1], 1.4], 0.012),
    M('oblicuo', [0.126, 0.112, -0.004], [0.066, 0.018, 0.062], 0.030, 0.55, [[0.75, 0, 0.66], 1.5], 0.014),
    M('oblicuo', [0.126, 0.052, -0.010], [0.062, -0.048, 0.062], 0.031, 0.55, [[0.75, 0, 0.66], 1.5], 0.014),
    M('oblicuo', [0.122, -0.010, -0.014], [0.060, -0.108, 0.056], 0.032, 0.6, [[0.75, 0, 0.66], 1.5], 0.014),
    M('oblicuo', [0.112, 0.020, -0.034], [0.112, -0.110, -0.010], 0.034, 0.6, [[1, 0, 0], 1.4], 0.016),
    M('lumbar', [0.030, 0.170, -0.078], [0.028, -0.125, -0.070], 0.029, 0.6, null, 0.009)
  ],
  pelvis: [],
  brazo: [],
  antebrazo: [
    M('antebrazo', [0.020, 0.050, 0.014], [0.014, -0.165, 0.014], 0.0255, 0.40, null, 0.008),
    M('antebrazo', [0.026, 0.004, -0.008], [0.008, -0.205, -0.006], 0.0270, 0.36, null, 0.007),
    M('antebrazo', [-0.022, 0.006, 0.010], [-0.006, -0.200, 0.008], 0.0300, 0.36, null, 0.007),
    M('antebrazo', [-0.012, -0.004, -0.016], [-0.004, -0.210, -0.008], 0.0250, 0.40, null, 0.007),
    M('antebrazo', [0.000, -0.030, 0.020], [0.002, -0.190, 0.012], 0.0230, 0.42, null, 0.007)
  ],
  muslo: [
    M('cuadriceps', [0.012, -0.012, 0.056], [0.004, -0.404, 0.046], 0.0345, 0.26, null, 0.004),
    M('cuadriceps', [0.056, -0.050, 0.012], [0.034, -0.420, 0.024], 0.0470, 0.26, null, 0.004),
    M('cuadriceps', [-0.018, -0.215, 0.044], [-0.026, -0.438, 0.034], 0.0390, 0.44, null, 0.004),
    M('cuadriceps', [0.046, 0.006, 0.040], [0.006, -0.095, 0.066], 0.0150, 0.80, null, 0.004),
    M('cuadriceps', [0.006, -0.095, 0.066], [-0.044, -0.235, 0.046], 0.0150, 0.95, null, 0.004),
    M('cuadriceps', [-0.044, -0.235, 0.046], [-0.058, -0.425, 0.004], 0.0150, 0.75, null, 0.004),
    M('aductor', [-0.036, -0.004, 0.022], [-0.026, -0.240, 0.020], 0.0420, 0.50, null, 0.010),
    M('aductor', [-0.052, -0.020, -0.012], [-0.048, -0.400, -0.010], 0.0290, 0.55, null, 0.010),
    M('isquios', [0.016, -0.050, -0.046], [0.042, -0.440, -0.018], 0.0410, 0.30, null, 0.006),
    M('isquios', [-0.014, -0.050, -0.050], [-0.034, -0.440, -0.022], 0.0370, 0.30, null, 0.006),
    M('isquios', [-0.036, -0.170, -0.034], [-0.042, -0.430, -0.012], 0.0290, 0.42, null, 0.007)
  ],
  pierna: [
    M('pantorrilla', [-0.024, 0.012, -0.020], [-0.013, -0.232, -0.030], 0.0410, 0.30, null, 0.006),
    M('pantorrilla', [0.022, 0.012, -0.020], [0.013, -0.206, -0.030], 0.0375, 0.30, null, 0.006),
    M('pantorrilla', [0.027, -0.120, -0.010], [0.008, -0.350, -0.020], 0.0265, 0.38, null, 0.007),
    M('pantorrilla', [-0.029, -0.130, -0.006], [-0.008, -0.355, -0.018], 0.0255, 0.38, null, 0.007),
    M('tibial', [0.018, -0.026, 0.020], [-0.002, -0.345, 0.020], 0.0265, 0.34, null, 0.007),
    M('tibial', [0.034, -0.030, 0.002], [0.022, -0.345, -0.004], 0.0215, 0.38, null, 0.007)
  ]
};

/** Músculos que cruzan una articulación: cada punta va en su propio hueso, así se estiran, giran y engruesan con el movimiento.
 *  A y B: 'hueso' + punto; 'escapula' es el tórax con el hombro encogido o junto. w: mezcla entre la punta en el primer hueso y la del segundo. */
const D = (g, A, B, r, e, n = null, s = 1, k = 0.012, mas = {}) => ({ g, A, B, r, e, n, s, k, ...mas });
export const CRUZAN = {
  torso: [
    D('pecho', ['torax', [0.030, 0.116, 0.082]], ['brazo', [0.006, -0.066, 0.024]], 0.044, 0.34, ['torax', [0.25, 0.25, 0.94]], 1.45, 0.020, { w: 0.62, en: [0.166, 0.088, 0.044] }),
    D('pecho', ['torax', [0.018, 0.066, 0.089]], ['brazo', [0.002, -0.078, 0.024]], 0.055, 0.50, ['torax', [0.28, 0, 0.96]], 1.50, 0.018, { w: 0.58, en: [0.158, 0.062, 0.052] }),
    D('pecho', ['torax', [0.032, 0.020, 0.088]], ['brazo', [-0.004, -0.082, 0.020]], 0.045, 0.42, ['torax', [0.28, -0.2, 0.94]], 1.40, 0.013, { w: 0.52, en: [0.146, 0.046, 0.056] }),
    D('espalda', ['torax', [0.046, -0.215, -0.060]], ['brazo', [-0.014, -0.070, -0.004]], 0.055, 0.34, ['torax', [0.62, 0, -0.78]], 1.55, 0.013, { w: 0.80, en: [0.150, 0.050, -0.040] }),
    D('espalda', ['torax', [0.108, -0.170, -0.010]], ['brazo', [-0.014, -0.058, 0.000]], 0.037, 0.32, ['torax', [0.95, 0, -0.3]], 1.40, 0.013),
    D('espalda', ['torax', [0.020, -0.105, -0.090]], ['brazo', [-0.014, -0.064, -0.010]], 0.043, 0.34, ['torax', [0.40, 0, -0.92]], 1.60, 0.012, { w: 0.78, en: [0.140, 0.030, -0.060] }),
    D('espalda', ['torax', [0.066, 0.088, -0.092]], ['brazo', [0.000, -0.012, -0.022]], 0.0270, 0.30, ['torax', [0.25, 0, -0.97]], 1.35, 0.008),
    D('espalda', ['torax', [0.068, 0.040, -0.096]], ['brazo', [-0.004, -0.028, -0.022]], 0.0290, 0.30, ['torax', [0.30, 0, -0.95]], 1.35, 0.008),
    D('espalda', ['torax', [0.090, -0.014, -0.086]], ['brazo', [-0.010, -0.060, -0.014]], 0.0300, 0.42, ['torax', [0.35, 0, -0.93]], 1.30, 0.008),
    D('trapecio', ['torax', [0.020, 0.268, -0.036]], ['escapula', [0.158, 0.160, -0.030]], 0.036, 0.55, null, 1, 0.018),
    D('trapecio', ['torax', [0.014, 0.188, -0.082]], ['escapula', [0.138, 0.142, -0.062]], 0.033, 0.60, ['torax', [0.2, 0.3, -0.93]], 1.35, 0.010),
    D('trapecio', ['torax', [0.012, 0.128, -0.096]], ['escapula', [0.112, 0.118, -0.080]], 0.027, 0.70, ['torax', [0.1, 0, -1]], 1.45, 0.010),
    D('trapecio', ['torax', [0.012, -0.120, -0.092]], ['escapula', [0.088, 0.100, -0.090]], 0.0310, 0.34, ['torax', [0.1, 0, -1]], 1.60, 0.009),
    D('trapecio', ['torax', [0.004, -0.150, -0.090]], ['torax', [0.022, 0.110, -0.097]], 0.0300, 0.26, ['torax', [0, 0, -1]], 1.60, 0.010),
    D('gluteo', ['pelvis', [0.036, 0.078, -0.060]], ['muslo', [0.050, -0.052, -0.022]], 0.054, 0.66, null, 1, 0.016, { w: 0.55, en: [0.128, -0.030, -0.036] }),
    D('gluteo', ['pelvis', [0.030, 0.030, -0.074]], ['muslo', [0.036, -0.092, -0.034]], 0.060, 0.70, null, 1, 0.014, { w: 0.55, en: [0.116, -0.074, -0.044] }),
    D('gluteo', ['pelvis', [0.032, -0.024, -0.070]], ['muslo', [0.018, -0.112, -0.040]], 0.050, 0.72, null, 1, 0.014, { w: 0.55, en: [0.098, -0.106, -0.046] }),
    D('gluteo', ['pelvis', [0.106, 0.086, -0.014]], ['muslo', [0.046, -0.026, -0.002]], 0.040, 0.60, null, 1, 0.016),
    D('gluteo', ['pelvis', [0.112, 0.066, 0.030]], ['muslo', [0.054, -0.130, 0.012]], 0.023, 0.50, null, 1, 0.012)
  ],
  brazo: [
    D('hombro', ['escapula', [0.172, 0.166, -0.006]], ['brazo', [0.021, -0.144, 0.000]], 0.050, 0.38, null, 1, 0.009),
    D('hombro', ['escapula', [0.142, 0.160, 0.028]], ['brazo', [0.012, -0.130, 0.015]], 0.042, 0.42, null, 1, 0.006),
    D('hombro', ['escapula', [0.142, 0.154, -0.048]], ['brazo', [0.012, -0.130, -0.013]], 0.041, 0.42, null, 1, 0.006),
    D('biceps', ['brazo', [-0.004, -0.070, 0.020]], ['brazo', [-0.004, -0.284, 0.014]], 0.0395, 0.28, null, 1, 0.006, { flex: 0.20 }),
    D('biceps', ['brazo', [0.020, -0.140, 0.008]], ['brazo', [0.013, -0.288, 0.010]], 0.0275, 0.40, null, 1, 0.007),
    D('triceps', ['brazo', [-0.018, -0.040, -0.020]], ['brazo', [-0.008, -0.250, -0.022]], 0.0395, 0.32, null, 1, 0.006, { flex: -0.10 }),
    D('triceps', ['brazo', [0.023, -0.066, -0.014]], ['brazo', [0.010, -0.232, -0.022]], 0.0345, 0.32, null, 1, 0.006, { flex: -0.10 }),
    D('triceps', ['brazo', [-0.014, -0.170, -0.004]], ['brazo', [-0.004, -0.280, -0.014]], 0.0255, 0.42, null, 1, 0.007)
  ]
};
const NG = CRUZAN.torso.filter((m) => m.g === 'gluteo').length;   // los del glúteo van al final: se suman a la cadera
export const NT = CRUZAN.torso.length, NB = CRUZAN.brazo.length;

const f = (v) => { const s = (Math.round(v * 1e5) / 1e5).toString(); return /[.e]/.test(s) ? s : s + '.0'; };
const v3 = (a) => `vec3(${a.map(f).join(',')})`;
let cuenta = 0;   // 97 × 0.004 < 0.4: al redondear sigue siendo su grupo
/** GLSL de los músculos de un hueso: q ya viene en sus coordenadas, con x en valor absoluto si el hueso está al centro. */
function codigo(hueso, modo) {
  return MUSCULOS[hueso].map((m, i) => {
    const args = `q,${v3(m.a)},${v3(m.b)},${f(m.r)},${f(m.e)},${m.plano ? v3(norma(m.plano[0])) : 'vec3(0.0)'},${f(m.plano?.[1] ?? 1)}`;
    if (modo === 'dist') return `d=smin(d,huso(${args}),${f(m.k)});`;
    return `cerca(huso(${args}),${f(GRUPOS.indexOf(m.g) + (++cuenta % 97) * 0.004)},q,${v3(m.a)},${v3(m.b)});`;
  }).join('\n    ');
}
const cruzan = (grupo, desde, modo) => CRUZAN[grupo].map((m, i) => modo === 'dist' ? `d=smin(d,husoU(p,${desde}+${i}),${f(m.k)});` : `cerca(husoU(p,${desde}+${i}),${f(GRUPOS.indexOf(m.g) + (++cuenta % 97) * 0.004)},p,uMa[${desde}+${i}].xyz,uMb[${desde}+${i}].xyz);`).join('\n    ');
const norma = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };

export const GLSL_CUERPO = `
uniform mat4 uH[16];              // de mundo a hueso: torax, cintura, pelvis, cabeza, y luego [brazo,antebrazo,mano,muslo,pierna,pie] derecho e izquierdo
uniform float uAbre[2];           // mano: 0 puño, 1 abierta
uniform int uParte;                 // 0 = cuerpo completo; 1 = sin brazos; 2 = solo brazos (para trazar la carga)
uniform float uRopa;              // 1 = short y tenis; 0 = maniquí liso
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.0)/k; return min(a,b)-h*h*k*0.25; }
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.0)/k; return max(a,b)+h*h*k*0.25; }   // no con −smin(−a,−b): el controlador de Intel lo compila mal
float elip(vec3 p,vec3 c,vec3 r){ p-=c; float k0=length(p/r),k1=length(p/(r*r)); return k0*(k0-1.0)/max(k1,1e-4); }
float cono(vec3 p,vec3 a,vec3 b,float r1,float r2){ vec3 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.0,1.0); return length(p-a-d*t)-mix(r1,r2,t); }
float caja(vec3 p,vec3 h,float r){ vec3 q=abs(p)-h+r; return length(max(q,0.0))+min(max(q.x,max(q.y,q.z)),0.0)-r; }
/* Huso: grueso en medio y delgado en las puntas; aplanado a lo largo de n. */
float huso(vec3 p,vec3 a,vec3 b,float r,float e,vec3 n,float s){
  vec3 d=b-a,m=(a+b)*0.5; p+=n*dot(p-m,n)*(s-1.0);
  float t=clamp(dot(p-a,d)/dot(d,d),0.0,1.0),g=r*mix(e,1.0,sqrt(max(4.0*t*(1.0-t),0.0)));
  return (length(p-a-d*t)-g)/s;
}
uniform vec4 uMa[${2 * (CRUZAN.torso.length + CRUZAN.brazo.length)}],uMb[${2 * (CRUZAN.torso.length + CRUZAN.brazo.length)}],uMn[${2 * (CRUZAN.torso.length + CRUZAN.brazo.length)}];   // músculos que cruzan: torso derecho, torso izquierdo, brazo derecho, brazo izquierdo
float husoU(vec3 p,int i){ vec4 A=uMa[i],B=uMb[i],N=uMn[i]; return huso(p,A.xyz,B.xyz,A.w,B.w,N.xyz,N.w); }
vec3 aH(int i,vec3 p){ return (uH[i]*vec4(p,1.0)).xyz; }

float dTorax(vec3 q){ q.x=abs(q.x);
    float d=elip(q,vec3(0.0,-0.005,-0.004),vec3(0.150,0.200,0.102));
    d=smin(d,cono(q,vec3(0.0,0.142,0.004),vec3(0.165,0.142,-0.010),0.046,0.040),0.05);
    d=smin(d,cono(q,vec3(0.0,0.15,-0.022),vec3(0.0,0.275,-0.004),0.062,0.055),0.03);
    d=smin(d,cono(q,vec3(0.050,0.285,-0.022),vec3(0.014,0.168,0.050),0.013,0.012),0.018);
    ${codigo('torax', 'dist')}
    d=smin(d,cono(q,vec3(0.012,0.158,0.066),vec3(0.150,0.166,0.016),0.010,0.012),0.016);
    return d; }
float dCintura(vec3 q){ q.x=abs(q.x);
    float d=elip(q,vec3(0.0,0.0,0.0),vec3(0.118,0.200,0.080));
    ${codigo('cintura', 'dist')}
    return d; }
float dPelvis(vec3 q){ q.x=abs(q.x);
    float d=elip(q,vec3(0.0,0.025,0.002),vec3(0.142,0.108,0.092));
    ${codigo('pelvis', 'dist')}
    return d; }
float dCabeza(vec3 q){ vec3 w=q; q.x=abs(q.x);
    float d=elip(q,vec3(0.0,0.030,-0.010),vec3(0.0745,0.092,0.093));
    d=smin(d,elip(q,vec3(0.0,-0.036,0.018),vec3(0.057,0.074,0.066)),0.045);
    d=smin(d,elip(q,vec3(0.036,-0.024,0.050),vec3(0.027,0.022,0.022)),0.030);
    d=smin(d,elip(q,vec3(0.0,-0.058,0.052),vec3(0.036,0.034,0.026)),0.026);
    d=smin(d,cono(q,vec3(0.050,-0.052,0.004),vec3(0.014,-0.094,0.060),0.018,0.017),0.024);
    d=smin(d,elip(q,vec3(0.0,-0.094,0.062),vec3(0.019,0.016,0.016)),0.016);
    d=smin(d,cono(q,vec3(0.010,0.018,0.078),vec3(0.046,0.018,0.062),0.0095,0.0085),0.014);
    d=smax(d,-elip(q,vec3(0.030,-0.004,0.094),vec3(0.021,0.013,0.018)),0.016);
    d=smin(d,elip(q,vec3(0.030,-0.004,0.0695),vec3(0.0135,0.0100,0.0110)),0.006);
    d=smin(d,cono(q,vec3(0.0,0.008,0.082),vec3(0.0,-0.030,0.101),0.0065,0.0095),0.010);
    d=smin(d,elip(q,vec3(0.0095,-0.032,0.088),vec3(0.0070,0.0060,0.0090)),0.007);
    d=smin(d,elip(q,vec3(0.0,-0.0570,0.0765),vec3(0.0190,0.0046,0.0080)),0.005);
    d=smin(d,elip(q,vec3(0.0,-0.0665,0.0750),vec3(0.0165,0.0052,0.0080)),0.005);
    d=smin(d,elip(q,vec3(0.076,-0.010,-0.008),vec3(0.008,0.029,0.018)),0.006);
    return d; }
float dPelo(vec3 q){ q.x=abs(q.x);
    float d=elip(q,vec3(0.0,0.040,-0.013),vec3(0.0795,0.0985,0.0970)),s=(q.z-0.017)/0.012;
    float linea=mix(-0.054,0.066,smoothstep(-0.082,0.056,q.z))-0.040*exp(-s*s)*smoothstep(0.030,0.060,q.x);
    return smax(d,linea-q.y,0.007); }
float dBrazo(vec3 q,vec3 p,int o){
    float d=cono(q,vec3(0.0,0.0,0.0),vec3(0.0,-0.290,0.0),0.040,0.033);
    ${cruzan('brazo', 'o', 'dist')}
    return d; }
float dAntebrazo(vec3 q){
    float d=cono(q,vec3(0.0),vec3(0.0,-0.262,0.0),0.035,0.0235);
    d=smin(d,length(q-vec3(0.0,0.004,-0.020))-0.024,0.014);
    ${codigo('antebrazo', 'dist')}
    return d; }
/* Mano: el eje x es lo que se agarra. Puño: palma y cuatro dedos en anillo; abierta: palma y dedos estirados. */
float dMano(vec3 q,float ab){
    float d=cono(q,vec3(0.0,0.012,0.0),vec3(0.0,-0.020,0.0),0.0235,0.026);
    if(ab<0.5){
      d=smin(d,caja(q-vec3(0.0,-0.046,-0.010),vec3(0.041,0.036,0.016),0.014),0.014);
      vec2 c=q.yz-vec2(-0.062,0.014); float x=clamp(floor((q.x+0.040)/0.020),0.0,3.0)*0.020-0.030;
      float anillo=length(vec2(length(c)-0.0235,q.x-x))-0.0108; d=smin(d,anillo,0.006);
      d=smin(d,cono(q,vec3(-0.036,-0.030,0.004),vec3(-0.010,-0.050,0.042),0.0145,0.0105),0.008);
    } else {
      d=smin(d,caja(q-vec3(0.0,-0.052,0.0),vec3(0.042,0.044,0.013),0.012),0.012);
      float x=clamp(floor((q.x+0.042)/0.021),0.0,3.0)*0.021-0.0315,l=0.158-abs(x-0.006)*0.45;
      d=smin(d,cono(q,vec3(x,-0.088,0.0),vec3(x*1.12,-l,0.006),0.0105,0.0085),0.005);
      d=smin(d,cono(q,vec3(-0.034,-0.030,0.004),vec3(-0.074,-0.086,0.014),0.0135,0.0095),0.010);
    }
    return d; }
float dMuslo(vec3 q){
    float d=cono(q,vec3(0.0),vec3(0.0,-0.445,0.0),0.074,0.044);
    ${codigo('muslo', 'dist')}
    d=smin(d,elip(q,vec3(0.0,-0.440,0.034),vec3(0.031,0.036,0.018)),0.010);
    return d; }
float dPierna(vec3 q){
    float d=cono(q,vec3(0.0),vec3(0.0,-0.425,0.0),0.047,0.031);
    ${codigo('pierna', 'dist')}
    d=smin(d,cono(q,vec3(0.0,-0.300,-0.024),vec3(0.0,-0.420,-0.028),0.014,0.013),0.014);
    d=smin(d,cono(q,vec3(-0.021,-0.418,0.002),vec3(0.021,-0.424,-0.004),0.016,0.015),0.012);
    return d; }
/* Tenis: origen en el tobillo, z hacia la punta. */
float dHuella(vec2 q){ float t=clamp((q.y+0.044)/0.170,0.0,1.0); q.x-=0.004*sin(t*3.1416); return length(q-vec2(0.0,-0.044+0.170*t))-mix(0.0345,0.0405,smoothstep(0.0,0.75,t))+0.010*smoothstep(0.78,1.0,t); }
float dSuela(vec3 q){ vec2 w=vec2(dHuella(q.xz)-0.0015+0.006,abs(q.y+0.0690)-0.0130+0.006); return min(max(w.x,w.y),0.0)+length(max(w,0.0))-0.006; }
float dPie(vec3 q){
    float d=elip(q,vec3(0.0,-0.046,0.092),vec3(0.041,0.036,0.082));
    d=smin(d,cono(q,vec3(0.0,-0.004,-0.004),vec3(0.0,-0.040,0.070),0.040,0.030),0.040);
    d=smin(d,cono(q,vec3(0.0,0.014,-0.008),vec3(0.0,-0.034,-0.030),0.041,0.040),0.026);
    d=smax(d,-(q.y+0.066),0.008);
    return min(d,dSuela(q)); }

/* Pelvis con los glúteos, que van de la cadera al muslo. */
float cadera_(vec3 p,vec3 v,int o){ float d=dPelvis(v);
    ${cruzan('torso', 'o', 'dist').split('\n').slice(NT - NG).join('\n')}
    return d; }
float gLejos=0.0;   // cuánto más lejos se mide de verdad (para la sombra del piso)
/* Distancia al cuerpo completo. Cada parte se descarta de lejos con una cápsula. */
float cuerpo(vec3 p){
  vec3 t=aH(0,p),c=aH(1,p),v=aH(2,p),k=aH(3,p);
  float d=1e3;
  float bt=cono(p,uTorso[0].xyz,uTorso[1].xyz,0.27,0.27);
  if(bt<0.05+gLejos){
    int o=t.x>0.0?0:${NT}; d=smin(dTorax(t),dCintura(c),0.030);
    ${cruzan('torso', 'o', 'dist').split('\n').slice(0, NT - NG).join('\n')}
    float pe=cadera_(p,v,o); d=smin(d,pe,0.030);
    if(uRopa>0.5) d=min(d,smax(pe-0.012,v.y-0.070+0.02*v.z,0.008));
  } else d=bt+0.03;
  float bk=length(k)-0.16; d=min(d,bk<0.04+gLejos?min(dCabeza(k),dPelo(k)):bk+0.02);
  if(uParte==2) d=1e3;
  for(int s=0;s<2;s++){ int j=4+s*6;
    if(uParte!=1){ vec3 a=aH(j,p); float ba=cono(a,vec3(0.0,0.03,0.0),vec3(0.0,-0.30,0.0),0.10,0.08);
    if(ba<0.05+gLejos){ float e=dBrazo(a,p,${2 * NT}+s*${NB}); d=smin(d,e,0.020); } else d=min(d,ba+0.02);
    vec3 b=aH(j+1,p); float bb=cono(b,vec3(0.0),vec3(0.0,-0.27,0.0),0.075,0.06);
    d=bb<0.05+gLejos?smin(d,dAntebrazo(b),0.012):min(d,bb+0.02);
    vec3 m=aH(j+2,p); float bm=length(m-vec3(0.0,-0.06,0.0))-0.12;
    d=bm<0.04+gLejos?smin(d,dMano(m,uAbre[s]),0.008):min(d,bm+0.02); }
    if(uParte==2) continue;
    vec3 u=aH(j+3,p); float bu=cono(u,vec3(0.0,0.02,0.0),vec3(0.0,-0.46,0.0),0.135,0.09);
    if(bu<0.05+gLejos){ float du=dMuslo(u); d=smin(d,du,0.026);
      if(uRopa>0.5) d=min(d,smax(du-0.013-0.010*smoothstep(-0.02,-0.20,u.y),-(u.y+0.205),0.006)); } else d=min(d,bu+0.02);
    vec3 w=aH(j+4,p); float bw=cono(w,vec3(0.0),vec3(0.0,-0.44,0.0),0.09,0.055);
    d=bw<0.05+gLejos?smin(d,dPierna(w),0.014):min(d,bw+0.02);
    vec3 z=aH(j+5,p); float bz=length(z-vec3(0.0,-0.03,0.05))-0.18;
    d=bz<0.04+gLejos?smin(d,dPie(z),0.010):min(d,bz+0.02);
  }
  return d;
}

/* Qué músculo es el punto de la superficie: gana el huso más cercano. gSeg = segundo, para suavizar la frontera. */
float gMin,gSeg,gId,gOtro,gLado,uS; vec4 gFib;   // gLado: 1 = derecho, -1 = izquierdo
void cerca(float d,float id,vec3 q,vec3 a,vec3 b){
  if(d<gMin){ if(id!=gId){ gSeg=gId<0.4?1.0:gMin; gOtro=gId; } gMin=d; gId=id; gLado=uS; vec3 e=normalize(b-a),r=q-a-e*dot(q-a,e); vec3 u=normalize(cross(e,abs(e.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0))),w=cross(e,u); gFib=vec4(dot(r,u),dot(r,w),dot(q-a,e)/length(b-a),length(b-a)); if(id>7.5&&id<8.5&&gFib.w<0.06) gFib.x=abs(q.x); }
  else if(id!=gId&&d<gSeg){ gSeg=d; gOtro=id; }
}
/* El músculo más cercano a p, hasta lim metros. */
float musculo(vec3 p,float lim){
  gMin=lim; gSeg=1.0; gId=0.0; gOtro=0.0; gLado=0.0; gFib=vec4(0.0); vec3 t=aH(0,p),c=aH(1,p),v=aH(2,p),q; uS=t.x>0.0?1.0:-1.0;
  q=t; q.x=abs(q.x); if(length(q)<0.40){ ${codigo('torax', 'mat')} }
  q=c; q.x=abs(q.x); if(length(q)<0.34){ ${codigo('cintura', 'mat')} }
  { int o=t.x>0.0?0:${NT}; if(length(c)<0.60){ ${cruzan('torso', 'o', 'mat')} } }
  for(int s=0;s<2;s++){ int j=4+s*6;
    uS=s==0?1.0:-1.0; q=aH(j,p); if(length(q-vec3(0.0,-0.14,0.0))<0.30){ int o=${2 * NT}+s*${NB}; ${cruzan('brazo', 'o', 'mat')} }
    q=aH(j+1,p); if(length(q-vec3(0.0,-0.13,0.0))<0.27){ ${codigo('antebrazo', 'mat')} }
    q=aH(j+3,p); if(length(q-vec3(0.0,-0.22,0.0))<0.36){ ${codigo('muslo', 'mat')} }
    q=aH(j+4,p); if(length(q-vec3(0.0,-0.20,0.0))<0.34){ ${codigo('pierna', 'mat')} }
  }
  return gId;
}
/* → tela(p): −1 músculo o piel del tronco y extremidades, 0 piel de cara y manos, 20 pelo, 21 short, 22 tenis, 23 suela */
float tela(vec3 p){
  vec3 v=aH(2,p),k=aH(3,p);
  if(dPelo(k)<0.0025) return 20.0;
  if(uRopa>0.5){ if(smax(cadera_(p,v,v.x>0.0?0:${NT})-0.012,v.y-0.070+0.02*v.z,0.008)<0.0025) return 21.0; }
  if(length(k*vec3(1.0,0.92,1.0))<0.126&&k.y>-0.112&&k.z>-0.055-(k.y+0.03)*0.6) return 0.0;
  for(int s=0;s<2;s++){ int j=4+s*6; vec3 z=aH(j+5,p); if(length(z-vec3(0.0,-0.03,0.05))<0.20&&dPie(z)<0.004) return dSuela(z)<0.003?23.0:22.0;
    if(uRopa>0.5){ vec3 u=aH(j+3,p); if(length(u)<0.36&&smax(dMuslo(u)-0.013-0.010*smoothstep(-0.02,-0.20,u.y),-(u.y+0.205),0.006)<0.0025) return 21.0; }
    vec3 m=aH(j+2,p); if(length(m-vec3(0.0,-0.07,0.0))<0.12&&dMano(m,uAbre[s])<0.004) return 0.0; }
  return -1.0;
}
`;
