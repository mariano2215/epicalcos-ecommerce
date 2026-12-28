import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  metaFicha,
  jsonLdFicha,
  cuerpoFicha,
  metaCategoria,
  cuerpoCategoria,
  esIndexable,
  siguientes
} from './fichaEstatica.js';
import { prerenderRuta } from './prerender.js';
import { formatPrice } from './formato.js';
import { CATEGORIES } from '../data/categories.js';
import { ESCALERA, MINIMO_CALCOS } from '../config/pricing.js';

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data');
const leer = (f) => JSON.parse(readFileSync(join(DATA, `${f}.json`), 'utf8'));

const GOKU = {
  id: 'anime-20',
  file: '/stickers/anime/20.webp',
  sku: '000020',
  nombre: 'Goku Niño Silueta Dragon Ball',
  slug: 'goku-nino-silueta-dragon-ball',
  tags: ['manga'],
  alt: 'Calco de Goku Niño Silueta Dragon Ball, categoría Anime'
};
const SIN_NOMBRE = { id: 'anime-20', file: '/stickers/anime/20.webp', sku: '000020' };
const COPIA = { ...GOKU, id: 'flores-168', file: '/stickers/flores/168.webp', canonica: '/producto/anime/flores-de-cerezo-sakura-54' };

const producto = (item, cat = 'anime', nombre = 'Anime') =>
  jsonLdFicha(cat, item, nombre)['@graph'].find((x) => x['@type'] === 'Product');

describe('título de la ficha (RF-S3)', () => {
  it('nombre + categoría cuando entra en 60', () => {
    expect(metaFicha('anime', GOKU, 'Anime').title).toBe('Calco Goku Niño Silueta Dragon Ball · Sticker de Anime');
  });
  it('si no entra, solo el nombre', () => {
    const item = { ...GOKU, nombre: 'Aerith y Tifa Final Fantasy VII Remake Afiche' };
    expect(metaFicha('anime', item, 'Anime').title).toBe('Calco Aerith y Tifa Final Fantasy VII Remake Afiche');
  });
  it('no repite una categoría que el nombre ya dice, con o sin acento', () => {
    const item = { ...GOKU, nombre: 'Snape Harry Potter' };
    expect(metaFicha('harry-potter', item, 'Harry Potter').title).toBe('Calco Snape Harry Potter');
  });
});

describe('todas las fichas del catálogo', () => {
  const todas = CATEGORIES.flatMap((c) => {
    try {
      return leer(c.slug).map((item) => ({ item, m: metaFicha(c.slug, item, c.name) }));
    } catch {
      return [];
    }
  });
  it('título ≤ 60 y descripción ≤ 155, con mínimo y tamaños (RF-S3, RF-S4)', () => {
    const nombradas = todas.filter(({ item }) => item.nombre);
    expect(nombradas.length).toBeGreaterThan(6000);
    expect(nombradas.filter(({ m }) => m.title.length > 60).map(({ m }) => m.title)).toEqual([]);
    expect(nombradas.filter(({ m }) => m.description.length > 155).map(({ m }) => m.description)).toEqual([]);
    for (const { m } of nombradas) {
      expect(m.description).toContain(`desde ${MINIMO_CALCOS} calcos`);
      expect(m.description).toContain('4 o 6 cm');
      expect(m.description).toContain('vinilo premium');
    }
  });
});

describe('sin nombre aprobado, como antes de la spec', () => {
  it('noindex y los textos de siempre (RF-S8)', () => {
    const m = metaFicha('anime', SIN_NOMBRE, 'Anime');
    expect(m).toMatchObject({ title: 'Anime #20', noindex: true, canonical: 'https://epicalcos.com/producto/anime/20' });
    expect(cuerpoFicha('anime', SIN_NOMBRE, 'Anime')).toContain('>Anime #20</h1>');
  });
});

describe('copias (RF-S7)', () => {
  it('declaran la URL del original y siguen su estado: nunca noindex + canonical ajeno', () => {
    const m = metaFicha('flores', COPIA, 'Flores');
    expect(m.canonical).toBe('https://epicalcos.com/producto/anime/flores-de-cerezo-sakura-54');
    expect(m.noindex).toBe(false);
    expect(esIndexable({ ...COPIA, canonica: '/producto/anime/54' })).toBe(false);
    expect(esIndexable({ ...SIN_NOMBRE, canonica: COPIA.canonica })).toBe(true);
  });
});

