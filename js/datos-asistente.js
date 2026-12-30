// Asistente: habla con el servidor y guarda lo que confirmas. Cada guardado devuelve cómo deshacerlo.
import { backend } from './auth.js';
import { actualizarPerfil } from './datos.js';
import { escribirDia, leerDia, borrar } from './datos-dias.js';
import { registrarComposicion, guardarMeta, cambiarMeta, borrarMeta } from './datos-progreso.js';
import { registrarUso } from './datos-comida.js';
import { metaAgua, ajustesAgua } from './agua.js';
import { nuevoId } from './ids.js';

const CLAVE = 'macros-asistente';   // qué está activado en el servidor, para no preguntarlo cada vez que se abre
export function estadoGuardado() { try { return JSON.parse(localStorage.getItem(CLAVE)) || null; } catch { return null; } }
/** { ia, vapid, quedan, fotos }. Con un servidor anterior (sin asistente) responde que falta activarlo. */
export async function leerEstado() {
  let e;
  try { e = await backend('estadoAsistente'); } catch (x) {
    if (!/Acción no válida/.test(x.message)) throw x;
    e = { ia: false, vapid: null, quedan: 0 };
  }
  const r = { ia: e.ia === true, vapid: e.vapid || null, quedan: e.quedan, fotos: e.fotos === true, ts: Date.now() };
  localStorage.setItem(CLAVE, JSON.stringify(r));
  return r;
}
export const preguntar = (mensajes, catalogo, contexto) => backend('asistente', { mensajes, catalogo, contexto });

/** Lee una rutina subida: { texto, imagenes: [JPEG] } → lo que entendió la IA. `senal` deja de esperar. */
export function leerRutinaConIA({ texto, imagenes }, senal) {
  return Promise.race([backend('rutina', { texto, imagenes }).then((x) => x.r), new Promise((_, no) => {
    setTimeout(no, 60000, new Error('La IA tardó demasiado.'));
    senal?.addEventListener('abort', () => no(new Error('Cancelado')));
  })]);
}

/** Lo que tiene activado esta cuenta puede cambiar en el servidor: se vuelve a preguntar dos veces al día. Devuelve si cambió la foto de comida. */
export async function refrescarEstado() {
  const antes = estadoGuardado();
  if (antes?.fotos !== undefined && Date.now() - antes.ts < 12 * 3600000) return false;
  return (await leerEstado()).fotos !== (antes?.fotos === true);
}
/** ¿Esta cuenta ya puede tomarle foto a su comida? Lo decide el servidor (FOTOS_PARA_TODOS), que la puede apagar. */
export const puedeFoto = () => estadoGuardado()?.fotos === true;
/** Lee fotos de comida: { imagenes: [JPEG], tarjeta, camara, trastes, nota, tabla } → lo que vio la IA. */
export const leerFotoConIA = (datos) => Promise.race([backend('comida', datos), new Promise((_, no) => { setTimeout(no, 60000, new Error('La IA tardó demasiado.')); })]);

/* ---------- Guardar ---------- */
/** Agrega las comidas confirmadas; las que coinciden con una del día se le suman. */
export function guardarComidas(uid, comidas) {
  const porFecha = {}, deshacer = [];
  for (const c of comidas) {
    const items = Object.fromEntries(c.renglones.map((r) => [nuevoId(8), r.item]));
    const id = c.sumaA?.id || c.id;
    const mapa = ((porFecha[c.fecha] ||= {})[id] ||= { ...(c.sumaA ? {} : { hora: c.hora, nombre: c.nombre }), items: {} });
    Object.assign(mapa.items, items);
    deshacer.push([c.fecha, id, c.sumaA ? Object.keys(items) : null]);
    for (const r of c.renglones) if (r.alimento) registrarUso(uid, r.alimento, r.item.gramos, r.crudo);
  }
  for (const [fecha, m] of Object.entries(porFecha)) escribirDia(uid, fecha, { comidas: m });
  return () => { for (const [fecha, id, items] of deshacer) escribirDia(uid, fecha, { comidas: { [id]: items ? { items: Object.fromEntries(items.map((i) => [i, borrar()])) } : borrar() } }); };
}

