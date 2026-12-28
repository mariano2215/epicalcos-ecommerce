import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { portadaDe, rotacionesSinRepetir } from './portadas.js';
import { numDeArchivo } from './nombreDiseno.js';
import { searchCatalog } from './searchCatalog.js';
import { CATEGORIES } from '../data/categories.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA = join(__dirname, '..', '..', 'public', 'data');
const catalog = JSON.parse(readFileSync(join(DATA, 'catalog.json'), 'utf8'));
const duplicados = JSON.parse(readFileSync(join(DATA, 'duplicados.json'), 'utf8'));
const portadas = JSON.parse(readFileSync(join(DATA, 'portadas.json'), 'utf8'));
const counts = Object.fromEntries(
  catalog.map((c) => [c.slug, { count: c.count, cover: c.cover, portadas: portadas[c.slug] }])
);
const aliases = { categorias: {}, rutas: {} };

const listado = (orden) => searchCatalog('', CATEGORIES, counts, aliases, orden).results;

/** Portadas resueltas tal como las renderiza la grilla. */
function portadasDeLaGrilla(semilla, orden = 'az') {
  const cats = listado(orden);
  const rot = rotacionesSinRepetir(cats, counts, semilla, duplicados);
  return cats.map((c) =>
    portadaDe(c.slug, rot[c.slug], counts[c.slug].cover, counts[c.slug].portadas)
  );
}

/** Dos archivos con el mismo contenido cuentan como el mismo diseño. */
const canonica = (url) => duplicados[url] || url;

describe('portadaDe', () => {
  const LISTA = ['goku-3', 'naruto-7', 'luffy-12', '40'];

  it('misma categoría y misma rotación → siempre la misma imagen', () => {
    expect(portadaDe('anime', 7, undefined, LISTA)).toBe(portadaDe('anime', 7, undefined, LISTA));
  });

  it('la rotación mueve el diseño dentro de la carpeta de la categoría', () => {
    const a = portadaDe('anime', 0, undefined, LISTA);
    const b = portadaDe('anime', 1, undefined, LISTA);
    expect(a).not.toBe(b);
    expect(b.startsWith('/stickers/anime/')).toBe(true);
  });

  it('nunca elige un diseño de afuera de la lista', () => {
    // El punto de la spec 011: los que no están en la lista tienen fondo
    // transparente y sobre la card se ven flotando.
    const permitidas = LISTA.map((n) => `/stickers/anime/${n}.webp`);
    for (let r = 0; r < 60; r++) {
      expect(permitidas).toContain(portadaDe('anime', r, undefined, LISTA));
    }
  });

  it('con una sola portada elegible es siempre esa, rote lo que rote', () => {
    for (const r of [0, 1, 5, 99]) {
      expect(portadaDe('anime', r, undefined, ['goku-8'])).toBe('/stickers/anime/goku-8.webp');
    }
  });

  it('sin lista se queda con la portada de catalog.json: no puede adivinar un archivo', () => {
    // El archivo lleva el nombre del diseño: sortear un número daba un 404.
    for (const lista of [undefined, []]) {
      expect(portadaDe('x', 3, '/stickers/x/goku-1.webp', lista)).toBe('/stickers/x/goku-1.webp');
    }
  });
});

describe('rotacionesSinRepetir', () => {
  it('ninguna categoría muestra el diseño de otra', () => {
    // Varias semillas: la garantía tiene que valer en cualquier visita, no en
    // la que salió bien.
    for (const semilla of [0, 1, 7, 42, 1234, 9999]) {
      const vistas = portadasDeLaGrilla(semilla).map(canonica);
      expect(new Set(vistas).size).toBe(vistas.length);
    }
  });

  it('tampoco se repiten los diseños que están en dos carpetas distintas', () => {
    // Sin colapsar duplicados el test de arriba pasaría igual (las rutas ya son
    // únicas por carpeta). Este verifica lo que importa: el DIBUJO.
    const [dup, original] = Object.entries(duplicados)[0];
    expect(canonica(dup)).toBe(canonica(original));
  });

  it('devuelve una rotación para cada categoría del listado', () => {
    const cats = listado('az');
    const rot = rotacionesSinRepetir(cats, counts, 3, duplicados);
    for (const c of cats) expect(typeof rot[c.slug]).toBe('number');
  });

  it('la grilla cambia de portadas entre una visita y otra', () => {
    expect(portadasDeLaGrilla(1)).not.toEqual(portadasDeLaGrilla(2));
  });

  it('con la misma semilla la grilla es idéntica (nada de saltos en un re-render)', () => {
    expect(portadasDeLaGrilla(77)).toEqual(portadasDeLaGrilla(77));
  });

  it('toda categoría con portadas elegibles muestra una de ellas', () => {
    for (const semilla of [0, 1, 7, 42, 1234, 9999]) {
      const cats = listado('az');
      const rot = rotacionesSinRepetir(cats, counts, semilla, duplicados);
      for (const c of cats) {
        const lista = counts[c.slug].portadas;
        if (!lista?.length) continue;
        const url = portadaDe(c.slug, rot[c.slug], counts[c.slug].cover, lista);
        expect(lista).toContain(url.split('/').pop().replace('.webp', ''));
      }
    }
  });

  it('no se cuelga con una categoría de un solo diseño', () => {
    const cats = [{ slug: 'a' }, { slug: 'b' }];
    const c = { a: { count: 1, cover: '/stickers/a/1.webp' }, b: { count: 1, cover: '/stickers/b/1.webp' } };
    expect(rotacionesSinRepetir(cats, c, 5, {})).toEqual({ a: 5, b: 5 });
  });
});

// La red que avisa si se reemplazó el catálogo y no se volvió a correr
// scripts/build-portadas.mjs: los índices quedarían apuntando a otros dibujos.
describe('portadas.json', () => {
  it('solo lista categorías que existen en catalog.json', () => {
    const slugs = new Set(catalog.map((c) => c.slug));
    for (const slug of Object.keys(portadas)) expect(slugs.has(slug)).toBe(true);
  });

  it('toda portada es un archivo publicado de su categoría', () => {
    for (const c of catalog) {
      const items = JSON.parse(readFileSync(join(DATA, `${c.slug}.json`), 'utf8'));
      const archivos = new Set(items.map((it) => it.file));
      for (const a of portadas[c.slug]) expect(archivos.has(`/stickers/${c.slug}/${a}.webp`), `${c.slug}/${a}`).toBe(true);
    }
  });

  // La sombra de CategoryCard dibujaría el cuadrado de una imagen opaca.
  it('ninguna portada trae su propio fondo', () => {
    for (const c of catalog) {
      const items = JSON.parse(readFileSync(join(DATA, `${c.slug}.json`), 'utf8'));
      const conFondo = new Set(items.filter((it) => it.fondo).map((it) => it.file));
      for (const a of portadas[c.slug]) expect(conFondo.has(`/stickers/${c.slug}/${a}.webp`), `${c.slug}/${a}`).toBe(false);
    }
  });

  it('toda categoría tiene su lista: sin ella la portada no rota', () => {
    for (const c of catalog) expect(portadas[c.slug]?.length, c.slug).toBeGreaterThan(0);
  });

  it('vienen en orden numérico y sin repetir (el diff de git tiene que ser estable)', () => {
    for (const lista of Object.values(portadas)) {
      const nums = lista.map((a) => Number(numDeArchivo(`${a}.webp`)));
      expect(nums).toEqual([...new Set(nums)].sort((a, b) => a - b));
    }
  });
});
