// Configuración pública de la app.
// La configuración web de Firebase NO es secreta: identifica el proyecto (cualquiera la ve al abrir la app).
// Lo que protege los datos son las reglas de Firestore (firestore.rules) y los dominios autorizados de Auth.
// Pégala desde: Consola de Firebase → Configuración del proyecto → Tus apps → Web.
export const firebaseConfig = {
  apiKey: 'AIzaSyD0Zo0qWdwHxljC4oxQOJashemTEnv2lF0',
  authDomain: 'macros-84959.firebaseapp.com',
  projectId: 'macros-84959',
  appId: '1:927500792233:web:8e1699c6fd9163ad9c14b8'
};

// URL de la aplicación web de Apps Script (Implementar → Aplicación web). Ver apps-script/Macros.gs.
export const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwDbDK2eMOtTI7PeMaH3LiSK0kFj1_L8R2HVh5x8gi1b07c820MTMyKmOahtvXppVxL/exec';

export const VERSION_APP = '34';   // la misma de VERSION en sw.js

export const configurado = !firebaseConfig.apiKey.startsWith('PEGA_AQUI');