const previos = (antes, claves) => Object.fromEntries(claves.map((k) => [k, antes?.[k] ?? borrar()]));

/** Aplica las acciones de prepararCambios. */
export async function guardarCambios(ctx, acciones) {
  const uid = ctx.usuario.uid, perfil = ctx.perfil, deshacer = [];
  const alPerfil = (cambios) => { Object.assign(perfil, cambios); actualizarPerfil(uid, cambios); };
  for (const a of acciones) {
    if (a.t === 'perfil') {
      const antes = Object.fromEntries(Object.keys(a.cambios).map((k) => [k, perfil[k]]));
      alPerfil(a.cambios);
      deshacer.push(() => {
        actualizarPerfil(uid, previos(antes, Object.keys(antes)));
        for (const [k, v] of Object.entries(antes)) if (v === undefined) delete perfil[k]; else perfil[k] = v;
      });
    } else if (a.t === 'meta') {
      if (a.previa) {
        const { nombre, inicio, objetivo, fechaIni, fechaFin } = a.meta, p = a.previa;
        cambiarMeta(uid, p.id, { nombre, inicio, objetivo, fechaIni, fechaFin });
        deshacer.push(() => cambiarMeta(uid, p.id, { nombre: p.nombre, inicio: p.inicio, objetivo: p.objetivo, fechaIni: p.fechaIni, fechaFin: p.fechaFin }));
      } else {
        const id = nuevoId(12);
        guardarMeta(uid, id, { ...a.meta, creada: Date.now() });
        deshacer.push(() => borrarMeta(uid, id));
      }
    } else {
      const dia = await leerDia(uid, a.fecha);
      if (a.t === 'cuerpo') {
        const ultimo = perfil.ultimoPeso;
        registrarComposicion(uid, perfil, a.fecha, a.valores);
        deshacer.push(() => {
          escribirDia(uid, a.fecha, { peso: dia.peso ? previos(dia.peso, [...Object.keys(a.valores), 'ts']) : borrar() });
          perfil.ultimoPeso = ultimo;
          actualizarPerfil(uid, { ultimoPeso: ultimo ?? borrar() });
        });
      } else if (a.t === 'agua') {
        const id = nuevoId(8);
        const meta = dia.agua?.metaMl ?? metaAgua(ajustesAgua(perfil), perfil.ultimoPeso?.kg, Object.keys(dia.entreno || {}).length > 0);
        escribirDia(uid, a.fecha, { agua: { tomas: { [id]: { ml: a.ml, ts: Date.now() } }, metaMl: meta ?? null } });
        deshacer.push(() => escribirDia(uid, a.fecha, { agua: { tomas: { [id]: borrar() } } }));
      } else if (a.t === 'sueno') {
        escribirDia(uid, a.fecha, { sueno: { inicio: a.inicio, fin: a.fin, min: a.min } });
        deshacer.push(() => escribirDia(uid, a.fecha, { sueno: previos(dia.sueno, ['inicio', 'fin', 'min']) }));
      }
    }
  }
  return () => { for (const f of deshacer.reverse()) f(); };
}

/** Guarda el plan: la primera etapa queda activa y las demás esperan su turno. La meta de peso anterior se archiva. */
export function guardarEtapas(uid, etapas, previa) {
  const ids = etapas.map(() => nuevoId(12)), creada = Date.now();
  etapas.forEach((e, i) => {
    const { semanas, ...m } = e;
    guardarMeta(uid, ids[i], { ...m, estado: i ? 'pendiente' : 'activa', creada: creada + i, ...(ids[i + 1] ? { siguienteId: ids[i + 1] } : {}) });
  });
  if (previa) cambiarMeta(uid, previa.id, { estado: 'archivada' });
  return () => { ids.forEach((id) => borrarMeta(uid, id)); if (previa) cambiarMeta(uid, previa.id, { estado: 'activa' }); };
}
