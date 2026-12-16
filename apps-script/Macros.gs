/**
 * Macros · Backend gratuito en Google Apps Script (sin Cloud Functions).
 *
 * Qué hace: invitaciones. Solo quien canjea un código válido recibe el claim `miembro`,
 * y las reglas de Firestore exigen ese claim para leer o escribir cualquier dato.
 *
 * Configuración (Propiedades del script; NUNCA en el repositorio):
 *   SERVICE_ACCOUNT   contenido completo de la clave JSON de la cuenta de servicio
 *   FIREBASE_API_KEY  apiKey web del proyecto (es pública; sirve para validar el token)
 *   ADMIN_EMAIL       correo de la cuenta que será administradora (solo para hacerAdminInicial)
 * Implementar → Aplicación web · Ejecutar como: Yo · Acceso: Cualquier usuario.
 *
 * Acciones (POST con JSON como text/plain, para evitar el preflight CORS):
 *   {accion:'aceptarInvitacion', idToken, codigo}        → {ok, miembro:true}
 *   {accion:'crearInvitacion',   idToken, dias?}          → {ok, codigo, caduca}        (admin)
 *   {accion:'listarInvitaciones', idToken}                → {ok, invitaciones:[...]}    (admin)
 *   {accion:'revocarInvitacion', idToken, id}             → {ok}                        (admin)
 */

const SCOPES = 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit';
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sin 0/O ni 1/I
const LARGO_CODIGO = 10;
const INTENTOS_MAX = 5;          // canjes fallidos por usuario …
const VENTANA_INTENTOS = 600;    // … cada 10 minutos

/* ======================= ROUTER ======================= */

function doGet() {
  return json_({ ok: true, servicio: 'Macros backend', configurado: Boolean(prop_('SERVICE_ACCOUNT', true)) });
}

