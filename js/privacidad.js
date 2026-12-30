// Aviso de privacidad. Módulo puro: el texto y sus versiones. Debe decir lo que la app hace de verdad: si cambia qué datos se usan o a dónde van, se cambia
// aquí y se sube VERSION_AVISO, y a quien ya lo había aceptado se le vuelve a enseñar. Sigue el artículo 15 de la Ley Federal de Protección de Datos
// Personales en Posesión de los Particulares (DOF 20-03-2025). Quién responde por los datos no va en el código: lo escribe el administrador en la app.
import { esc } from './util.js';

export const VERSION_AVISO = 2, FECHA_AVISO = '2026-12-29';

const quien = (r) => (r?.responsable ? esc(r.responsable) : 'La persona que administra esta copia de Macros y te dio tu código de invitación');
const contacto = (r) => (r?.contacto ? `en <b>${esc(r.contacto)}</b>` : 'con quien te dio tu código de invitación');

/** La versión corta que se enseña al crear la cuenta: quién, qué datos, para qué y cómo limitarlo (artículos 15, fracciones I a IV, y 16). */
export const avisoCorto = (r) => `<p><b>Quién responde:</b> ${quien(r)}${r?.domicilio ? `, ${esc(r.domicilio)}` : ''}.</p>
  <p><b>Qué datos:</b> tu correo, tu nombre y lo que registres. <b>Son sensibles</b>, porque hablan de tu salud: peso, medidas, comidas, agua, sueño, estudios y entrenamientos.</p>
  <p><b>Para qué:</b> solo para que la app funcione. No se venden ni se usan para publicidad.</p>
  <p><b>Tú decides:</b> el perfil social, el asistente con IA y los avisos son opcionales, y puedes descargar o borrar todo cuando quieras.</p>`;

const lista = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
/** Completo: [{ titulo, html }]. */
export const avisoCompleto = (r) => [
  { titulo: 'Quién responde por tus datos', html: `<p>${quien(r)}${r?.domicilio ? `, con domicilio en ${esc(r.domicilio)}` : ''}. Para cualquier asunto de tus datos, escribe ${contacto(r)}.</p>` },
  { titulo: 'Qué datos se usan', html: `${lista(['<b>De tu cuenta:</b> correo, contraseña (la guarda Google cifrada; nadie puede verla) y el nombre que escribas.',
    '<b>Sensibles, de tu salud:</b> estatura, peso, grasa y músculo, lo que se lee de los estudios que subas, comidas, agua, sueño, entrenamientos (con tu pulso, si lo anotas) y metas.',
    '<b>Si creas tu perfil social:</b> nombre de usuario, foto, descripción, calendario, récords, publicaciones, comentarios y amigos.',
    '<b>Si activas los avisos o los widgets:</b> un identificador de tu teléfono o una clave secreta.'])}<p>Los datos sensibles necesitan tu consentimiento expreso: lo das al marcar la casilla con tu cuenta, y queda anotado con su fecha.</p>` },
  { titulo: 'Para qué', html: `<p><b>Necesario para que funcione:</b> guardar tus registros, calcular tus metas y tu progreso, y conservar una copia cada semana por si algo se pierde.</p><p><b>Solo si tú lo usas</b>, y puedes dejar de hacerlo cuando quieras: compartir con amigos, el asistente con IA, los avisos al teléfono y los widgets.</p><p>No se venden, no se usan para publicidad y no se toman decisiones sobre ti con ellos.</p>` },
  { titulo: 'Quién los ve', html: `${lista(['<b>Tú.</b> Tu peso, comidas, sueño, estudios y notas no los ve nadie más dentro de la app.',
    '<b>Los amigos que aceptes:</b> tu foto, tu calendario con cuánto entrenaste, tu racha, tus récords y lo que publiques.',
    '<b>Quien administra la app</b> opera la base de datos, así que técnicamente puede consultarla. Solo debe hacerlo para arreglar una falla, atender un reporte o responder a algo que tú pidas.',
    'Si alguien <b>reporta</b> algo tuyo, el administrador recibe una copia de eso.'])}` },
  { titulo: 'Servicios que los procesan', html: `<p>Tus datos se guardan fuera de México. Al aceptar este aviso aceptas también que pasen por:</p>${lista(['<b>Google</b> (Firebase y Apps Script, en Estados Unidos): tu cuenta, tus registros, las copias semanales y los avisos.',
    '<b>Groq</b> (Estados Unidos): solo si usas la IA. Recibe lo que escribes en el asistente con un resumen de tu día, las rutinas que pidas leer y las fotos de tu comida, sin tu nombre ni tu correo. No se guardan en Macros, y Groq dice que no conserva lo que recibe, salvo hasta 30 días para investigar fallas o abusos.',
    '<b>Open Food Facts:</b> el código de barras de lo que escaneas, sin decir quién lo pidió.',
    '<b>GitHub:</b> entrega los archivos de la app, no tus datos.'])}` },
  { titulo: 'Cómo limitar su uso', html: lista(['No crees tu perfil social, o quita amigos y publicaciones cuando quieras.', 'Bloquea a quien no quieras que te encuentre.', 'No uses el asistente, y apaga «Leer con IA» al subir una rutina.', 'Apaga los avisos y los widgets en Configuración.']) },
  { titulo: 'Tus derechos', html: `<p>Puedes acceder a tus datos, corregirlos, cancelarlos u oponerte a su uso (derechos ARCO), y retirar tu consentimiento en cualquier momento. Casi todo lo haces tú en la app:</p>${lista(['<b>Acceder:</b> Configuración › Respaldo descarga todo en un archivo.', '<b>Corregir:</b> cada registro se edita donde lo hiciste.', '<b>Cancelar o retirar tu consentimiento:</b> Configuración › Sesión y cuenta › Eliminar cuenta. Se borra todo en ese momento, también las copias semanales.'])}
    <p>Para lo que no puedas hacer ahí, escribe ${contacto(r)}: di tu nombre, el correo de tu cuenta y qué necesitas. La respuesta llega en máximo 20 días hábiles. Si no te parece bien, puedes acudir a la Secretaría Anticorrupción y Buen Gobierno.</p>` },
  { titulo: 'Cuánto tiempo se conservan', html: '<p>Mientras tengas tu cuenta. De las copias semanales se guardan las últimas 8. Si te quitan el acceso, tus datos se quedan guardados hasta que pidas borrarlos.</p>' },
  { titulo: 'Menores de edad', html: '<p>Si tienes menos de 18 años, usa Macros solo con permiso de tu mamá, papá o tutor.</p>' },
  { titulo: 'Si este aviso cambia', html: '<p>El texto nuevo sale aquí mismo con su fecha, y la app te lo enseña al abrirla para que decidas si lo aceptas.</p>' }
];
