/**
 * Los nombres del catálogo publicado (spec 048): registro ↔ manifests ↔ índice.
 *
 * Los manifests se regeneran desde scripts/data/nombres.json. Si alguien edita un
 * JSON a mano, corre un script y no el otro, o aprueba algo que no cumple la guía
 * de copy, se ve acá y no en la tienda.
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LARGO_ALT,
  LARGO_NOMBRE,
  MAX_TAGS,
  PALABRAS_VACIAS,
  PROHIBIDAS,
  TOPE_ERRORES,
  derivar,
  validar
} from '../../../scripts/nombres.mjs';
import { tieneFondo } from '../../../scripts/lib/webp.mjs';
import { USOS } from './buscarDisenos.js';
import { itemDeIndice } from './indiceBuscador.js';
import { archivoFicha, archivoRedes, slugDiseno, urlImagen } from './nombreDiseno.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DATA = join(ROOT, 'frontend', 'public', 'data');
const leer = (p) => JSON.parse(readFileSync(p, 'utf8'));
const { disenos: registro, _meta } = leer(join(ROOT, 'scripts', 'data', 'nombres.json'));

const publicados = new Map(); // "anime/20" → ítem del manifest
for (const { slug } of leer(join(DATA, 'catalog.json'))) {
  for (const it of leer(join(DATA, `${slug}.json`))) publicados.set(`${slug}/${it.id.split('-').pop()}`, it);
}
const conNombre = [...publicados].filter(([, it]) => it.nombre);
/** Las claves que no cumplen: en el error se lee cuáles, y no "false". */
const fallan = (f) => conNombre.filter(([k, it]) => !f(it, k)).map(([k]) => k);

describe('registro ↔ manifests', () => {
  it('la tarjeta sabe qué imágenes traen fondo, en la grilla y en el buscador', () => {
    const { c } = leer(join(DATA, 'buscador.json'));
    const enIndice = Object.entries(c).flatMap(([cat, l]) => l.filter((f) => f[4]).map(([n]) => `${cat}/${n}`));
    expect(enIndice.sort()).toEqual([...publicados].filter(([, it]) => it.fondo).map(([k]) => k).sort());
    // Son recortes desde la spec 048 E-3: si vuelven a ser miles, alguien pisó
    // `public/stickers` con los originales de fondo gris.
    expect(enIndice.length).toBeLessThan(100);
  });
  // Meta y WhatsApp usan esta carpeta. Si falta un archivo, sale sin foto; y si es
  // transparente, Netlify lo pasa a JPG sobre negro.
  it('cada diseño tiene su imagen con fondo para redes, y ninguna sobra', () => {
    const redes = join(ROOT, 'frontend', 'public', 'redes');
    const hay = readdirSync(redes).flatMap((c) => readdirSync(join(redes, c)).filter((f) => f.endsWith('.webp')).map((f) => `/redes/${c}/${f}`));
    const esperadas = [...publicados.values()].map((it) => archivoRedes(it.file));
    expect(hay.sort()).toEqual(esperadas.sort());
    expect(hay.filter((f) => !tieneFondo(join(ROOT, 'frontend', 'public', f)))).toEqual([]);
  });
  it('cada entrada del registro es un diseño publicado', () => {
    expect(Object.keys(registro).filter((k) => !publicados.has(k))).toEqual([]);
  });
  it('solo lo aprobado tiene nombre, y es el del registro (RF-G2, RF-G9)', () => {
    expect(fallan((it, k) => registro[k]?.estado === 'aprobado' && registro[k].nombre === it.nombre)).toEqual([]);
    const faltan = Object.keys(registro).filter((k) => registro[k].estado === 'aprobado' && !publicados.get(k).nombre);
    expect(faltan).toEqual([]);
  });
  it('informa cuántos quedan sin nombre', () => {
    // No es un error: un diseño nuevo puede salir sin nombre y se ve "Anime #20".
    const sin = [...publicados].filter(([, it]) => !it.nombre).map(([k]) => k);
    if (sin.length) console.info(`[nombres] ${sin.length} diseños sin nombre: ${sin.slice(0, 10).join(', ')}`);
    expect(conNombre.length).toBeGreaterThan(6000);
  });
  it('el índice del buscador tiene los mismos nombres', () => {
    const { c } = leer(join(DATA, 'buscador.json'));
    const enIndice = Object.entries(c).flatMap(([cat, l]) => l.map(([n, nombre]) => `${cat}/${n} ${nombre}`));
    expect(enIndice.sort()).toEqual(conNombre.map(([k, it]) => `${k} ${it.nombre}`).sort());
  });
  it('el archivo de cada diseño lleva su nombre de hoy y existe', () => {
    // Corregir un nombre sin correr renombrar-stickers.mjs deja el archivo con el
    // nombre viejo, y el buscador arma la dirección con el nuevo.
    const mal = [...publicados].filter(([k, it]) =>
      it.file !== urlImagen(k.split('/')[0], it) || !existsSync(join(ROOT, 'frontend', 'public', it.file)));
    expect(mal.map(([k]) => k)).toEqual([]);
  });
  it('el buscador arma la misma dirección de imagen que el manifest', () => {
    const { c } = leer(join(DATA, 'buscador.json'));
    const mal = Object.entries(c).flatMap(([cat, l]) =>
      l.filter(([num, nombre]) => itemDeIndice({ cat, num, nombre }).file !== publicados.get(`${cat}/${num}`).file)
        .map(([num]) => `${cat}/${num}`));
    expect(mal).toEqual([]);
  });
});

