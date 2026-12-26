#!/usr/bin/env python3
"""
encuadrar-stickers.py
Agranda los diseños que venían chiquitos en el medio de un cuadro gris.

Más de la mitad del catálogo son fotos de 600x600 con el calco sobre un gris
parejo, y en muchas el calco ocupa la mitad del cuadro o menos: en la tarjeta del
celular (~110 px) quedaba de 50 px y no se distinguía. Acá se recorta el gris
sobrante, en cuadrado y centrado en el dibujo, y se lleva a 600x600 (Meta pide
500 como mínimo). El dibujo no se deforma ni se le cambia el color.

A los recortes con transparencia les saca el margen vacío, que hacía lo mismo:
un personaje de 200 px perdido en un cuadro de 600.
Correrlo dos veces no hace nada la segunda: el dibujo ya llena el cuadro.

Uso:   python3 scripts/encuadrar-stickers.py [--dry] [cat/n ...]
Requiere Pillow. Después: build-portadas.mjs.
"""
import json, os, re, sys
from multiprocessing import Pool
from PIL import Image, ImageChops, ImageFilter

RAIZ = os.environ.get('STICKERS_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'frontend', 'public', 'stickers')
LADO = 600
AIRE = 0.04      # margen a cada lado del dibujo
LLENO = 0.86     # si el dibujo ya ocupa esto, se deja como está
CELDA = 6        # la máscara se mira en celdas de 6 px


def mascara(im):
    """Celdas con dibujo. Se buscan BORDES y no "distinto del gris": el fondo a
    veces es un degradé, y el borde blanco del calco es casi del mismo tono."""
    m = None
    for c in im.convert('RGB').split():
        d = ImageChops.subtract(c.filter(ImageFilter.MaxFilter(3)), c.filter(ImageFilter.MinFilter(3)))
        m = d if m is None else ImageChops.lighter(m, d)
    w, h = m.size
    # El marco se ignora: algunas fotos traen una línea de 1 px en el canto.
    m.paste(0, (0, 0, w, 3)); m.paste(0, (0, h - 3, w, h)); m.paste(0, (0, 0, 3, h)); m.paste(0, (w - 3, 0, w, h))
    return m


def agrupar(vivas):
    """Celdas vecinas juntas: cada grupo es un pedazo del dibujo."""
    grupos, vistas = [], set()
    for k in vivas:
        if k in vistas:
            continue
        pila, g = [k], []
        vistas.add(k)
        while pila:
            cx, cy = pila.pop()
            g.append((cx, cy))
            for dx in (-2, -1, 0, 1, 2):
                for dy in (-2, -1, 0, 1, 2):
                    n = (cx + dx, cy + dy)
                    if n in vivas and n not in vistas:
                        vistas.add(n); pila.append(n)
        grupos.append(g)
    return grupos


def caja_alfa(im):
    """(caja del dibujo, motas borradas) de un recorte transparente. Una mota es
    una basurita del recorte: 3 celdas o menos, lejos del dibujo."""
    a = im.getchannel('A').point(lambda v: 255 if v > 20 else 0)
    w, h = im.size
    # Achicar con MAX deja una celda viva si adentro hay un solo píxel visible.
    chico = a.resize((-(-w // CELDA), -(-h // CELDA)), Image.BOX).point(lambda v: 255 if v else 0)
    px = chico.load()
    vivas = {(x, y) for y in range(chico.size[1]) for x in range(chico.size[0]) if px[x, y]}
    if not vivas:
        return None, 0
    grupos = sorted(agrupar(vivas), key=len, reverse=True)
    firmes, cajas, motas = [], [], 0
    for g in grupos:
        if firmes and len(g) <= 3:
            x, y = g[0]
            d = min(max(x0 - x, x - x1, y0 - y, y - y1, 0) for x0, y0, x1, y1 in cajas)
            if d * CELDA > 0.06 * max(w, h):
                motas += 1
                continue
        firmes.append(g)
        xs, ys = [c[0] for c in g], [c[1] for c in g]
        cajas.append((min(xs), min(ys), max(xs), max(ys)))
    limpio = Image.new('L', chico.size, 0)
    lp = limpio.load()
    for g in firmes:
        for x, y in g:
            lp[x, y] = 255
    limpio = limpio.resize((chico.size[0] * CELDA, chico.size[1] * CELDA), Image.NEAREST).crop((0, 0, w, h))
    return ImageChops.multiply(a, limpio).getbbox(), motas


def recortar_alfa(im):
    """El dibujo sin margen vacío. Si quedó chico se lleva a LADO (hasta 2,5x)."""
    b, _ = caja_alfa(im)
    if not b:
        return im
    # 2 px de aire: el borde suavizado no queda cortado al ras.
    out = Image.new('RGBA', (b[2] - b[0] + 4, b[3] - b[1] + 4), (0, 0, 0, 0))
    out.paste(im.crop(b), (2, 2))
    k = min(2.5, LADO / max(out.size))
    if k > 1:
        out = out.resize((round(out.size[0] * k), round(out.size[1] * k)), Image.LANCZOS)
    return out


def caja(im):
    """(caja del dibujo, motas ignoradas). Una mota es un puntito casi invisible
    suelto lejos del dibujo (suciedad del jpg): si contara, no se podría recortar."""
    m = mascara(im)
    w, h = m.size
    gw, gh = -(-w // CELDA), -(-h // CELDA)
    px = m.load()
    vivas = {}
    for y in range(h):
        for x in range(w):
            v = px[x, y]
            if v > 9:
                k = (x // CELDA, y // CELDA)
                if v > vivas.get(k, 0):
                    vivas[k] = v
    grupos = agrupar(vivas)
    firmes = [g for g in grupos if len(g) > 6 or max(vivas[k] for k in g) > 60]
    motas = len(grupos) - len(firmes)
    if not firmes:
        return None, motas
    xs = [c[0] for g in firmes for c in g]; ys = [c[1] for g in firmes for c in g]
    return (min(xs) * CELDA, min(ys) * CELDA, min(w, (max(xs) + 1) * CELDA), min(h, (max(ys) + 1) * CELDA)), motas


def fondo_claro(im):
    """Mediana del canto, o None si el canto no es un gris claro."""
    w, h = im.size
    px = im.load()
    canto = [px[x, y] for x in range(0, w, 6) for y in (1, h - 2)] + [px[x, y] for y in range(0, h, 6) for x in (1, w - 2)]
    med = tuple(sorted(c[i] for c in canto)[len(canto) // 2] for i in range(3))
    return med if min(med) >= 225 and max(med) - min(med) <= 8 else None


def trabajar(args):
    ruta, dry = args
    with Image.open(ruta) as im0:
        im = im0.copy()
    if im.mode == 'RGBA':
        b, motas = caja_alfa(im)
        if not b:
            return ruta, None
        ocupa = max((b[2] - b[0]) / im.size[0], (b[3] - b[1]) / im.size[1])
        if ocupa < LLENO and not dry:
            recortar_alfa(im).save(ruta, 'WEBP', quality=88, method=5)
        return ruta, (ocupa, motas, ocupa < LLENO)
    if im.mode != 'RGB':
        return ruta, None
    gris = fondo_claro(im)
    if not gris:
        return ruta, None
    b, motas = caja(im)
    if not b:
        return ruta, None
    lado = max(b[2] - b[0], b[3] - b[1])
    ocupa = lado / max(im.size)
    if ocupa >= LLENO:
        return ruta, (ocupa, motas, False)
    if not dry:
        q = round(lado * (1 + 2 * AIRE))
        x, y = (b[0] + b[2] - q) // 2, (b[1] + b[3] - q) // 2
        # Se corre hacia adentro antes que rellenar: el gris original no deja costura.
        x = max(0, min(x, im.size[0] - q)) if q <= im.size[0] else x
        y = max(0, min(y, im.size[1] - q)) if q <= im.size[1] else y
        out = Image.new('RGB', (q, q), gris)
        out.paste(im, (-x, -y))
        out = out.resize((LADO, LADO), Image.LANCZOS)
        if LADO / q > 1.5:
            out = out.filter(ImageFilter.UnsharpMask(radius=1.6, percent=60, threshold=3))
        out.save(ruta, 'WEBP', quality=84, method=5)
    return ruta, (ocupa, motas, True)


if __name__ == '__main__':
    dry = '--dry' in sys.argv
    pedidos = set(a for a in sys.argv[1:] if '/' in a)
    tareas = []
    for cat in sorted(os.listdir(RAIZ)):
        d = os.path.join(RAIZ, cat)
        if not os.path.isdir(d):
            continue
        for f in sorted(os.listdir(d)):
            m = re.search(r'(\d+)\.webp$', f)
            if m and (not pedidos or f'{cat}/{m[1]}' in pedidos):
                tareas.append((os.path.join(d, f), dry))
    with Pool(max(2, (os.cpu_count() or 4) - 2)) as p:
        res = p.map(trabajar, tareas, chunksize=20)
    con = [(r, v) for r, v in res if v]
    print(f'{len(res)} imágenes · {len(con)} revisadas · {sum(v[2] for _, v in con)} agrandadas{" (simulado)" if dry else ""}')
    if '--json' in sys.argv:
        json.dump({os.path.relpath(r, RAIZ): v for r, v in con}, sys.stdout)
