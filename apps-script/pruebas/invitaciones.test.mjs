import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntorno } from './simulador.mjs';

function conAdmin() {
  const e = crearEntorno();
  const admin = e.usuario('adm', 'admin@ejemplo.com', { miembro: true, admin: true });
  return { e, admin };
}

test('el admin crea un código y un usuario nuevo lo canjea', () => {
  const { e, admin } = conAdmin();
  const r = e.post({ accion: 'crearInvitacion', idToken: admin });
  assert.equal(r.ok, true);
  assert.match(r.codigo, /^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/);
  const nuevo = e.usuario('ana', 'ana@ejemplo.com');
  const c = e.post({ accion: 'aceptarInvitacion', idToken: nuevo, codigo: r.codigo.toLowerCase() });
  assert.deepEqual(c, { ok: true, miembro: true });
  assert.deepEqual(e.claims('ana'), { miembro: true });
});

test('solo se guarda el hash del código, no el código', () => {
  const { e, admin } = conAdmin();
  const { codigo } = e.post({ accion: 'crearInvitacion', idToken: admin });
  const [ruta, doc] = [...e.docs.entries()][0];
  assert.match(ruta, /^invitaciones\/[a-f0-9]{64}$/);
  assert.ok(!JSON.stringify(doc).includes(codigo.replace('-', '')));
});

test('un código no se puede usar dos veces', () => {
  const { e, admin } = conAdmin();
  const { codigo } = e.post({ accion: 'crearInvitacion', idToken: admin });
  e.post({ accion: 'aceptarInvitacion', idToken: e.usuario('ana', 'a@x'), codigo });
  const r = e.post({ accion: 'aceptarInvitacion', idToken: e.usuario('beto', 'b@x'), codigo });
  assert.deepEqual(r, { ok: false, error: 'Ese código ya se usó' });
  assert.deepEqual(e.claims('beto'), {});
});

test('código caducado o inexistente se rechaza', () => {
  const { e, admin } = conAdmin();
  const { codigo } = e.post({ accion: 'crearInvitacion', idToken: admin });
  const id = [...e.docs.keys()][0].split('/')[1];
  e.caducar(id);
  const ana = e.usuario('ana', 'a@x');
  assert.equal(e.post({ accion: 'aceptarInvitacion', idToken: ana, codigo }).error, 'Ese código caducó');
  assert.equal(e.post({ accion: 'aceptarInvitacion', idToken: ana, codigo: 'ABCDE-FGHJK' }).error, 'Código inválido');
});

test('límite de intentos fallidos por usuario', () => {
  const { e } = conAdmin();
  const ana = e.usuario('ana', 'a@x');
  for (let i = 0; i < 5; i++) e.post({ accion: 'aceptarInvitacion', idToken: ana, codigo: 'XXXXX-XXXXX' });
  assert.match(e.post({ accion: 'aceptarInvitacion', idToken: ana, codigo: 'XXXXX-XXXXX' }).error, /Demasiados intentos/);
});

test('si falla poner el claim, el código vuelve a quedar disponible', () => {
  const { e, admin } = conAdmin();
  const { codigo } = e.post({ accion: 'crearInvitacion', idToken: admin });
  e.fallarClaims = true;
  assert.equal(e.post({ accion: 'aceptarInvitacion', idToken: e.usuario('ana', 'a@x'), codigo }).ok, false);
  e.fallarClaims = false;
  assert.equal(e.post({ accion: 'aceptarInvitacion', idToken: e.usuario('ana', 'a@x'), codigo }).ok, true);
});

test('token falso o ausente se rechaza', () => {
  const { e } = conAdmin();
  assert.equal(e.post({ accion: 'aceptarInvitacion', idToken: 'a.b.c', codigo: 'X' }).error, 'Sesión inválida o caducada');
  assert.equal(e.post({ accion: 'aceptarInvitacion', codigo: 'X' }).error, 'Sesión inválida');
});

