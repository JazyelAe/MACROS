// Macros: widget para la app Scriptable (iPhone y iPad), de inicio y de pantalla de bloqueo.
// No compartas este código: lleva tu clave. Si se te escapa, crea otra en Macros › Configuración › Widgets y esta deja de servir.
const DIRECCION = '__DIRECCION__';

const familia = config.widgetFamily || 'medium';
const oscuro = Device.isUsingDarkAppearance();
const FONDO = Color.dynamic(Color.white(), Color.black());
const TINTA = Color.dynamic(new Color('#111111'), new Color('#f4f4f4'));
const GRIS = Color.dynamic(new Color('#6a6a6a'), new Color('#9d9d9d'));
const VERDE = new Color(oscuro ? '#3ccf8e' : '#12965c');
const PISTA = new Color(oscuro ? '#2a2a2a' : '#e4e4e4');
// Lado del widget chico (y alto del mediano) y ancho del mediano, en puntos. Cambian con cada iPhone: se calculan por lo bajo para que nada se corte.
const PANTALLA = Math.min(Device.screenSize().width, Device.screenSize().height);
const CHICO = Device.isPad() ? 141 : Math.max(141, Math.min(165, Math.floor(PANTALLA * 0.378)));
const MEDIANO = Device.isPad() ? 305 : Math.floor(PANTALLA * 0.84);

