# Dibujos de ejercicios

En `datos/ejercicios.json`, los que dicen `"propio": true` se dibujaron para esta app; todos los demás vienen de Everkinetic (`ek` es su número en la colección original, en los agregados desde la v17).

## De Everkinetic (152)
- **Obra original:** ilustraciones de [Everkinetic](https://github.com/everkinetic/data), proyecto creado por Greg Priday.
- **Licencia:** [Creative Commons Atribución-CompartirIgual 4.0 (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/deed.es).
- **Cambios:** la posición inicial y la final de cada ejercicio se juntaron en un solo archivo WebP, se redujeron de tamaño, se quitó el fondo y se cambió el color de la línea.
- Estos archivos se distribuyen con la misma licencia CC BY-SA 4.0 (el resto del repositorio no).

## Propios (102)
Se generan con `node tools/dibujos.mjs` a partir de las poses de `tools/poses.mjs` y la figura de `tools/figura.mjs`. No usan imágenes de nadie más.
