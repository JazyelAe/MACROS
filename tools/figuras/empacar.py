# Junta lo que va dibujando generar.mjs y borra sus fotos sueltas. Por ejercicio y por fondo (el blanco lleva «-claro»):
#   img/ejercicios/<id>.bin  48 fotos de 560 px: [largo del índice (4 bytes), {"lado", "largos"}, fotos WebP]
#   img/anim/<id>.webp       20 cuadros de 150 px, uno debajo de otro, para las listas          img/mini/<id>.webp  miniatura fija de 192 px
# Uso: python empacar.py <carpeta de fotos> <carpeta img>
import io, json, os, shutil, struct, sys, time
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageEnhance

CALIDAD, CUADROS, LADO, MINI = 45, 20, 150, 192
CURVA = [min(255, round(255 * (v / 255) ** 0.6 * 1.03)) for v in range(256)] * 3   # sobre negro y en chico la figura se apaga: se aclara
abre = lambda r: Image.open(r).convert('RGB')
def chica(im, lado, claro):
    im = im.resize((lado, lado), Image.LANCZOS)
    return im if claro else ImageEnhance.Color(im.point(CURVA)).enhance(1.25)
def foto(r):
    b = io.BytesIO(); abre(r).save(b, 'WEBP', quality=CALIDAD, method=6); return b.getvalue()

def junta(ex, d, id, img):
    for fondo in ('', '-claro'):
        l = [os.path.join(d, f'{i:02d}{fondo}.png') for i in range(48)]; fotos = list(ex.map(foto, l))
        indice = json.dumps({'lado': 560, 'largos': [len(x) for x in fotos]}, separators=(',', ':')).encode()
        tira = Image.new('RGB', (LADO, LADO * CUADROS))
        for j in range(CUADROS): tira.paste(chica(abre(l[round(j * 47 / (CUADROS - 1))]), LADO, fondo), (0, j * LADO))
        tira.save(f'{img}/anim/b-{id}{fondo}.webp', quality=50, method=6)
        chica(abre(os.path.join(d, f'mini{fondo}.png')), MINI, fondo).save(f'{img}/mini/b-{id}{fondo}.webp', quality=62, method=6)
        with open(f'{img}/ejercicios/b-{id}{fondo}.bin', 'wb') as s: s.write(struct.pack('<I', len(indice)) + indice + b''.join(fotos))
    shutil.rmtree(d)

if __name__ == '__main__':
    de, img = sys.argv[1:3]
    for x in ('ejercicios', 'anim', 'mini'): os.makedirs(f'{img}/{x}', exist_ok=True)
    with ThreadPoolExecutor(2) as ex:
        while True:
            fin = os.path.exists(os.path.join(de, 'fin')); l = [i for i in os.listdir(de) if os.path.exists(os.path.join(de, i, 'listo'))]
            for i in l: junta(ex, os.path.join(de, i), i, img)
            if not l and fin: break
            time.sleep(1)
