# Luz de estudio sobre el relieve: una principal suave arriba a la izquierda, relleno al frente y dos contraluces en la orilla (para que se despegue del negro).
import numpy as np
from motor import *

def lin(h): h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)

def sombras(z, H, dirx, diry, sube, pasos=(0.25, 0.5, 0.9, 1.4, 2.1, 3.0, 4.2, 5.8), dura=1.1):
    s = np.zeros_like(H)
    for d in pasos:
        dx, dy = int(round(dirx * d * z.k)), int(round(-diry * d * z.k))
        t = np.zeros_like(H); a = H[max(0, dy):z.hh + min(0, dy), max(0, dx):z.w + min(0, dx)]; t[max(0, -dy):z.hh - max(0, dy), max(0, -dx):z.w - max(0, dx)] = a
        s = np.maximum(s, np.clip((t - H - sube * d) / (0.25 + 0.18 * d) , 0, 1))
    return 1 - np.clip(s * dura, 0, 1)

def escala(L, paradas):
    """Tono (0 a 1) → color, entre paradas."""
    x = [q[0] for q in paradas]; c = np.array([[int(q[1][i:i + 2], 16) / 255 for i in (1, 3, 5)] for q in paradas])
    return np.stack([np.interp(L, x, c[:, j]) for j in range(3)], -1).astype(F)
GRIS = [(0, '#000000'), (0.12, '#141414'), (0.35, '#4c4c4c'), (0.62, '#9d9d9d'), (0.85, '#dadada'), (1, '#fbfbfb')]
VERDE = [(0, '#00120b'), (0.12, '#04301f'), (0.35, '#0f7a50'), (0.60, '#3ccf8e'), (0.85, '#8df0c3'), (1, '#e2fff2')]
GRIS_C = [(0, '#2c2c2c'), (0.2, '#5e5e5e'), (0.45, '#989898'), (0.70, '#cfcfcf'), (1, '#fafafa')]
VERDE_C = [(0, '#032417'), (0.2, '#084c30'), (0.45, '#0f7a4c'), (0.70, '#2fa873'), (1, '#b9ecd4')]

def iluminar(z, claro=False):
    k = z.k; hay = z.mat > 0; B = redondez(z); H = np.where(hay, B + z.h, 0).astype(F)
    if k >= 7: H = np.where(hay, borroso(H * 1.0, max(1, 0.075 * k)) / np.maximum(borroso(hay.astype(F), max(1, 0.075 * k)), 0.3), 0)   # sin escalones de píxel en las orillas
    # donde un músculo pasa a otro, el relieve se suaviza un poco más: una orilla casi vertical no debe verse punteada
    ids = z.zona.astype(np.int32) * 8 + z.mat; e = np.zeros_like(hay); e[1:] |= ids[1:] != ids[:-1]; e[:, 1:] |= ids[:, 1:] != ids[:, :-1]
    E = np.clip(borroso(e.astype(F), 2) * 4, 0, 1); H2 = np.where(hay, borroso(H, 0.14 * k) / np.maximum(borroso(hay.astype(F), 0.14 * k), 0.3), 0); H = (H * (1 - E) + H2 * E).astype(F)
    gy, gx = np.gradient(H); gx, gy = gx * k, -gy * k; lim = 2.6
    m = np.sqrt(gx ** 2 + gy ** 2); f = np.where(m > lim, lim / np.maximum(m, 1e-6), 1); gx, gy = gx * f, gy * f
    # el contraluz sigue la forma grande del cuerpo, no cada músculo: si no, enciende los bordes de adentro
    Bs = borroso(B, 0.25 * k); by, bx = np.gradient(Bs); bx, by = bx * k, -by * k; bz = 1 / np.sqrt(bx ** 2 + by ** 2 + 1); bnx, bny = -bx * bz, -by * bz
    nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); nx, ny = -gx * nz, -gy * nz; hm = hay.astype(F); ao = np.ones_like(H)
    for r, w in ((0.25, 0.50), (0.7, 0.45), (2.0, 0.35)):   # rincones: donde el vecindario está más alto
        hb = borroso(H, r * k / 1.7) / np.maximum(borroso(hm, r * k / 1.7), 1e-3); ao *= 1 - w * np.clip((hb - H) / (r * 0.6), 0, 1)
    ao *= 0.66 + 0.34 * borroso(z.orilla, 1)
    def dif(x, y, w, env=0.12): n = np.sqrt(x * x + y * y + w * w); return np.clip(((nx * x + ny * y + nz * w) / n + env) / (1 + env), 0, 1)
    esp = lambda x, y, w, e: np.clip((nx * x + ny * y + nz * (w + 1)) / np.sqrt(x * x + y * y + (w + 1) ** 2), 0, 1) ** e
    sh = borroso(sombras(z, H, -0.40, 0.75, 0.90), 0.14 * k); ten, fib = z.ten, z.fib; mus = z.mat == MUSCULO
    if claro:
        luz = 0.62 * dif(-0.45, 0.70, 0.62, 0.2) * (0.5 + 0.5 * sh) + 0.36 * dif(0.6, 0.15, 0.75, 0.2) + 0.10; luz *= (0.40 + 0.60 * ao) * (0.55 + 0.45 * nz); bri = 0.10 * esp(-0.45, 0.70, 0.62, 18) * sh * ao
        alb = {FASCIA: 1.04, MUSCULO: 0.86, PIEL: 0.95, PELO: 0.12, HUESO: 1.08}; tend = 1.10
    else:
        contra = np.clip(np.abs(bnx) * 1.15 + 0.30 * bny, 0, 1.2) * np.clip((1 - bz) * 1.7, 0, 1) ** 1.5 * (0.55 + 0.45 * np.clip(np.sign(bnx) * nx + 0.5, 0, 1))
        luz = 0.92 * dif(-0.38, 0.78, 0.52) ** 1.25 * (0.28 + 0.72 * sh) + 0.13 * dif(0.7, 0.0, 0.7) + 0.03 ; luz *= 0.22 + 0.78 * ao; luz += 0.50 * contra * (0.30 + 0.70 * ao)
        bri = (0.13 * esp(-0.38, 0.78, 0.52, 16) + 0.05 * esp(-0.38, 0.78, 0.52, 4)) * sh * ao
        alb = {FASCIA: 0.90, MUSCULO: 0.74, PIEL: 0.80, PELO: 0.09, HUESO: 0.92}; tend = 0.98
    a = np.zeros_like(H)
    for q, v in alb.items(): a[z.mat == q] = v
    a = np.where(mus, a * (1 - ten) + tend * ten, a)
    L = (a * (1 + 0.75 * fib) * luz + bri).clip(0, 1); Lv = ((0.86 if claro else 0.78) * (1 + 1.5 * fib) * luz * 1.05 + bri * 0.8).clip(0, 1)
    return dict(L=L.astype(F), Lv=Lv.astype(F), ten=ten, mus=mus, hay=hay, ao=ao)

def gris(d, claro=False): return escala(d['L'], GRIS_C if claro else GRIS)
def verde(d, claro=False): return escala(d['Lv'], VERDE_C if claro else VERDE)
