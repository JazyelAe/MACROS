# Motor del cuerpo de Progreso. Cada músculo es una tira entre dos orillas (L y R) que van del origen a la inserción: de ahí salen su contorno, sus fibras
# (u constante), su relieve y sus tendones. El relieve de todo el cuerpo se ilumina como las figuras «Fibras». Medidas en centímetros: x desde el eje, y desde el piso.
import numpy as np
from PIL import Image, ImageDraw

F = np.float32
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def curva(p, n=240):
    """Curva suave por los puntos, con n muestras a la misma distancia."""
    p = np.asarray(p, float)
    if len(p) == 2: return p[0] + (p[1] - p[0]) * np.linspace(0, 1, n)[:, None]
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); s = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]; t0 = 0; e = lambda m, k: max(1e-6, np.linalg.norm(k - m)) ** 0.5
        t1 = t0 + e(a, b); t2 = t1 + e(b, c); t3 = t2 + e(c, d); t = np.linspace(t1, t2, 40, endpoint=i == len(q) - 3)[:, None]
        A1 = (t1 - t) / (t1 - t0) * a + (t - t0) / (t1 - t0) * b; A2 = (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * c; A3 = (t3 - t) / (t3 - t2) * c + (t - t2) / (t3 - t2) * d
        B1 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2; B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3
        s.append((t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2)
    s = np.vstack(s); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(s, axis=0), axis=1))]
    f = np.linspace(0, l[-1], n)
    return np.c_[np.interp(f, l, s[:, 0]), np.interp(f, l, s[:, 1])]

_T = np.random.default_rng(7).random((256, 256)).astype(F)
def ruido(a, b, sem=0):
    a = a + sem * 37.17; b = b + sem * 11.31; ia = np.floor(a).astype(int); ib = np.floor(b).astype(int); fa = (a - ia).astype(F); fb = (b - ib).astype(F)
    fa = fa * fa * (3 - 2 * fa); fb = fb * fb * (3 - 2 * fb); i0 = ia & 255; i1 = (ia + 1) & 255; j0 = ib & 255; j1 = (ib + 1) & 255
    return (_T[i0, j0] * (1 - fa) + _T[i1, j0] * fa) * (1 - fb) + (_T[i0, j1] * (1 - fa) + _T[i1, j1] * fa) * fb

def borroso(a, r):
    """Desenfoque casi gaussiano: tres pasadas de caja. r en px."""
    r = int(round(r))
    if r < 1: return a
    for _ in range(3):
        for eje in (0, 1):
            c = np.cumsum(np.pad(a, [(r + 1, r) if e == eje else (0, 0) for e in (0, 1)], mode='edge').astype(np.float64), axis=eje)
            n = a.shape[eje]
            a = ((np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=eje) - np.take(c, np.arange(0, n), axis=eje)) / (2 * r + 1)).astype(F)
    return a

FONDO, FASCIA, MUSCULO, PIEL, PELO, HUESO = 0, 1, 2, 3, 4, 5

