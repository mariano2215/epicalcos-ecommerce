#!/usr/bin/env python3
"""
build-redes.py
La versión CON FONDO de cada diseño, para lo que se ve fuera de la tienda.

Desde el 28/12/2026 (spec 048, E-3) `public/stickers` son recortes transparentes.
Meta y WhatsApp reciben JPG, que no tiene transparencia, y Netlify la rellena de
NEGRO sin opción de cambiarlo: el catálogo entero de Meta habría quedado sobre
negro. `public/redes/<cat>/<archivo>.webp` es el mismo diseño, con el mismo nombre,
sobre el gris del catálogo.

Este script pone al día la carpeta: crea las que faltan, renombra las que cambiaron
de nombre y borra las de diseños que ya no están. Las que existen NO se rehacen: las
que venían con fondo de fábrica son la foto original, mejor que una aplanada. Si a
un diseño se le cambió el dibujo, pasarlo como argumento para rehacer la suya.

Uso:   python3 scripts/build-redes.py [cat/n ...]
Requiere Pillow. Correr después de renombrar-stickers.mjs.
"""
import os, re, sys
from PIL import Image

PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'frontend', 'public')
STICKERS, REDES = os.path.join(PUBLIC, 'stickers'), os.path.join(PUBLIC, 'redes')
GRIS = (248, 248, 248)  # PORTADA_BG de lib/portadas.js


def por_numero(d):
    """{ '22': 'goku-22.webp' }: el número es lo único que no cambia nunca."""
    if not os.path.isdir(d):
        return {}
    return {m[1]: f for f in os.listdir(d) if (m := re.search(r'(\d+)\.webp$', f))}


def aplanar(origen, destino):
    im = Image.open(origen).convert('RGBA')
    fondo = Image.new('RGBA', im.size, GRIS + (255,))
    fondo.alpha_composite(im)
    fondo.convert('RGB').save(destino, 'WEBP', quality=84, method=4)


if __name__ == '__main__':
    rehacer = set(sys.argv[1:])
    n = dict(creadas=0, renombradas=0, borradas=0)
    cats = {d for r in (STICKERS, REDES) if os.path.isdir(r) for d in os.listdir(r) if os.path.isdir(os.path.join(r, d))}
    for cat in sorted(cats):
        ds, dr = os.path.join(STICKERS, cat), os.path.join(REDES, cat)
        hay, tengo = por_numero(ds), por_numero(dr)
        os.makedirs(dr, exist_ok=True)
        for num, f in tengo.items():
            if num not in hay:
                os.remove(os.path.join(dr, f)); n['borradas'] += 1
        for num, f in hay.items():
            destino = os.path.join(dr, f)
            if num not in tengo or f'{cat}/{num}' in rehacer:
                if num in tengo and tengo[num] != f:
                    os.remove(os.path.join(dr, tengo[num]))
                aplanar(os.path.join(ds, f), destino); n['creadas'] += 1
            elif tengo[num] != f:
                os.rename(os.path.join(dr, tengo[num]), destino); n['renombradas'] += 1
    print('[redes]', ' · '.join(f'{v} {k}' for k, v in n.items()))
