# Comprime sin pérdida los cuadros que va dejando generar.mjs (una ruta por línea: png|destino|colores). Requiere Pillow.
import os, sys
from PIL import Image
for linea in sys.stdin:
    png, sal, colores = linea.strip().split('|')
    im = Image.open(png).convert('RGBA').quantize(colors=int(colores), method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert('RGBA')
    im.save(sal, 'webp', lossless=True, quality=80, method=4)   # subirle a 100 y 6 ahorra 2 % y tarda 30 veces más
    os.remove(png)
    print(os.path.basename(sal), os.path.getsize(sal), flush=True)
