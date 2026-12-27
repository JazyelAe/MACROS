# Saca img/anim (16 cuadros de 120 px, para las listas) de img/ejercicios. Uso: python tools/figuras/chicas.py [ids con el b-]. Requiere Pillow.
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image
RAIZ = Path(__file__).resolve().parents[2] / 'img'
N, LADO = 16, 120
def una(ruta):
    im = Image.open(ruta).convert('RGBa')                       # con el color ya multiplicado por la transparencia: sin orillas claras
    t = im.size[0]
    o = Image.new('RGBa', (LADO, LADO * N))
    for i in range(N): o.paste(im.crop((0, t * i, t, t * (i + 1))).resize((LADO, LADO), Image.Resampling.LANCZOS), (0, LADO * i))
    o = o.convert('RGBA').quantize(colors=40, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert('RGBA')
    sal = RAIZ / 'anim' / ruta.name
    o.save(sal, 'webp', lossless=True, quality=80, method=4)
    return sal.stat().st_size
if __name__ == '__main__':
    ids = sys.argv[1:]
    rutas = [RAIZ / 'ejercicios' / f'{i}.webp' for i in ids] or sorted((RAIZ / 'ejercicios').glob('b-*.webp'))
    (RAIZ / 'anim').mkdir(exist_ok=True)
    with ProcessPoolExecutor(3) as p: pesos = list(p.map(una, rutas))
    print(len(pesos), 'archivos,', round(sum(pesos) / 1024), 'KB')
