"""Genera los íconos de la app (npm run iconos). Requiere Pillow.
Diseño propio: fondo azul noche con degradado y tres arcos (entreno, macros, descanso)."""
from PIL import Image, ImageDraw, ImageFilter

def icono(tam, margen_seguro=0.0):
    escala = 4
    t = tam * escala
    img = Image.new("RGB", (t, t), "#070d1a")
    d = ImageDraw.Draw(img)
    for y in range(t):                                   # degradado vertical
        k = y / t
        r, g, b = int(7 + 14 * k), int(13 + 26 * k), int(26 + 46 * k)
        d.line([(0, y), (t, y)], fill=(r, g, b))
    brillo = Image.new("RGBA", (t, t), (0, 0, 0, 0))     # halo azul
    ImageDraw.Draw(brillo).ellipse([t * .15, t * .1, t * .85, t * .8], fill=(77, 163, 255, 70))
    img.paste(brillo.filter(ImageFilter.GaussianBlur(t * .12)), (0, 0), brillo.filter(ImageFilter.GaussianBlur(t * .12)))
    d = ImageDraw.Draw(img)
    zona = t * (1 - 2 * margen_seguro)
    c = t / 2
    grosor = int(zona * 0.075)
    colores = ["#4da3ff", "#7cc4ff", "#3ddc97"]
    for i, col in enumerate(colores):
        rad = zona * (0.34 - i * 0.1)
        caja = [c - rad, c - rad, c + rad, c + rad]
        inicio = -90 + i * 25
        d.arc(caja, start=inicio, end=inicio + 250 - i * 40, fill=col, width=grosor)
    return img.resize((tam, tam), Image.LANCZOS)

icono(180).save("iconos/apple-touch-icon.png")
icono(192).save("iconos/icon-192.png")
icono(512).save("iconos/icon-512.png")
icono(512, margen_seguro=0.1).save("iconos/icon-maskable-512.png")
print("íconos listos")
