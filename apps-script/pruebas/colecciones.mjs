// Las listas de colecciones viven en dos archivos que no se pueden importar entre sí (el servidor y la app): aquí se leen de los dos.
import { readFileSync } from 'node:fs';
const lista = (archivo, nombre) => JSON.parse(new RegExp(`${nombre} = (\\[[^\\]]+\\])`).exec(readFileSync(new URL(archivo, import.meta.url), 'utf8'))[1].replace(/'/g, '"'));
export const SUBCOLECCIONES_PRUEBA = { app: () => lista('../../js/datos.js', 'SUBCOLECCIONES'), servidor: () => lista('../Macros.gs', 'COLECCIONES_RESPALDO') };