class Lienzo:
    def __init__(s, k=8, x0=-46, x1=46, y0=-4, y1=185):
        s.k, s.x0, s.x1, s.y0, s.y1 = k, x0, x1, y0, y1
        s.w, s.hh = int((x1 - x0) * k), int((y1 - y0) * k); f = (s.hh, s.w)
        s.h = np.zeros(f, F); s.mat = np.zeros(f, np.uint8); s.zona = np.full(f, -1, np.int16); s.parte = np.zeros(f, np.uint8)
        s.ten = np.zeros(f, F); s.fib = np.zeros(f, F); s.orilla = np.ones(f, F); s.nombres = []; s.formas = []
    def X(s): return (np.arange(s.w) + 0.5) / s.k + s.x0
    def Y(s): return s.y1 - (np.arange(s.hh) + 0.5) / s.k
    def zona_de(s, n):
        if n not in s.nombres: s.nombres.append(n)
        return s.nombres.index(n)

    def forma(s, pts, mat=FASCIA, parte=1, h=0.0, espejo=True, cerrada=True):
        """Contorno cerrado del cuerpo de base (piel, fascia o hueso)."""
        for lado in ((1, -1) if espejo else (1,)):
            p = np.asarray(pts, float) * [lado, 1]
            c = curva(np.vstack([p, p[:1]]), 600) if cerrada else p
            im = Image.new('1', (s.w, s.hh)); ImageDraw.Draw(im).polygon([((x - s.x0) * s.k, (s.y1 - y) * s.k) for x, y in c], fill=1)
            m = np.asarray(im)
            s.mat[m] = mat; s.parte[m] = parte if lado > 0 or parte in (1, 5) else parte + 10; s.h[m] = h; s.zona[m] = -1; s.ten[m] = 0; s.fib[m] = 0; s.orilla[m] = 1
            if mat == FASCIA:
                yy, xx = np.nonzero(m); x, y = np.abs(xx / s.k + s.x0), s.y1 - yy / s.k; g = ruido((y + x * 0.55) * 2.4, (x - y * 0.4) / 5, 40) * 0.6 + ruido((y + x * 0.55) * 5.5, (x - y * 0.4) / 4, 41) * 0.4 - 0.5
                s.fib[yy, xx] = 0.30 * g; s.h[yy, xx] = h + 0.03 * g

    def tira(s, L, R, alto=1.0, zona=None, parte=1, mat=MUSCULO, cresta=0.5, cl=0.0, cr=0.0, forma=2.2, e0=0.05, e1=0.0, s0=0.42, s1=0.42, t0=0.06, t1=0.08, hilo=0.40, penado=0.0, eje=0.5,
             haces=0.0, hondo=0.085, sube=0.0, sem=0, espejo=True, suave=1.0, fibra=1.0, dentro=False, posa=0.94):
        for lado in ((1, -1) if espejo else (1,)):
            l, r = curva(np.asarray(L, float) * [lado, 1]), curva(np.asarray(R, float) * [lado, 1]); n = len(l)
            s.formas.append((l, r, zona))
            largo = (np.linalg.norm(np.diff(l, axis=0), axis=1).sum() + np.linalg.norm(np.diff(r, axis=0), axis=1).sum()) / 2; anchos = np.linalg.norm(r - l, axis=1); ancho = max(anchos.max(), 0.05)
            nv, nu = int(largo * s.k * 2.2) + 4, int(ancho * s.k * 2.2) + 4
            V, U = np.linspace(0, 1, nv), np.linspace(0, 1, nu)
            en = lambda c, v: np.stack([np.interp(v, np.linspace(0, 1, n), c[:, 0]), np.interp(v, np.linspace(0, 1, n), c[:, 1])], -1)
            P = en(l, V)[:, None] * (1 - U)[None, :, None] + en(r, V)[:, None] * U[None, :, None]
            ix = np.floor((P[..., 0] - s.x0) * s.k).astype(int); iy = np.floor((s.y1 - P[..., 1]) * s.k).astype(int)
            a0, a1, b0, b1 = max(0, iy.min() - 1), min(s.hh, iy.max() + 2), max(0, ix.min() - 1), min(s.w, ix.max() + 2)
            if a1 <= a0 or b1 <= b0: continue
            ok = (iy >= a0) & (iy < a1) & (ix >= b0) & (ix < b1); u = np.full((a1 - a0, b1 - b0), np.nan); v = u.copy()
            uu, vv = np.broadcast_to(U, ok.shape), np.broadcast_to(V[:, None], ok.shape); u[iy[ok] - a0, ix[ok] - b0] = uu[ok]; v[iy[ok] - a0, ix[ok] - b0] = vv[ok]
            hay = ~np.isnan(u); yy, xx = np.nonzero(hay); q = np.c_[(xx + b0 + 0.5) / s.k + s.x0, s.y1 - (yy + a0 + 0.5) / s.k]; pu, pv = u[hay], v[hay]
            dl, dr = np.gradient(l, 1 / (n - 1), axis=0), np.gradient(r, 1 / (n - 1), axis=0)
            for _ in range(2):   # al centro exacto de cada píxel
                A, B = en(l, pv), en(r, pv); Pu = B - A; Pv = en(dl, pv) * (1 - pu)[:, None] + en(dr, pv) * pu[:, None]; d = q - (A + Pu * pu[:, None])
                det = Pu[:, 0] * Pv[:, 1] - Pu[:, 1] * Pv[:, 0]; det = np.where(np.abs(det) < 1e-3, 1e-3 * np.sign(det + 1e-12), det)
                du, dv = (d[:, 0] * Pv[:, 1] - d[:, 1] * Pv[:, 0]) / det, (Pu[:, 0] * d[:, 1] - Pu[:, 1] * d[:, 0]) / det
                pu = pu + np.clip(du, -0.2, 0.2); pv = pv + np.clip(dv, -0.05, 0.05)
            m = (pu >= -0.002) & (pu <= 1.002) & (pv >= -0.002) & (pv <= 1.002); yy, xx, pu, pv = yy[m] + a0, xx[m] + b0, np.clip(pu[m], 0, 1).astype(F), np.clip(pv[m], 0, 1).astype(F)
            if dentro: m = s.mat[yy, xx] > 0; yy, xx, pu, pv = yy[m], xx[m], pu[m], pv[m]
            # fibras: hilos a lo largo, algo más finos dentro de haces; en los penados salen en diagonal desde el tendón central
            se = sem * 2 + (lado < 0); a, b = pu * ancho / hilo, pv * largo / 6.0
            if penado: lad = np.abs(pu - eje); a = (pv * largo * penado + lad * ancho * (1 - penado * 0.5)) / hilo; b = lad * ancho / 2.6 + (pu > eje) * 9
            a = a + 0.35 * ruido(pu * 3, pv * largo / 3, se + 5)
            f1 = ruido(a, b, se); f2 = ruido(a * 2.35 + 11, b * 1.7, se + 1); f0 = ruido(pu * ancho / 1.15 + 3, pv * largo / 9, se + 2)
            hebra = 0.55 * f1 + 0.3 * f2 + 0.3 * f0
            dom = np.where(pu < cresta, pu / max(cresta, 1e-3), (1 - pu) / max(1 - cresta, 1e-3)).clip(0, 1); base = np.where(pu < cresta, cl, cr); dom = base + (1 - base) * (1 - (1 - dom) ** forma) ** (1 / forma)
            env = (e0 + (1 - e0) * sstep(0, s0, pv)) * (e1 + (1 - e1) * sstep(0, s1, 1 - pv))
            alt = alto * dom * env
            if haces: g = np.abs(((pu * haces + 0.18 * (f0 - 0.5)) % 1) - 0.5) * 2; alt = alt - hondo * alto * sstep(0.55, 1.0, g) * sstep(0, 0.12, pv)
            irr = (f1 - 0.5) * 0.7 + (f0 - 0.5) * 1.1
            ten = np.maximum(1 - sstep(0.55, 1.35, pv / max(t0, 1e-4) + irr) if t0 > 0 else 0, 1 - sstep(0.55, 1.35, (1 - pv) / max(t1, 1e-4) + irr) if t1 > 0 else 0)
            if mat != MUSCULO: ten = np.ones_like(pu)
            alt = alt * (1 - 0.18 * ten) + 0.05 * suave * (hebra - 0.55) * (1 - 0.35 * ten) * fibra
            bor = np.minimum(np.minimum(np.where(cl > 0.6, 1, pu), np.where(cr > 0.6, 1, 1 - pu)) * np.interp(pv, np.linspace(0, 1, n), anchos), 9)   # cm a la orilla
            s.h[yy, xx] = sube + alt + posa * np.maximum(s.h[yy, xx], 0) * (1 - env) ** 1.5   # las puntas se posan sobre lo que tienen debajo, no se hunden
            s.mat[yy, xx] = mat; s.zona[yy, xx] = s.zona_de(zona) if zona else -1; s.parte[yy, xx] = parte if lado > 0 or parte in (1, 5) else parte + 10
            s.ten[yy, xx] = ten; s.fib[yy, xx] = (hebra - 0.55) * fibra; s.orilla[yy, xx] = sstep(0, 0.22, bor)

    def _caja(s, x0, x1, y0, y1):
        a0, a1 = max(0, int((s.y1 - y1) * s.k)), min(s.hh, int((s.y1 - y0) * s.k) + 2); b0, b1 = max(0, int((x0 - s.x0) * s.k)), min(s.w, int((x1 - s.x0) * s.k) + 2)
        return (slice(a0, max(a0, a1)), slice(b0, max(b0, b1)))
    def capsula(s, P, r, mat=PIEL, parte=7, sube=0.0, zona=None, espejo=True, aplana=1.0, encima=True):
        """Cadena redonda por los puntos P con radios r: dedos. Donde se cruzan gana la más alta."""
        for lado in ((1, -1) if espejo else (1,)):
            p = np.asarray(P, float) * [lado, 1]; rr = np.asarray(r, float); c = curva(p, 40) if len(p) > 2 else curva(p, 14); rs = np.interp(np.linspace(0, 1, len(c)), np.linspace(0, 1, len(rr)), rr); M = rs.max() + 0.2
            q = s._caja(c[:, 0].min() - M, c[:, 0].max() + M, c[:, 1].min() - M, c[:, 1].max() + M); X, Y = np.meshgrid(s.X()[q[1]], s.Y()[q[0]])
            if not X.size: continue
            alt = np.full(X.shape, -1.0)
            for i in range(len(c) - 1):
                d = c[i + 1] - c[i]; t = np.clip(((X - c[i, 0]) * d[0] + (Y - c[i, 1]) * d[1]) / max(1e-9, d @ d), 0, 1); R = rs[i] + (rs[i + 1] - rs[i]) * t
                e = 1 - ((X - c[i, 0] - d[0] * t) ** 2 + (Y - c[i, 1] - d[1] * t) ** 2) / R ** 2; alt = np.maximum(alt, np.where(e > 0, np.sqrt(np.maximum(e, 0)) * R * aplana, -1))
            m = alt >= 0; m = m if encima else m & ((s.mat[q] == 0) | (s.h[q] < sube + alt)); pa = parte if lado > 0 else parte + 10
            s.h[q] = np.where(m, sube + alt, s.h[q]); s.mat[q] = np.where(m, mat, s.mat[q]); s.parte[q] = np.where(m, pa, s.parte[q]); s.zona[q] = np.where(m, s.zona_de(zona) if zona else -1, s.zona[q])
            s.ten[q] = np.where(m, 0, s.ten[q]); s.fib[q] = np.where(m, 0, s.fib[q]); s.orilla[q] = np.where(m, 1, s.orilla[q])
    def cerrar(s, r=0.14):
        """Las rendijas entre músculos vecinos quedan como surco, no como puntos sueltos."""
        n = max(1, int(round(r * s.k))); m = s.mat == MUSCULO
        def dil(a, n):
            for _ in range(n):
                b = a.copy(); b[1:] |= a[:-1]; b[:-1] |= a[1:]; b[:, 1:] |= a[:, :-1]; b[:, :-1] |= a[:, 1:]; a = b
            return a
        falta = ~dil(~dil(m, n), n) & ~m & np.isin(s.mat, (FASCIA, FONDO)) & (s.mat != FONDO)
        for _ in range(n + 1):
            if not falta.any(): break
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                v = np.roll(m, (dy, dx), (0, 1)); q = falta & v & (s.mat != MUSCULO)
                for a in (s.h, s.zona, s.parte, s.ten): a[q] = np.roll(a, (dy, dx), (0, 1))[q]
                s.fib[q] = -0.03; s.orilla[q] = 0; s.mat[q] = MUSCULO
            m = s.mat == MUSCULO; falta &= ~m
    def bulto(s, x, y, rx, ry, alto, giro=0.0, partes=None, espejo=True, pot=2.0):
        """Sube o baja la superficie que ya está, con una campana suave."""
        for lado in ((1, -1) if espejo and abs(x) > 1e-6 else (1,)):
            q = s._caja(lado * x - 2.6 * max(rx, ry), lado * x + 2.6 * max(rx, ry), y - 2.6 * max(rx, ry), y + 2.6 * max(rx, ry)); X, Y = np.meshgrid(s.X()[q[1]] - lado * x, s.Y()[q[0]] - y)
            if not X.size: continue
            g = np.radians(giro) * lado; a, b = X * np.cos(g) + Y * np.sin(g), -X * np.sin(g) + Y * np.cos(g); e = alto * np.exp(-((np.abs(a / rx) ** pot + np.abs(b / ry) ** pot)))
            m = (s.mat[q] > 0) & (np.isin(s.parte[q], partes) if partes else True); s.h[q] = np.where(m, s.h[q] + e, s.h[q])
    def tinte(s, pts, v, ancho=0.12, espejo=True):
        """Línea oscura (v < 0) o clara sobre la piel: boca, párpados, uñas."""
        for lado in ((1, -1) if espejo else (1,)):
            c = curva(np.asarray(pts, float) * [lado, 1], 60); q = s._caja(c[:, 0].min() - 3 * ancho, c[:, 0].max() + 3 * ancho, c[:, 1].min() - 3 * ancho, c[:, 1].max() + 3 * ancho); X, Y = np.meshgrid(s.X()[q[1]], s.Y()[q[0]])
            if not X.size: continue
            d = np.full(X.shape, 9.0)
            for i in range(len(c)): d = np.minimum(d, np.hypot(X - c[i, 0], Y - c[i, 1]) + 0.6 * ancho * max(0, abs(i / 59 - 0.5) * 2 - 0.6))
            s.fib[q] += np.where(s.mat[q] > 0, v * np.exp(-(d / ancho) ** 2), 0)

