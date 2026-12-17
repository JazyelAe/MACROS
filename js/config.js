// Configuración pública de la app.
// La configuración web de Firebase NO es secreta: identifica el proyecto (cualquiera la ve al abrir la app).
// Lo que protege los datos son las reglas de Firestore (firestore.rules) y los dominios autorizados de Auth.
// Pégala desde: Consola de Firebase → Configuración del proyecto → Tus apps → Web.
export const firebaseConfig = {
  apiKey: 'PEGA_AQUI_TU_API_KEY',
  authDomain: 'PEGA_AQUI.firebaseapp.com',
  projectId: 'PEGA_AQUI',
  appId: 'PEGA_AQUI'
};

// URL de la aplicación web de Apps Script (Implementar → Aplicación web). Ver apps-script/Macros.gs.
export const APPS_SCRIPT_URL = '';

export const VERSION_APP = '0.4.0';

export const configurado = !firebaseConfig.apiKey.startsWith('PEGA_AQUI');