function doPost(e) {
  try {
    const datos = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const acciones = {
      aceptarInvitacion: accion_aceptarInvitacion,
      crearInvitacion: accion_crearInvitacion,
      listarInvitaciones: accion_listarInvitaciones,
      revocarInvitacion: accion_revocarInvitacion
    };
    const f = acciones[datos.accion];
    if (!f) return json_({ ok: false, error: 'Acción no válida' });
    return json_(f(datos));
  } catch (error) {
    return json_({ ok: false, error: String((error && error.message) || error) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ======================= ACCIONES ======================= */

function accion_aceptarInvitacion(d) {
  const usuario = verificarToken_(d.idToken);
  const claims = claimsDe_(usuario);
  if (claims.miembro === true) return { ok: true, miembro: true, yaEra: true };

  const cache = CacheService.getScriptCache();
  const claveIntentos = 'intentos-' + usuario.localId;
  const intentos = Number(cache.get(claveIntentos) || 0);
  if (intentos >= INTENTOS_MAX) throw new Error('Demasiados intentos. Espera 10 minutos.');
  const fallo = (mensaje) => {
    cache.put(claveIntentos, String(intentos + 1), VENTANA_INTENTOS);
    throw new Error(mensaje);
  };

  const codigo = normalizarCodigo_(d.codigo);
  if (codigo.length !== LARGO_CODIGO) fallo('Código inválido');
  const id = hash_(codigo);
  const inv = leerDocConVersion_('invitaciones/' + id);
  if (!inv) fallo('Código inválido');
  if (inv.datos.usada) fallo('Ese código ya se usó');
  if (new Date(inv.datos.caduca).getTime() < Date.now()) fallo('Ese código caducó');

  // Marca la invitación como usada SOLO si nadie la cambió desde que la leímos (evita doble canje).
  const marcada = actualizarSiNoCambio_('invitaciones/' + id, inv.updateTime,
    { usada: true, usadaPor: usuario.localId, usadaEn: new Date() });
  if (!marcada) fallo('Ese código ya se usó');

  try {
    ponerClaims_(usuario.localId, Object.assign({}, claims, { miembro: true }));
  } catch (error) {
    actualizarDoc_('invitaciones/' + id, { usada: false, usadaPor: null, usadaEn: null });   // se devuelve el código
    throw error;
  }
  return { ok: true, miembro: true };
}

function accion_crearInvitacion(d) {
  const admin = verificarAdmin_(d.idToken);
  const dias = Math.min(Math.max(Number(d.dias) || 7, 1), 30);
  const codigo = generarCodigo_();
  const caduca = new Date(Date.now() + dias * 86400000);
  crearDoc_('invitaciones/' + hash_(codigo), {
    creada: new Date(), caduca, creadaPor: admin.localId, usada: false, pista: codigo.slice(-3)
  });
  return { ok: true, codigo: codigo.slice(0, 5) + '-' + codigo.slice(5), caduca: caduca.toISOString() };
}

function accion_listarInvitaciones(d) {
  verificarAdmin_(d.idToken);
  const lista = consultar_('invitaciones', { orden: 'creada', limite: 50 }).map((x) => ({
    id: x.id, pista: x.pista, creada: x.creada, caduca: x.caduca, usada: Boolean(x.usada), usadaEn: x.usadaEn || null
  }));
  return { ok: true, invitaciones: lista };
}

function accion_revocarInvitacion(d) {
  verificarAdmin_(d.idToken);
  if (!/^[a-f0-9]{64}$/.test(String(d.id || ''))) throw new Error('Id inválido');
  const inv = leerDocConVersion_('invitaciones/' + d.id);
  if (!inv) throw new Error('No existe');
  if (inv.datos.usada) throw new Error('Ya se usó; no se puede revocar');
  borrarDoc_('invitaciones/' + d.id);
  return { ok: true };
}

/**
 * Ejecutar UNA VEZ a mano desde el editor de Apps Script, después de registrarte en la app:
 * da claims de miembro y admin a la cuenta de ADMIN_EMAIL.
 */
function hacerAdminInicial() {
  const correo = prop_('ADMIN_EMAIL');
  const r = peticion_(`https://identitytoolkit.googleapis.com/v1/projects/${proyecto_()}/accounts:lookup`, {
    method: 'post', headers: { Authorization: 'Bearer ' + tokenDeAcceso_() }, payload: JSON.stringify({ email: [correo] })
  });
  const usuarios = JSON.parse(r.getContentText()).users || [];
  if (!usuarios.length) throw new Error('No hay cuenta con el correo ' + correo + '. Regístrate primero en la app.');
  ponerClaims_(usuarios[0].localId, Object.assign({}, claimsDe_(usuarios[0]), { miembro: true, admin: true }));
  Logger.log('Listo: ' + correo + ' es miembro y admin. Cierra sesión y vuelve a entrar en la app.');
}

/* ======================= SESIÓN Y CLAIMS ======================= */

/** Valida el token de sesión con Google (firma y caducidad) y devuelve el usuario. */
function verificarToken_(idToken) {
  if (!idToken || String(idToken).split('.').length !== 3) throw new Error('Sesión inválida');
  const r = peticion_('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(prop_('FIREBASE_API_KEY')), {
    method: 'post', payload: JSON.stringify({ idToken: idToken })
  });
  if (r.getResponseCode() !== 200) throw new Error('Sesión inválida o caducada');
  const usuarios = JSON.parse(r.getContentText()).users || [];
  if (!usuarios.length || usuarios[0].disabled) throw new Error('Sesión inválida');
  return usuarios[0];
}

function verificarAdmin_(idToken) {
  const u = verificarToken_(idToken);
  if (claimsDe_(u).admin !== true) throw new Error('Solo el administrador puede hacer esto');
  return u;
}

function claimsDe_(usuario) {
  try { return JSON.parse(usuario.customAttributes || '{}') || {}; } catch (e) { return {}; }
}

function ponerClaims_(uid, claims) {
  const r = peticion_(`https://identitytoolkit.googleapis.com/v1/projects/${proyecto_()}/accounts:update`, {
    method: 'post', headers: { Authorization: 'Bearer ' + tokenDeAcceso_() },
    payload: JSON.stringify({ localId: uid, customAttributes: JSON.stringify(claims) })
  });
  if (r.getResponseCode() !== 200) throw new Error('No se pudo activar la cuenta');
}

/* ======================= CÓDIGOS ======================= */

function normalizarCodigo_(texto) {
  return String(texto || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function generarCodigo_() {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid());
  let codigo = '';
  for (let i = 0; i < LARGO_CODIGO; i++) codigo += ALFABETO[(bytes[i] + 256) % ALFABETO.length];
  return codigo;
}

/** Solo se guarda el SHA-256 del código: quien lea la base no puede canjearlo. */
function hash_(texto) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8)
    .map((b) => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
}

/* ======================= CUENTA DE SERVICIO ======================= */

function prop_(nombre, silencioso) {
  const v = PropertiesService.getScriptProperties().getProperty(nombre);
  if (!v && !silencioso) throw new Error('Falta la propiedad del script ' + nombre);
  return v;
}

function cuenta_() { return JSON.parse(prop_('SERVICE_ACCOUNT')); }
function proyecto_() { return cuenta_().project_id; }

function tokenDeAcceso_() {
  const cache = CacheService.getScriptCache();
  const guardado = cache.get('token-acceso');
  if (guardado) return guardado;
  const cuenta = cuenta_();
  const ahora = Math.floor(Date.now() / 1000);
  const b64 = (o) => Utilities.base64EncodeWebSafe(JSON.stringify(o)).replace(/=+$/, '');
  const sinFirma = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({
    iss: cuenta.client_email, scope: SCOPES, aud: 'https://oauth2.googleapis.com/token', iat: ahora, exp: ahora + 3600
  });
  const firma = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(sinFirma, cuenta.private_key)).replace(/=+$/, '');
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post', muteHttpExceptions: true,
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: sinFirma + '.' + firma }
  });
  if (r.getResponseCode() !== 200) throw new Error('No se pudo autenticar la cuenta de servicio');
  const token = JSON.parse(r.getContentText()).access_token;
  cache.put('token-acceso', token, 50 * 60);
  return token;
}

