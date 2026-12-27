// Genera los íconos de la app (npm run iconos) con el dibujo de js/ui/pesa.js. Usa el Chromium de Playwright.
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { pesaLed } from '../js/ui/pesa.js';

const nav = await chromium.launch();
const p = await nav.newPage({ deviceScaleFactor: 1 });
for (const [archivo, t] of [['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512], ['icon-maskable-512', 512]]) {
  await p.setViewportSize({ width: t, height: t });
  // La zona segura del ícono recortable es el círculo del 80 %: ahí la pesa va un poco más chica.
  await p.setContent(`<body style="margin:0;background:#000;display:grid;place-items:center;height:100vh"><div style="line-height:0;transform:scale(${archivo.includes('maskable') ? 0.86 : 1})">${pesaLed(t, { fondo: true })}</div>`);
  await p.screenshot({ path: `iconos/${archivo}.png` });
}
await nav.close();
writeFileSync('iconos/icono.svg', pesaLed(512, { fondo: true }).replace(/ class="pesa-led"| aria-hidden="true"/g, ''));
console.log('íconos listos');
