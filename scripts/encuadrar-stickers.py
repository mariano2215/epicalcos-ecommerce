#!/usr/bin/env python3
"""
encuadrar-stickers.py
Agranda los diseños que venían chiquitos en el medio de un cuadro gris.

Más de la mitad del catálogo son fotos de 600x600 con el calco sobre un gris
parejo, y en muchas el calco ocupa la mitad del cuadro o menos: en la tarjeta del
celular (~110 px) quedaba de 50 px y no se distinguía. Acá se recorta el gris
sobrante, en cuadrado y centrado en el dibujo, y se lleva a 600x600 (Meta pide
500 como mínimo). El dibujo no se deforma ni se le cambia el color.

No toca los recortes con transparencia: ya vienen ajustados al dibujo.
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
        if im0.mode != 'RGB':
            return ruta, None
        im = im0.copy()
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
    print(f'{len(res)} imágenes · {len(con)} con fondo claro · {sum(v[2] for _, v in con)} agrandadas{" (simulado)" if dry else ""}')
    if '--json' in sys.argv:
        json.dump({os.path.relpath(r, RAIZ): v for r, v in con}, sys.stdout)