/* ======================= FIRESTORE (REST) ======================= */

function urlDoc_(ruta) {
  return `https://firestore.googleapis.com/v1/projects/${proyecto_()}/databases/(default)/documents/${ruta}`;
}

function peticion_(url, opciones) {
  return UrlFetchApp.fetch(url, Object.assign({ muteHttpExceptions: true, contentType: 'application/json' }, opciones));
}

function auth_() { return { Authorization: 'Bearer ' + tokenDeAcceso_() }; }

function aValor_(v) {
  if (!v || 'nullValue' in v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) return aObjeto_(v.mapValue.fields);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(aValor_);
  return null;
}
function aObjeto_(campos) {
  const o = {};
  Object.keys(campos || {}).forEach((k) => { o[k] = aValor_(campos[k]); });
  return o;
}
function aFirestore_(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (Object.prototype.toString.call(v) === '[object Date]') return { timestampValue: v.toISOString() };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(aFirestore_) } };
  return { mapValue: { fields: aCampos_(v) } };
}
function aCampos_(o) {
  const c = {};
  Object.keys(o || {}).forEach((k) => { c[k] = aFirestore_(o[k]); });
  return c;
}

function leerDocConVersion_(ruta) {
  const r = peticion_(urlDoc_(ruta), { headers: auth_() });
  if (r.getResponseCode() === 404) return null;
  if (r.getResponseCode() !== 200) throw new Error('No se pudo leer ' + ruta);
  const j = JSON.parse(r.getContentText());
  return { datos: aObjeto_(j.fields), updateTime: j.updateTime };
}

function crearDoc_(ruta, datos) {
  const r = peticion_(urlDoc_(ruta) + '?currentDocument.exists=false', {
    method: 'patch', headers: auth_(), payload: JSON.stringify({ fields: aCampos_(datos) })
  });
  if (r.getResponseCode() !== 200) throw new Error('No se pudo crear ' + ruta);
}

function mascara_(cambios) {
  return Object.keys(cambios).map((k) => 'updateMask.fieldPaths=' + encodeURIComponent(k)).join('&');
}

function actualizarDoc_(ruta, cambios) {
  const r = peticion_(`${urlDoc_(ruta)}?${mascara_(cambios)}&currentDocument.exists=true`, {
    method: 'patch', headers: auth_(), payload: JSON.stringify({ fields: aCampos_(cambios) })
  });
  if (r.getResponseCode() !== 200) throw new Error('No se pudo actualizar ' + ruta);
}

/** Devuelve false si el documento cambió desde `updateTime` (precondición de Firestore). */
function actualizarSiNoCambio_(ruta, updateTime, cambios) {
  const r = peticion_(`${urlDoc_(ruta)}?${mascara_(cambios)}&currentDocument.updateTime=${encodeURIComponent(updateTime)}`, {
    method: 'patch', headers: auth_(), payload: JSON.stringify({ fields: aCampos_(cambios) })
  });
  if (r.getResponseCode() === 200) return true;
  if (r.getResponseCode() === 400 || r.getResponseCode() === 409 || r.getResponseCode() === 412) return false;
  throw new Error('No se pudo actualizar ' + ruta);
}

function borrarDoc_(ruta) {
  const r = peticion_(urlDoc_(ruta), { method: 'delete', headers: auth_() });
  if (r.getResponseCode() !== 200) throw new Error('No se pudo borrar ' + ruta);
}

function consultar_(coleccion, o) {
  const consulta = { from: [{ collectionId: coleccion }], limit: o.limite || 50 };
  if (o.orden) consulta.orderBy = [{ field: { fieldPath: o.orden }, direction: 'DESCENDING' }];
  const r = peticion_(`https://firestore.googleapis.com/v1/projects/${proyecto_()}/databases/(default)/documents:runQuery`, {
    method: 'post', headers: auth_(), payload: JSON.stringify({ structuredQuery: consulta })
  });
  if (r.getResponseCode() !== 200) throw new Error('No se pudo consultar ' + coleccion);
  return JSON.parse(r.getContentText()).filter((x) => x.document)
    .map((x) => Object.assign({ id: x.document.name.split('/').pop() }, aObjeto_(x.document.fields)));
}

/* Prueba manual desde el editor: Ejecutar → probarConfiguracion */
function probarConfiguracion() {
  Logger.log('Proyecto ' + proyecto_() + ': ' + consultar_('invitaciones', { limite: 1 }).length + ' invitación leída. Token OK.');
}