test('un no-admin no crea, lista ni revoca invitaciones', () => {
  const { e } = conAdmin();
  const ana = e.usuario('ana', 'a@x', { miembro: true });
  for (const accion of ['crearInvitacion', 'listarInvitaciones', 'revocarInvitacion']) {
    assert.equal(e.post({ accion, idToken: ana, id: 'a'.repeat(64) }).error, 'Solo el administrador puede hacer esto');
  }
});

test('el admin lista y revoca; no puede revocar una usada', () => {
  const { e, admin } = conAdmin();
  const a = e.post({ accion: 'crearInvitacion', idToken: admin });
  e.post({ accion: 'crearInvitacion', idToken: admin });
  e.post({ accion: 'aceptarInvitacion', idToken: e.usuario('ana', 'a@x'), codigo: a.codigo });
  const { invitaciones } = e.post({ accion: 'listarInvitaciones', idToken: admin });
  assert.equal(invitaciones.length, 2);
  const usada = invitaciones.find((i) => i.usada), libre = invitaciones.find((i) => !i.usada);
  assert.match(e.post({ accion: 'revocarInvitacion', idToken: admin, id: usada.id }).error, /Ya se usó/);
  assert.deepEqual(e.post({ accion: 'revocarInvitacion', idToken: admin, id: libre.id }), { ok: true });
  assert.equal(e.post({ accion: 'listarInvitaciones', idToken: admin }).invitaciones.length, 1);
});

test('un miembro que canjea otra vez no gasta códigos', () => {
  const { e } = conAdmin();
  const ana = e.usuario('ana', 'a@x', { miembro: true });
  assert.deepEqual(e.post({ accion: 'aceptarInvitacion', idToken: ana, codigo: 'X' }), { ok: true, miembro: true, yaEra: true });
});

test('hacerAdminInicial da miembro y admin a ADMIN_EMAIL', () => {
  const e = crearEntorno();
  e.usuario('yo', 'admin@ejemplo.com');
  e.contexto.hacerAdminInicial();
  assert.deepEqual(e.claims('yo'), { miembro: true, admin: true });
});

test('un token ajeno, caducado o inventado se rechaza sin gastar llamadas a Google', () => {
  const { e } = conAdmin();
  for (const idToken of ['a.b.c', 'a..c', e.token({ aud: 'otro' }), e.token({ iss: 'https://securetoken.google.com/otro' }), e.token({ exp: 1000 }), e.token({ exp: undefined })]) {
    assert.equal(e.post({ accion: 'aceptarInvitacion', idToken, codigo: 'X' }).error, 'Sesión inválida o caducada', idToken);
  }
  assert.equal(e.llamadas, 0);
  assert.equal(e.post({ accion: 'aceptarInvitacion', idToken: e.token({ sub: 'nadie' }), codigo: 'X' }).error, 'Sesión inválida o caducada');   // bien formado pero sin firma: lo rechaza Google
  assert.equal(e.llamadas, 1);
});

test('los detalles internos no salen: ni direcciones, ni rutas, ni errores de Google', () => {
  const { e, admin } = conAdmin(), general = 'El servidor no pudo completar la acción. Intenta otra vez.';
  e.contexto.console = { error() {}, warn() {} };
  e.sinRed = true;
  assert.equal(e.post({ accion: 'listarInvitaciones', idToken: admin }).error, general);
  e.sinRed = false;
  assert.equal(e.crudo('{roto').error, general);
  assert.equal(e.crudo('null').error, general);
  e.props.delete('SERVICE_ACCOUNT');
  assert.equal(e.post({ accion: 'crearInvitacion', idToken: admin }).error, general);
});

test('una petición enorme o una acción heredada no pasan', () => {
  const { e, admin } = conAdmin();
  assert.match(e.post({ accion: 'listarInvitaciones', idToken: admin, x: 'a'.repeat(3100000) }).error, /demasiado grande/);
  for (const accion of ['constructor', 'toString', '__proto__', null]) assert.deepEqual(e.post({ accion }), { ok: false, error: 'Acción no válida' });
});

test('acción desconocida', () => {
  const e = crearEntorno();
  assert.deepEqual(e.post({ accion: 'borrarTodo' }), { ok: false, error: 'Acción no válida' });
});
