# Seguridad

Revisión de la versión 22, 27 de diciembre de 2026: código, reglas de Firestore, servidor de Apps Script, historial del repositorio y
la app publicada vista desde fuera. Es una revisión del propio desarrollo, no una auditoría externa.

## Resultado

- **Tus datos están cerrados.** Sin sesión, sin invitación o desde otra cuenta no se puede leer ni escribir nada tuyo.
- **La versión 21 tenía cinco huecos reales:** fallaba 18 de 48 comprobaciones de ataque. La 22 pasa las 48.
- **No hay secretos en el repositorio**, tampoco en el historial.
- Quedan [ajustes opcionales](#ajustes-que-dependen-de-ti) que solo puede hacer el dueño de las cuentas.

## Corregido en la versión 22

| Problema | Qué podía pasar | Cómo quedó |
|---|---|---|
| Enlaces preparados | Un enlace a la app podía ejecutar código ajeno con tu sesión abierta | Lo que viene en la dirección se valida antes de usarse |
| Datos de un amigo | Un amigo con malas intenciones podía meter código en su perfil o en una publicación | Todo lo ajeno se revisa por tipo y tamaño antes de mostrarse |
| Respaldo preparado | Restaurar un archivo ajeno podía ejecutar código | Cada campo del respaldo se limpia o se rechaza |
| Sin política de contenido | Si algo se colaba en un texto, el navegador lo ejecutaba | Solo corre código de la app y solo se conecta a los servicios que usa |
| Copia en el teléfono | Al cerrar sesión, tus datos se quedaban guardados | Se borran; si hay cambios sin subir, la app pregunta antes |

También: la app no se deja mostrar dentro de otra página; otro archivo del sitio ya no puede ocupar su lugar sin conexión; un nombre de
usuario solo lo reserva quien lo usa, se cambia una vez cada 15 días y el anterior queda apartado para que nadie suplante a nadie, y una amistad solo nace de una solicitud vigente; el servidor limita el tamaño de las peticiones,
revisa que la sesión sea de este proyecto antes de consultar a Google y no muestra errores internos.

## Nuevo en la versión 23

- **Dirección de los widgets.** Una app de widgets no puede iniciar sesión, así que lee con una clave secreta de 32 letras al azar. Solo enseña números
  del día, metas y el nombre de la rutina que toca: nunca nombre, peso ni comidas. El servidor guarda su huella, no la clave. Se apaga desde la app y crear
  otra invalida la anterior. Quien tenga la dirección puede ver esos números: no la compartas.
- **Avisos de amigos.** Nadie puede mandarte un texto inventado: el servidor lo arma con lo que quedó guardado con las reglas de la base, y solo si es de
  quien lo pide. Solo te avisan tus amigos, con un tope de 40 al día. El aviso solo puede abrir pantallas de Macros.
- **Cambio de nombre de usuario.** El plazo de 15 días lo cuenta la hora del servidor: adelantar el reloj del teléfono o usar una app modificada no lo
  brinca. El nombre que dejas queda apartado ese tiempo, y nadie puede avisar a tus amigos de un cambio que no pasó.
- **Aviso al salir de un entrenamiento.** Lo pone el propio teléfono y no pasa por ningún servidor. Dice la rutina, el ejercicio y la serie; en la pantalla
  bloqueada lo puede leer quien tenga el teléfono en la mano. Se apaga en *Avisos*.

## Nuevo en la versión 30

- **Quitar el acceso.** Antes solo se podía cancelar un código sin usar. Ahora el administrador saca a quien ya entró: pierde el permiso y a sus amigos, y no se borra
  nada suyo. Una app modificada con la sesión abierta podría seguir leyendo sus propios datos hasta una hora, pero ya no los de sus amigos.
- **Copia de los martes.** Está en la base, cerrada para todos menos para su dueño, que solo puede leerla. Ni con su sesión abierta se puede borrar desde la app.
- **Lista de personas.** El administrador ve nombre y usuario; el correo, tapado y solo de quien no tiene perfil.

## Nuevo en la versión 32

- **Fotos de comida.** Van del teléfono a Groq pasando por el servidor, sin nombre ni correo y sin los datos ocultos de la foto (ubicación). Macros no las guarda. Un texto dentro de la foto se trata
  como dato, y nada entra a tu día sin que lo confirmes. Tope de 12 al día.
- **Bloquear.** Lo exigen las reglas, no solo la pantalla: una app modificada tampoco puede mandarte una solicitud. A quien bloqueas no se le dice.
- **Reportar.** Solo se reporta lo que de verdad puedes ver, con un tope de 10 al día. El administrador ve una copia de eso y nada más; las fotos, solo de lo reportado.
- **Privacidad.** No se crea un perfil sin aceptar el aviso, con la hora del servidor. `publico/aviso` es el único dato que se lee sin sesión: escribe ahí solo lo que quieras hacer público.

## Contra la lista OWASP Top 10

[OWASP Top 10:2025](https://owasp.org/Top10/2025/) es la lista de riesgos web más usada.

| Riesgo | En Macros | Estado |
|---|---|---|
| A01 Control de acceso | Reglas por persona, campo por campo; el servidor comprueba quién es miembro y quién administrador | ✅ |
| A02 Configuración | Todo cerrado salvo lo permitido, HTTPS siempre y política de contenido. Falta quitar un dominio de desarrollo | ⚠️ Ajuste 1 |
| A03 Cadena de suministro | Librerías con versión fija dentro del repositorio, sin CDN. Las alertas de `npm audit` son de herramientas de desarrollo, que no se publican | ✅ |
| A04 Cifrado | HTTPS; las contraseñas las guarda Firebase, nunca la app; los secretos viven en el servidor | ✅ |
| A05 Inyección | Texto escapado, datos ajenos validados y política de contenido | ✅ |
| A06 Diseño | Solo con invitación, límites diarios y nada de la IA se guarda sin confirmar | ✅ |
| A07 Autenticación | Firebase frena los intentos y no revela qué correos existen. Sin segundo factor | ⚠️ Ajuste 2 |
| A08 Integridad | Respaldos validados; la app solo se actualiza desde su propio sitio | ✅ |
| A09 Registro y alertas | Registro de Apps Script y consola de Firebase, sin alertas automáticas | ⚠️ Aceptable para unas 10 personas |
| A10 Errores | Mensajes claros sin detalles internos; probada sin red, con mala señal y con datos rotos | ✅ |

## Público a propósito

- **La configuración de `js/config.js`** identifica el proyecto, no da acceso. No la restrinjas por sitio en Google Cloud: el servidor
  también la usa y dejaría de reconocer a los usuarios.
- **El código.** La protección está en las reglas y en el servidor, no en esconder la app.

## Riesgos que quedan

- **Dirección compartida.** Todos los sitios `usuario.github.io` de una misma cuenta comparten almacenamiento en computadora y en Android. Un
  fallo en otro de esos sitios podría alcanzar la sesión de Macros. Se resuelve con una dirección propia (ajuste 5).
- **Teléfono desbloqueado.** Quien lo tenga ve tus datos: usa el bloqueo del teléfono.
- **Amigos.** Lo que ves en pantalla se puede capturar. Tus amigos nunca ven peso, comidas, sueño, estudios ni notas.
- **IA.** Lo que escribes en el asistente las rutinas que subes con *Leer con IA* y las fotos de tu comida van a Groq, sin tu nombre ni tu correo.
- **Servidor gratuito.** Alguien podría gastar su cuota del día con peticiones basura. La app seguiría funcionando sin asistente ni
  invitaciones nuevas hasta el día siguiente.

## Ajustes que dependen de ti

Son opcionales y están en orden de utilidad. Los tres primeros quedaron hechos el 27/12/2026; se dejan escritos por si se arma otra copia.

1. **Quita `localhost`** en Firebase → Authentication → Configuración → Dominios autorizados. Solo sirve para desarrollar.
2. **Pide contraseñas de 8 caracteres** en Firebase → Authentication → Configuración → *Política de contraseñas*, en modo *exigir* y sin
   forzar el cambio al entrar. La app ya lo pide; el servidor acepta desde 6.
   ([Documentación](https://firebase.google.com/docs/auth/web/password-auth))
3. **Activa *Zero Data Retention*** en <https://console.groq.com/settings/data-controls>. Groq no guarda lo que mandas, salvo hasta 30 días
   para investigar fallas o abusos; con esto, tampoco. ([Documentación](https://console.groq.com/docs/your-data))
4. **Borra el `.json`** de la cuenta de servicio si sigue en tu computadora. Ya está guardado en Apps Script.
5. **Dirección propia, gratis:** Firebase Hosting en el plan Spark. Implica instalar la app otra vez y volver a entrar.
6. **Correo privado en GitHub** (Settings → Emails → *Keep my email addresses private*): los commits públicos muestran el correo del autor.

## Repetir la revisión

```powershell
npm test                          # incluye datos ajenos, respaldos y el servidor
npm run test:reglas               # 39 pruebas de acceso
node pruebas/e2e/seguridad.mjs    # intentos de ataque en la app (con los emuladores corriendo)
npm audit
```
