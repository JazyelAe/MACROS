// Los 254 ejercicios: postura, equipo y cámara (en su archivo por zona), más los músculos que se pintan y el momento de la miniatura.
import { P as piernas } from './piernas.mjs';
import { P as pecho } from './pecho.mjs';
import { P as espalda } from './espalda.mjs';
import { P as brazos } from './brazos.mjs';
import { trabajaCon } from '../../js/musculos.js';

export const POSES = { ...piernas, ...pecho, ...espalda, ...brazos };
// El momento que mejor se reconoce en pequeño.
const MOMENTO = { cuadriceps: 0.05, isquios: 0.05, gluteo: 1, pantorrilla: 1, pecho: 0.5, espalda: 0.8, hombro: 0.85, trapecio: 1, biceps: 0.72, triceps: 0.7, abdomen: 0.9, antebrazo: 0.6, otro: 0 };
const CASOS = [[/extension-cuadriceps|curl-femoral|extension-lumbar|hiperextension$/, 0.9], [/nordico/, 0.3], [/salto-cajon/, 0.45], [/sentadilla-salto/, 1], [/subida-banco/, 0.35], [/sentadilla-sumo/, 0], [/aperturas|cruce|pullover-(mancuerna|barra)/, 0.1], [/fondos/, 0.2], [/^flexiones(?!-pino)/, 0.75], [/remo-(barra|smith|t|landmine)/, 0.6], [/press-frances|sobre-cabeza|cabeza-una|polea-cabeza/, 0.25], [/abdominal-completo|pies-barra/, 0.55], [/giro-ruso|bicicleta|escalador|toque|rotacion-maquina/, 0.15], [/lenador/, 0.25], [/bandera/, 0.6], [/aductor-maquina/, 0], [/^cargada$/, 0.95], [/cargada-press|arranque|thruster|swing/, 1], [/burpee/, 1], [/turco/, 0.9], [/azote/, 0.1], [/zancada-lateral/, 0.05]];
const OBLICUOS = /rotacion-maquina|giro-ruso|lenador|pallof|inclinacion-lateral|plancha-lateral|crunch-cruzado|bicicleta|toque-talones/;
export function ficha({ id, grupo }) {
  const k = id.slice(2), { principal, ayuda } = trabajaCon(id, grupo);
  return { id: k, mini: (CASOS.find(([r]) => r.test(k)) || [0, MOMENTO[grupo]])[1], act: { ...Object.fromEntries(ayuda.map((m) => [m, 0.5])), ...Object.fromEntries(principal.map((m) => [m, 1])), ...(OBLICUOS.test(k) ? { oblicuo: 1 } : {}) } };
}