describe('reglas de los nombres publicados', () => {
  it('largo, palabras vacías y guía de copy (RF-N1, N2, N8)', () => {
    expect(fallan((it) => it.nombre.length <= LARGO_NOMBRE && !PALABRAS_VACIAS.test(it.nombre))).toEqual([]);
    expect(fallan((it) => ![it.nombre, it.alt, ...it.tags].some((t) => PROHIBIDAS.test(t)))).toEqual([]);
    expect(fallan((it) => validar(it).length === 0)).toEqual([]);
  });
  it('de 1 a 8 tags en minúscula, sin usos ni palabras vacías (RF-N4)', () => {
    expect(fallan((it) => it.tags.length >= 1 && it.tags.length <= MAX_TAGS)).toEqual([]);
    expect(fallan((it) => it.tags.every((t) => t === t.toLowerCase() && !USOS.has(t) && !PALABRAS_VACIAS.test(t)))).toEqual([]);
  });
  it('alt de hasta 125 caracteres (RF-N5)', () => {
    expect(fallan((it) => it.alt && it.alt.length <= LARGO_ALT)).toEqual([]);
  });
  it('el slug es el del nombre y la URL no se repite en la categoría (RF-N7)', () => {
    expect(fallan((it) => it.slug === slugDiseno(it.nombre))).toEqual([]);
    const urls = conNombre.map(([k, it]) => `${k.split('/')[0]}/${archivoFicha(it)}`);
    expect(new Set(urls).size).toBe(urls.length);
  });
  it('ninguna categoría se aprobó con más de 5 % de errores en su muestra (RF-G4)', () => {
    for (const [cat, n] of Object.entries(_meta.muestra.errores)) {
      if (n !== 'entera') expect(n / _meta.muestra.diseños[cat], cat).toBeLessThanOrEqual(TOPE_ERRORES);
    }
  });
});

describe('derivar', () => {
  const sin = {
    categorias: { anime: { marca: true, tags: ['anime'] }, flores: { marca: false, tags: ['flor'] } },
    terminos: { goku: ['dragon ball', 'termo'] },
    marcas: ['nike'],
    frase: ['no']
  };
  it('suma sinónimos por palabra entera, sin usos', () => {
    expect(derivar('Goku Niño', 'anime', sin)).toEqual({ tags: ['dragon ball', 'anime'], alt: 'Calco de Goku Niño, categoría Anime', marca: true });
    expect(derivar('Gokuyama', 'anime', sin).tags).toEqual(['anime']);
  });
  it('una marca en una categoría sin marca se detecta por el nombre', () => {
    expect(derivar('Rosa', 'flores', sin).marca).toBe(false);
    expect(derivar('Rosa Nike', 'flores', sin).marca).toBe(true);
  });
});

/**
 * Meta sigue cada producto por su SKU: si un número cambia de dueño, el historial
 * de un diseño pasa a otro y los anuncios muestran cualquier cosa. El registro
 * solo puede CRECER respecto de lo publicado.
 */
describe('registro de SKUs (RNF-7)', () => {
  let publicado = null;
  try {
    publicado = JSON.parse(
      execFileSync('git', ['show', 'origin/main:frontend/public/data/skus.json'], { cwd: ROOT, maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] })
    ).byKey;
  } catch {
    // Netlify clona sin origin/main. El control que importa es el del pre-push.
  }
  it.skipIf(!publicado)('ningún SKU publicado cambió ni desapareció', () => {
    const { byKey } = leer(join(DATA, 'skus.json'));
    expect(Object.keys(publicado).filter((k) => byKey[k] !== publicado[k])).toEqual([]);
    expect(new Set(Object.values(byKey)).size).toBe(Object.keys(byKey).length);
  });
});
