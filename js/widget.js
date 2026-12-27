// Resumen del día para los widgets del teléfono y del reloj. Módulo puro.
import { totalesDia, metaKcal } from './nutricion.js';
import { ajustesAgua, metaAgua, totalAgua } from './agua.js';
import { diaSemana } from './fechas.js';

/** Lo mínimo que un widget enseña: números del día, sus metas y qué rutina toca cada día. Ni nombre, ni peso, ni qué comió. */
export function resumenWidget({ perfil, dia, rutinas, racha = 0, fecha }) {
  const t = totalesDia(dia), m = perfil.metasMacro || {}, cfg = ajustesAgua(perfil), kg = perfil.ultimoPeso?.kg, n = (v) => Math.max(0, Math.round(Number(v) || 0));
  return {
    fecha,
    hoy: { kcal: n(t.kcal), p: n(t.p), c: n(t.c), g: n(t.g), agua: n(totalAgua(dia.agua)), hecho: Object.keys(dia.entreno || {}).length > 0 },
    meta: { kcal: n(metaKcal(perfil.metasMacro)), p: n(m.p), c: n(m.c), g: n(m.g), agua: n(metaAgua(cfg, kg, false)), aguaEntreno: n(metaAgua(cfg, kg, true)) },
    semana: Array.from({ length: 7 }, (_, i) => rutinas.filter((r) => r.dias?.includes(i + 1)).map((r) => r.nombre).join(' y ').slice(0, 40)),
    racha: n(racha)
  };
}
/** Cómo lo ve el widget: igual que formaWidget_ en apps-script/Macros.gs (una prueba cuida que coincidan). */
export function formaWidget(d, hoy) {
  const n = (v) => Math.max(0, Math.round(Number(v) || 0)), esHoy = d.fecha === hoy, h = esHoy ? d.hoy : {}, m = d.meta, entreno = d.semana[diaSemana(hoy) - 1] || '', hecho = esHoy && h.hecho === true;
  const metaDeAgua = n(entreno || hecho ? m.aguaEntreno : m.agua), pct = (v, meta) => (n(meta) ? Math.min(100, Math.round(100 * n(v) / n(meta))) : 0), litros = (ml) => (ml / 1000).toFixed(1).replace('.0', '');
  const r = { fecha: hoy, agua: n(h.agua), aguaMeta: metaDeAgua, aguaPct: pct(h.agua, metaDeAgua), entreno: entreno.slice(0, 40), hecho, racha: n(d.racha) };
  for (const x of ['kcal', 'p', 'c', 'g']) Object.assign(r, { [x]: n(h[x]), [`${x}Meta`]: n(m[x]), [`${x}Faltan`]: Math.max(0, n(m[x]) - n(h[x])), [`${x}Pct`]: pct(h[x], m[x]) });
  return Object.assign(r, {
    kcalTexto: r.kcalMeta ? `${r.kcal} de ${r.kcalMeta} kcal` : `${r.kcal} kcal`, pTexto: r.pMeta ? `Proteína ${r.p} de ${r.pMeta} g` : `Proteína ${r.p} g`,
    aguaTexto: metaDeAgua ? `Agua ${litros(r.agua)} de ${litros(metaDeAgua)} L` : `Agua ${litros(r.agua)} L`, entrenoTexto: hecho ? 'Entreno hecho ✓' : entreno ? `Hoy toca ${r.entreno}` : 'Hoy descansas'
  });
}
/** Pasos según el aparato. 'ios' | 'android' | null (computadora: se elige a mano). */
export const plataforma = (ua = navigator.userAgent, tactil = navigator.maxTouchPoints) => (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && tactil > 1) ? 'ios' : /Android/i.test(ua) ? 'android' : null);
/** Fórmula de KWGT que lee un dato de la dirección del widget. */
export const formulaKWGT = (direccion, campo) => `$wg("${direccion}", json, ".${campo}")$`;
