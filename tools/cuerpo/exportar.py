# Dibuja el cuerpo de Progreso y saca lo que usa la app: python tools/cuerpo/exportar.py [frente] [espalda]. Necesita numpy y pillow; tarda unos 4 minutos.
#   img/cuerpo/<vista>[-claro].webp         el cuerpo en gris, sin fondo
#   img/cuerpo/<vista>[-claro]-verde.webp   una hoja con cada músculo en verde, ya recortado (izquierdo y derecho por separado)
#   js/cuerpo-mapa.js                       de qué parte de la hoja sale cada pieza, dónde va y qué músculo hay en cada punto
import sys, os, json, time, importlib, numpy as np
from PIL import Image
from motor import *; import luz

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); IMG = os.path.join(RAIZ, 'img', 'cuerpo'); MAPA = os.path.join(RAIZ, 'js', 'cuerpo-mapa.js')
K, CELDA, LETRAS = 8.7, 8, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

def estantes(cajas, ancho):
    """Dónde va cada pieza en la hoja: por renglones, de la más alta a la más baja."""
    pos = [None] * len(cajas); x = y = alto = 0
    for i in sorted(range(len(cajas)), key=lambda i: -cajas[i][1]):
        w, h = cajas[i]
        if x + w > ancho: x, y, alto = 0, y + alto + 2, 0
        pos[i] = (x, y); x += w + 2; alto = max(alto, h)
    return pos, y + alto

def corridas(ids):
    """El mapa en letras: qué músculo y cuántas celdas seguidas."""
    s, f = '', ids.ravel(); i = 0
    while i < len(f):
        j = i
        while j < len(f) and f[j] == f[i] and j - i < 64: j += 1
        s += LETRAS[f[i]] + LETRAS[j - i - 1]; i = j
    return s

def vista(nombre):
    t = time.time(); m = importlib.import_module(nombre); z = Lienzo(2 * K, -44, 44, -3, 184); m.base(z); m.musculos(z); z.cerrar(); m.extremos(z)   # al doble, para que las orillas salgan suaves
    h, w = z.hh // 2, z.w // 2
    cuatro = lambda a: a[:h * 2, :w * 2].reshape(h, 2, w, 2, *a.shape[2:])
    baja = lambda a: cuatro(a).mean((1, 3))
    q = np.sort(cuatro(z.zona).transpose(0, 2, 1, 3).reshape(h, w, 4), -1); ids = np.where(q[..., 1] == q[..., 2], q[..., 1], q[..., 3]) + 1   # el que manda en cada pixel; 0 = ninguno
    lado = np.arange(w)[None] > w / 2; piezas = []
    for n in range(1, len(z.nombres) + 1):
        for der in (False, True):
            es = (ids == n) & (lado == der)
            if es.any(): ys, xs = np.where(es.any(1))[0], np.where(es.any(0))[0]; piezas.append((n, es, xs[0], ys[0], xs[-1] + 1 - xs[0], ys[-1] + 1 - ys[0]))
    (pos, alto), ancho = min(((estantes([p[4:] for p in piezas], a), a) for a in range(400, 1025, 8)), key=lambda x: x[0][1] * x[1])
    for claro in (False, True):
        d = luz.iluminar(z, claro); suf = '-claro' if claro else ''
        def capas(rgb, alfa): al = baja(alfa.astype(F)); return np.dstack([baja(rgb * alfa[..., None]) / np.maximum(al, 1e-3)[..., None], al])
        def guardar(a, n): r = os.path.join(IMG, n); Image.fromarray((a * 255).clip(0, 255).round().astype(np.uint8), 'RGBA').save(r, quality=84, method=6, alpha_quality=90); print(n, a.shape[1], 'x', a.shape[0], os.path.getsize(r) // 1024, 'KB', flush=True)
        guardar(capas(luz.gris(d, claro), d['hay']), f'{nombre}{suf}.webp')
        v = capas(luz.verde(d, claro), (z.zona >= 0) * (1 - 0.82 * d['ten'])); hoja = np.zeros((alto, ancho, 4), F)   # en los tendones el verde casi no se nota
        for (_, es, x, y, pw, ph), (u, r) in zip(piezas, pos): c = v[y:y + ph, x:x + pw].copy(); c[..., 3] *= es[y:y + ph, x:x + pw]; hoja[r:r + ph, u:u + pw] = c
        guardar(hoja, f'{nombre}{suf}-verde.webp')
    fc, cc = -(-h // CELDA), -(-w // CELDA); mapa = np.zeros((fc, cc), int)
    for i in range(fc):
        for j in range(cc):
            b = np.bincount(ids[i * CELDA:(i + 1) * CELDA, j * CELDA:(j + 1) * CELDA].ravel(), minlength=2)
            if b[1:].sum() >= CELDA * CELDA / 3: mapa[i, j] = b[1:].argmax() + 1
    print(nombre, len(z.nombres), 'músculos,', len(piezas), 'piezas', round(time.time() - t), 's', flush=True)
    return dict(ancho=w, alto=h, columnas=cc, zonas=z.nombres, piezas=[[int(n - 1), int(x), int(y), int(pw), int(ph), int(u), int(r)] for (n, _, x, y, pw, ph), (u, r) in zip(piezas, pos)], mapa=corridas(mapa))

if __name__ == '__main__':
    os.makedirs(IMG, exist_ok=True); r = {v: vista(v) for v in (sys.argv[1:] or ('frente', 'espalda'))}
    if len(r) == 2:
        with open(MAPA, 'w', encoding='utf-8', newline='\n') as f:
            f.write('// Lo genera tools/cuerpo/exportar.py: no se edita a mano. piezas: [zona, x, y, ancho, alto, x en la hoja, y en la hoja]. mapa: pares de letras (zona + 1, cuántas\n// celdas seguidas) por renglones de `columnas` celdas de ' + str(CELDA) + ' px.\n')
            f.write(f'export const CELDA = {CELDA}, LETRAS = \'{LETRAS}\';\nexport const VISTAS = {{\n')
            f.write(',\n'.join(f'  {v}: ' + json.dumps(d, separators=(',', ':')).replace('"', "'") for v, d in r.items()) + '\n};\n')
        print('js/cuerpo-mapa.js', os.path.getsize(MAPA) // 1024, 'KB')
