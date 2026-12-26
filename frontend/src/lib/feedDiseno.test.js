import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { textosFeed } from './feedDiseno.js';
import { urlFicha } from './nombreDiseno.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DATA = join(ROOT, 'frontend', 'public', 'data');
const leer = (f) => JSON.parse(readFileSync(f, 'utf8'));

const GOKU = { id: 'anime-20', nombre: 'Goku', slug: 'goku' };

describe('textosFeed', () => {
  it('un diseño propio sale con su nombre en título y descripción (RF-F1, F2)', () => {
    const t = textosFeed('frases', 'Frases', { id: 'frases-25', nombre: 'Positive Energy', slug: 'positive-energy' }, { marca: false, conNombreDeMarca: false });
    expect(t.title).toBe('Positive Energy · Frases');
    expect(t.description).toMatch(/^Calco de Positive Energy \(Frases\)\. Vinilo premium resistente al agua y al sol, en 4 y 6 cm\. Packs desde 10 calcos/);
    expect(t.custom_label_1).toBe('propio');
  });
  it('uno de marca espera al segundo paso, pero ya lleva su URL y su etiqueta (RF-F5, F7)', () => {
    const antes = textosFeed('anime', 'Anime', GOKU, { marca: true, conNombreDeMarca: false });
    expect(antes).toMatchObject({ title: 'Anime · Calco #20', link: '/producto/anime/goku-20', custom_label_1: 'marca_tercero' });
    expect(antes.description).not.toContain('Goku');
    expect(textosFeed('anime', 'Anime', GOKU, { marca: true, conNombreDeMarca: true }).title).toBe('Goku · Anime');
  });
  it('sin nombre, los textos de siempre', () => {
    expect(textosFeed('anime', 'Anime', { id: 'anime-20' }, { conNombreDeMarca: true })).toEqual({
      title: 'Anime · Calco #20',
      description:
        'Calco premium de Anime. Vinilo resistente al agua y al sol, en 4 y 6 cm. Packs desde 10 calcos, combinables entre categorías. Hecho en Rosario, envíos a todo el país.',
      link: '/producto/anime/20',
      custom_label_1: ''
    });
  });
});

describe('el feed publicado', () => {
  const csv = readFileSync(join(DATA, 'meta-catalog.csv'), 'utf8').trim().split('\n');
  const porId = new Map(csv.slice(1).map((l) => [l.split(',')[0], l]));
  const enFeed = leer(join(DATA, 'catalog.json'))
    .filter((c) => c.slug !== 'weed')
    .flatMap((c) => leer(join(DATA, `${c.slug}.json`)).map((it) => ({ cat: c.slug, it })));

  it('tiene cada diseño con SKU una sola vez, con el link de su ficha (RF-F3, F4)', () => {
    expect(porId.size).toBe(csv.length - 1);
    const mal = enFeed.filter(({ cat, it }) => !porId.get(it.sku)?.includes(`https://epicalcos.com${urlFicha(cat, it)},`));
    expect(mal.map(({ it }) => it.id)).toEqual([]);
  });
  // El producto de Personalizados estuvo meses con la foto rota: se borró el .png y el
  // sitio contesta 200 con el HTML del Home, así que nada avisaba.
  it('la foto de cada producto existe', () => {
    const rutas = csv.slice(1).map((l) => l.match(/https:\/\/epicalcos\.com(?:\/\.netlify\/images\?url=)?(\/[^,&]+\.(?:webp|jpe?g|png))/i)?.[1]);
    expect(rutas.filter((r) => !r || !existsSync(join(ROOT, 'frontend', 'public', r)))).toEqual([]);
  });
  it('nada de Weed (RF-F6)', () => {
    expect(csv.filter((l) => l.includes('/weed/'))).toEqual([]);
  });
});
