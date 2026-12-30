// Instalar en Android: con qué navegador se abrió, el botón que ofrece Chrome y la invitación que llegó con el enlace. En el iPhone no hay nada de
// esto: Safari no ofrece un botón y la app instalada no ve lo que guardó el navegador (ver ui/acceso.js).
export const esAndroid = (ua = navigator.userAgent) => /Android/i.test(ua);

/** 'dentro' = el navegador que traen otras apps (Instagram, Facebook…): ahí no se puede instalar nada. */
export function navegadorDe(ua = navigator.userAgent) {
  if (/; wv\)|FBAN|FBAV|Instagram|\bLine\/|MicroMessenger|musical_ly|BytedanceWebview/i.test(ua)) return 'dentro';
  if (/SamsungBrowser/i.test(ua)) return 'samsung';
  if (/Firefox\//i.test(ua)) return 'firefox';
  return /EdgA|OPR\/|YaBrowser|DuckDuckGo|UCBrowser|MiuiBrowser|HuaweiBrowser|VivoBrowser|HeyTapBrowser/i.test(ua) || !/Chrome\//i.test(ua) ? 'otro' : 'chrome';
}

/* ---------- El botón de instalar ---------- */
// Chrome avisa que se puede instalar cuando la persona ya tocó la página y lleva unos 30 s en ella: por eso los pasos a mano siempre están a la vista.
let oferta = null;
globalThis.addEventListener?.('beforeinstallprompt', (e) => {
  if (!esAndroid()) return;   // en la computadora se queda el botón del propio navegador
  e.preventDefault();
  oferta = e;
  dispatchEvent(new Event('macros-instalable'));
});
export const sePuedeInstalar = () => Boolean(oferta);
/** Abre la pregunta del teléfono. Devuelve si aceptó. Solo se puede usar una vez; si dice que no, Chrome la vuelve a ofrecer más tarde. */
export async function instalar() {
  const o = oferta;
  oferta = null;
  if (!o) return false;
  await o.prompt();
  return (await o.userChoice)?.outcome === 'accepted';
}

/* ---------- La invitación de un amigo ---------- */
// En Android la app instalada comparte lo guardado con el navegador que la instaló: la invitación se queda aquí y sale al abrir la app.
const CLAVE = 'macros-invitacion-guardada', DURA = 7 * 86400000;
export function guardarInvitacion(i, ahora = Date.now()) {
  try { localStorage.setItem(CLAVE, JSON.stringify({ codigo: i.codigo, username: i.username || '', ts: ahora })); } catch { /* sin espacio: vuelve a tocar el enlace */ }
}
export function olvidarInvitacion() { try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } }
/** A dónde ir ('#/amigo/…') por la invitación guardada, y la borra. '' = no hay, o ya pasó una semana. */
export function tomarInvitacion(ahora = Date.now()) {
  let i = null;
  try { const t = localStorage.getItem(CLAVE); if (t === null) return ''; olvidarInvitacion(); i = JSON.parse(t); } catch { return ''; }   // dañada: ya se quitó
  if (!i || !(ahora - i.ts < DURA) || !/^[A-Za-z0-9]{24}$/.test(i.codigo)) return '';
  return `#/amigo/${i.codigo}${/^[a-z0-9._]{3,20}$/.test(i.username) ? `/${i.username}` : ''}`;
}
