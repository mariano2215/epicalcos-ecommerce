#!/usr/bin/env python3
"""
enderezar-stickers.py
Endereza los calcos que vinieron acostados, de cabeza o torcidos.

Muchos recortes transparentes salieron de planchas de impresión, donde se giran
para aprovechar el papel: el comprador veía a Boo acostada o un "NO BAD VIBES"
patas para arriba. El ángulo de cada uno se decidió MIRÁNDOLO y está en
data/enderezados.json: {"disney/1": [grados a favor del reloj, md5]}.

El md5 es el del archivo torcido. Es lo que permite correr esto dos veces sin
girar de nuevo lo que ya quedó derecho. Para sumar uno nuevo:
    python3 scripts/enderezar-stickers.py --sumar anime/120 90
    python3 scripts/enderezar-stickers.py
Requiere Pillow. Después: build-portadas.mjs.
"""
import hashlib, importlib.util, json, os, re, sys
from multiprocessing import Pool
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
_s = importlib.util.spec_from_file_location('encuadrar', os.path.join(AQUI, 'encuadrar-stickers.py'))
encuadrar = importlib.util.module_from_spec(_s); _s.loader.exec_module(encuadrar)
RAIZ = encuadrar.RAIZ
LISTA = os.path.join(AQUI, 'data', 'enderezados.json')
GIROS = {90: Image.ROTATE_270, 180: Image.ROTATE_180, -90: Image.ROTATE_90}  # PIL gira al revés


def md5(ruta):
    with open(ruta, 'rb') as f:
        return hashlib.md5(f.read()).hexdigest()


def archivo(clave):
    cat, n = clave.split('/')
    d = os.path.join(RAIZ, cat)
    return next((os.path.join(d, f) for f in os.listdir(d) if re.search(rf'(^|-){n}\.webp$', f)), None)


def girar(tarea):
    clave, grados, huella = tarea
    ruta = archivo(clave)
    if not ruta:
        return clave, 'falta'
    if md5(ruta) != huella:
        return clave, 'ya estaba'
    with Image.open(ruta) as im0:
        im = im0.convert('RGBA')
    # Los giros rectos no pierden calidad; los otros sí interpolan.
    im = im.transpose(GIROS[grados]) if grados in GIROS else im.rotate(-grados, expand=True, resample=Image.BICUBIC)
    encuadrar.recortar_alfa(im).save(ruta, 'WEBP', quality=88, method=5)
    return clave, 'girado'


def escribir(d):
    with open(LISTA, 'w') as f:
        f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(d[k])}' for k in d) + '\n}\n')


if __name__ == '__main__':
    with open(LISTA) as f:
        datos = json.load(f)
    if '--sumar' in sys.argv:
        clave, grados = sys.argv[sys.argv.index('--sumar') + 1:][:2]
        datos[clave] = [int(grados), md5(archivo(clave))]
        escribir(datos)
        sys.exit(f'{clave}: anotado con {grados}°')
    with Pool(max(2, (os.cpu_count() or 4) - 2)) as p:
        res = p.map(girar, [(k, g, h) for k, (g, h) in datos.items()], chunksize=4)
    for que in ('girado', 'ya estaba', 'falta'):
        n = [k for k, r in res if r == que]
        print(f'{que}: {len(n)}' + (f' → {", ".join(n)}' if que == 'falta' and n else ''))