// Con mala señal enseña lo último que leyó hoy, en vez de quedarse vacío. Lo de ayer no: parecería de hoy.
async function leer() {
  const fm = FileManager.local(), copia = fm.joinPath(fm.documentsDirectory(), 'macros-widget.json');
  try {
    const r = new Request(DIRECCION);
    r.timeoutInterval = 15;
    const d = await r.loadJSON();
    if (!d.ok) return { error: d.error };
    fm.writeString(copia, JSON.stringify(d));
    return d;
  } catch (e) {
    const d = fm.fileExists(copia) ? JSON.parse(fm.readString(copia)) : null, h = new Date();
    const hoy = [h.getFullYear(), h.getMonth() + 1, h.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
    return d && d.fecha === hoy ? d : { error: 'Sin conexión' };
  }
}

/** Anillo con un número al centro. pct de 0 a 100. */
function anillo(lado, grosor, pct, numero, nota, colores) {
  const c = new DrawContext();
  c.size = new Size(lado, lado);
  c.opaque = false;
  c.respectScreenScale = true;
  const r = (lado - grosor) / 2, punto = (a) => new Rect(lado / 2 + r * Math.sin(a) - grosor / 2, lado / 2 - r * Math.cos(a) - grosor / 2, grosor, grosor);
  const arco = (hasta, color) => { c.setFillColor(color); for (let g = 0; g <= hasta; g += 2) c.fillEllipse(punto(g * Math.PI / 180)); };
  arco(360, colores.pista);
  if (pct > 0) arco(3.6 * Math.min(100, pct), colores.lleno);
  c.setTextAlignedCenter();
  c.setTextColor(colores.texto);
  const alto = lado * (String(numero).length > 3 ? 0.25 : 0.3);
  c.setFont(Font.boldRoundedSystemFont(alto));
  c.drawTextInRect(String(numero), new Rect(grosor, lado / 2 - alto * (nota ? 0.86 : 0.62), lado - grosor * 2, alto * 1.25));
  if (nota) {
    c.setTextColor(colores.nota);
    c.setFont(Font.mediumSystemFont(lado * 0.115));
    c.drawTextInRect(nota, new Rect(grosor, lado / 2 + alto * 0.42, lado - grosor * 2, lado * 0.16));
  }
  return c.getImage();
}
function barra(ancho, alto, pct, color) {
  const c = new DrawContext();
  c.size = new Size(ancho, alto);
  c.opaque = false;
  c.respectScreenScale = true;
  const tramo = (w, x) => { const p = new Path(); p.addRoundedRect(new Rect(0, 0, w, alto), alto / 2, alto / 2); c.addPath(p); c.setFillColor(x); c.fillPath(); };
  tramo(ancho, PISTA);
  if (pct > 0) tramo(Math.max(alto, ancho * Math.min(100, pct) / 100), color);
  return c.getImage();
}
function texto(caja, t, fuente, color, lineas = 1) {
  const x = caja.addText(t);
  x.font = fuente; x.textColor = color; x.lineLimit = lineas; x.minimumScaleFactor = 0.7;
  return x;
}
const colorDe = (pct) => (pct >= 90 ? VERDE : new Color(oscuro ? '#f4f4f4' : '#111111'));   // verde solo cuando ya se cumplió
const litros = (ml) => (ml / 1000).toFixed(1).replace('.0', '');
const central = (d, lado, grosor) => anillo(lado, grosor, d.kcalPct, d.kcalMeta ? d.kcalFaltan : d.kcal, d.kcalMeta ? 'kcal faltan' : 'kcal',
  { pista: PISTA, lleno: colorDe(d.kcalPct), texto: new Color(oscuro ? '#f4f4f4' : '#111111'), nota: new Color(oscuro ? '#9d9d9d' : '#6a6a6a') });

function renglon(caja, nombre, valor, pct, ancho) {
  const f = caja.addStack();
  texto(f, nombre, Font.mediumSystemFont(11), GRIS);
  f.addSpacer();
  texto(f, valor, Font.boldSystemFont(11), TINTA);
  caja.addSpacer(3);
  caja.addImage(barra(ancho, 5, pct, colorDe(pct))).imageSize = new Size(ancho, 5);
}
function pie(caja, d) {
  const f = caja.addStack();
  f.centerAlignContent();
  const s = f.addImage(SFSymbol.named(d.hecho ? 'checkmark.circle.fill' : 'dumbbell.fill').image);
  s.imageSize = new Size(13, 13);
  s.tintColor = d.hecho ? VERDE : GRIS;
  f.addSpacer(5);
  texto(f, d.entrenoTexto.replace(' ✓', '') + (d.racha > 1 ? `, racha de ${d.racha}` : ''), Font.mediumSystemFont(11), GRIS);
}

function chico(w, d) {
  w.setPadding(12, 13, 12, 13);
  const arriba = w.addStack(), ancho = CHICO - 26, aro = Math.min(82, CHICO - 79);
  arriba.addSpacer();
  arriba.addImage(central(d, aro, 8)).imageSize = new Size(aro, aro);
  arriba.addSpacer();
  w.addSpacer(7);
  renglon(w, 'Proteína', d.pMeta ? `${d.p}/${d.pMeta} g` : `${d.p} g`, d.pPct, ancho);
  w.addSpacer(5);
  renglon(w, 'Agua', d.aguaMeta ? `${litros(d.agua)}/${litros(d.aguaMeta)} L` : `${litros(d.agua)} L`, d.aguaPct, ancho);
}
function mediano(w, d) {
  w.setPadding(10, 16, 10, 16);
  const f = w.addStack(), ancho = Math.min(164, MEDIANO - 156);
  f.centerAlignContent();
  f.addImage(central(d, 108, 10)).imageSize = new Size(108, 108);
  f.addSpacer(16);
  const l = f.addStack();
  l.layoutVertically();
  for (const [n, k] of [['Proteína', 'p'], ['Carbos', 'c'], ['Grasa', 'g']]) { renglon(l, n, d[`${k}Meta`] ? `${d[k]}/${d[`${k}Meta`]} g` : `${d[k]} g`, d[`${k}Pct`], ancho); l.addSpacer(5); }
  renglon(l, 'Agua', d.aguaMeta ? `${litros(d.agua)}/${litros(d.aguaMeta)} L` : `${litros(d.agua)} L`, d.aguaPct, ancho);
  l.addSpacer(7);
  pie(l, d);
}
function bloqueo(w, d) {
  const blanco = Color.white(), suave = new Color('#ffffff', 0.3);
  if (familia === 'accessoryInline') { w.addText(d.kcalMeta ? `Faltan ${d.kcalFaltan} kcal y ${d.pFaltan} g P` : d.kcalTexto); return; }
  if (familia === 'accessoryCircular') {
    w.addAccessoryWidgetBackground = true;
    w.addImage(anillo(58, 5, d.kcalPct, d.kcalMeta ? d.kcalFaltan : d.kcal, 'kcal', { pista: suave, lleno: blanco, texto: blanco, nota: blanco }));
    return;
  }
  texto(w, d.kcalMeta ? `Faltan ${d.kcalFaltan} kcal` : d.kcalTexto, Font.boldSystemFont(14), blanco);
  texto(w, d.pTexto, Font.mediumSystemFont(12), blanco);
  texto(w, d.entrenoTexto, Font.mediumSystemFont(12), blanco);
}

const d = await leer(), w = new ListWidget();
w.refreshAfterDate = new Date(Date.now() + 15 * 60000);
if (d.error) {
  w.backgroundColor = FONDO;
  texto(w, 'Macros', Font.boldSystemFont(13), TINTA);
  w.addSpacer(4);
  texto(w, d.error, Font.systemFont(11), GRIS, 5);
} else if (familia.startsWith('accessory')) bloqueo(w, d);
else {
  w.backgroundColor = FONDO;
  if (familia === 'small') chico(w, d); else mediano(w, d);
}
if (config.runsInWidget) Script.setWidget(w); else await w.presentMedium();
Script.complete();