describe('JSON-LD (RF-S6)', () => {
  it('SKU de Meta, precio del Pack Inicial y mínimo; sin reseñas inventadas', () => {
    const p = producto(GOKU);
    expect(p.sku).toBe('000020');
    expect(p.brand.name).toBe('EPICALCOS');
    expect(p.offers.price).toBe(ESCALERA[0].unitario);
    expect(p.offers.eligibleQuantity.minValue).toBe(MINIMO_CALCOS);
    expect(p.offers.url).toBe('https://epicalcos.com/producto/anime/goku-nino-silueta-dragon-ball-20');
    expect(p).not.toHaveProperty('aggregateRating');
    expect(p).not.toHaveProperty('review');
  });
  it('la foto para WhatsApp y Facebook es la que tiene fondo: un recorte en JPG sale sobre negro', () => {
    expect(metaFicha('anime', GOKU, 'Anime').image).toMatch(/url=\/redes\/anime\/.+&fm=jpg/);
    expect(producto(GOKU).image[0]).toContain('/stickers/anime/');
  });
  it('sin SKU de Meta (Weed) usa el id interno', () => {
    expect(producto({ id: 'weed-3', file: '/stickers/weed/3.webp' }, 'weed', 'Weed').sku).toBe('weed-3');
  });
  it('el precio visible es el mismo que declara el dato estructurado', () => {
    expect(cuerpoFicha('anime', GOKU, 'Anime')).toContain(formatPrice(producto(GOKU).offers.price));
  });
});

describe('cuerpo de la ficha (RF-S2)', () => {
  const html = cuerpoFicha('anime', GOKU, 'Anime', { otros: [{ id: 'anime-21', file: 'x', nombre: 'Vegeta', slug: 'vegeta' }] });
  it('H1, referencia, imagen con alt, categoría y otros diseños con su nombre', () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('>Goku Niño Silueta Dragon Ball</h1>');
    expect(html).toContain('Anime · #20');
    expect(html).toContain('alt="Calco de Goku Niño Silueta Dragon Ball, categoría Anime"');
    expect(html).toContain('href="/categoria/anime"');
    expect(html).toContain('<a href="/producto/anime/vegeta-21">Vegeta</a>');
  });
  it('un nombre con HTML no rompe la página ni se ejecuta', () => {
    const malo = { ...GOKU, nombre: '</title><script>alert(1)</script>"$&', alt: undefined };
    const pagina = prerenderRuta('<html><head><title>x</title></head><body><div id="root"></div></body></html>', {
      ...metaFicha('anime', malo, 'Anime'),
      jsonLd: jsonLdFicha('anime', malo, 'Anime'),
      cuerpo: cuerpoFicha('anime', malo, 'Anime'),
      semilla: { cat: 'anime', item: malo }
    });
    expect(pagina).not.toContain('<script>alert');
    expect(pagina.match(/<title>/g)).toHaveLength(1);
    expect(pagina).toContain('&quot;$&amp;');
  });
});

describe('categoría (RF-S9)', () => {
  it('linkea a TODOS sus diseños', () => {
    const items = leer('anime');
    const html = cuerpoCategoria('anime', items, 'Anime');
    expect(html.match(/href="\/producto\/anime\//g)).toHaveLength(items.length);
    expect(metaCategoria('anime', 'Anime').canonical).toBe('https://epicalcos.com/categoria/anime');
  });
});

it('siguientes: da la vuelta y no se incluye a sí mismo', () => {
  expect(siguientes([1, 2, 3, 4], 2, 12)).toEqual([4, 1, 2]);
});

it('ninguna canónica de una copia apunta a otra copia', () => {
  const items = readdirSync(DATA)
    .filter((f) => CATEGORIES.some((c) => `${c.slug}.json` === f))
    .flatMap((f) => leer(f.replace('.json', '')).map((it) => ({ ...it, cat: f.replace('.json', '') })));
  const copias = items.filter((it) => it.canonica);
  const urls = new Map(items.map((it) => [`/producto/${it.cat}/${it.slug}-${it.id.split('-').pop()}`, it]));
  expect(copias.length).toBeGreaterThan(0);
  for (const c of copias) {
    expect(urls.has(c.canonica), c.id).toBe(true);
    expect(urls.get(c.canonica).canonica, c.id).toBeUndefined();
  }
});