def redondez(z, y_hombro=(131, 141), y_cadera=(70, 88)):
    """La forma grande: cada renglón de una parte se curva como un cilindro. Arriba de la axila brazo y torso son una sola; arriba de la entrepierna, las piernas y la cadera."""
    X = z.X().astype(F); Y = z.Y().astype(F); hay = z.mat > 0; p = z.parte
    def cil(m, prof, suaviza=2.2, pot=2.2):
        val = m.any(1)
        if not val.any(): return np.zeros_like(z.h)
        i0 = np.where(val, m.argmax(1), 0); i1 = np.where(val, z.w - 1 - m[:, ::-1].argmax(1), 0)
        c, w = (X[i0] + X[i1]) / 2, np.maximum((X[i1] - X[i0]) / 2 + 0.5 / z.k, 0.02)
        r = max(1, int(suaviza * z.k)); nuc = np.hanning(2 * r + 3); nuc /= nuc.sum(); pes = np.convolve(val, nuc, 'same').clip(1e-3)
        c2, w2 = np.convolve(c * val, nuc, 'same') / pes, np.maximum(np.convolve(w * val, nuc, 'same') / pes, 0.02)
        t = np.clip(np.abs(X[None] - c2[:, None]) / w2[:, None], 0, 1)
        prof = prof[:, None] if np.ndim(prof) else prof
        return np.where(m, np.sqrt(np.maximum(0, 1 - t ** pot)) * w2[:, None] * prof, 0).astype(F)
    en = lambda *a: np.isin(p, a) & hay
    sh, sc = sstep(*y_hombro, Y)[:, None].astype(F), sstep(*y_cadera, Y)[:, None].astype(F); B = np.zeros_like(z.h)
    tronco, hombros = en(1, 3, 13), en(1, 2, 12)
    ct, ch = cil(tronco, 0.60, pot=2.5), cil(hombros, 0.44)
    B = np.where(en(1), ct * (1 - sh) + ch * sh, B)
    mano, pie = 0.95 - 0.45 * sstep(93, 86, Y), 0.92 - 0.30 * sstep(11, 5, Y)   # la palma y el pie son más planos, sin corte en la muñeca ni en el tobillo
    for a in (2, 12): m = en(a, a + 2); B = np.where(m, cil(m, mano) * (1 - sh) + ch * sh, B)
    for a in (3, 13): m = en(a, a + 3); B = np.where(m, cil(m, pie) * (1 - sc) + ct * sc, B)
    m = en(5); B = np.where(m, cil(m, 0.85, 2.0, 2.3) + 2.0, B)   # la cabeza va adelante: su sombra cae en el cuello
    return B
