import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buscarDisenos, filtrarEnCategoria, tokenizar } from './buscarDisenos.js';
import { norm } from './searchCatalog.js';

const INDICE = {
  v: 1,
  c: {
    anime: [
      [20, 'Goku Niño Dragon Ball', 'dbz manga', '000020'],
      [21, 'Vegeta', 'dragon ball goku', '000021']
    ],
    animales: [[1, 'Gatito Durmiendo', 'gato mascota', '1']],
    frases: [
      [1, 'Mate y Nada Más', 'frase', '2'],
      [2, 'Todo Pasa', 'frase', '3'],
      [3, 'Mate Amargo', 'infusion', '4']
    ],
    argentina: [[5, 'Mate con Goku', '', '5']]
  }
};
const nombres = (q, ...r) => buscarDisenos(q, INDICE, ...r).disenos.map((d) => d.nombre);

describe('buscarDisenos', () => {
  it('pide TODAS las palabras, en el nombre o en los tags (RF-B3)', () => {
    expect(nombres('sticker de mate con frase')).toEqual(['Mate y Nada Más']);
  });
  it('acentos y mayúsculas dan lo mismo (RF-B4)', () => {
    expect(nombres('GOKÚ')).toEqual(nombres('goku'));
    expect(nombres('goku').length).toBe(3);
  });
  it('el plural encuentra el singular (RF-B4)', () => {
    expect(nombres('gatos')).toEqual(['Gatito Durmiendo']);
  });
  it('primero los que lo tienen en el nombre (RF-B5)', () => {
    expect(nombres('goku').at(-1)).toBe('Vegeta');
  });
  it('a igual puntaje, primero la categoría que matcheó por alias', () => {
    expect(nombres('goku', 2, ['argentina'])[0]).toBe('Mate con Goku');
  });
  it('un uso no es un diseño: "calco para termo" no busca (RF-B6)', () => {
    expect(tokenizar('calco para termo')).toEqual([]);
    expect(nombres('calco para termo')).toEqual([]);
    expect(nombres('calco de goku para el termo')).toEqual(nombres('goku'));
  });
  it('mate SÍ es un diseño', () => {
    expect(nombres('mate')).toHaveLength(3);
  });
  it('no matchea en el medio de una palabra', () => {
    expect(nombres('oku')).toEqual([]);
  });
  it('limita sin perder el total, y sin índice no falla', () => {
    expect(buscarDisenos('goku', INDICE, 1)).toMatchObject({ total: 3, disenos: [{ cat: 'anime', num: 20 }] });
    expect(buscarDisenos('goku', null)).toEqual({ total: 0, disenos: [] });
    expect(buscarDisenos('g', INDICE).total).toBe(0);
  });
});

describe('filtrarEnCategoria (RF-B8)', () => {
  const s = [
    { num: '2', titulo: 'Goku', tags: ['manga'] },
    { num: '20', titulo: 'Vegeta', tags: ['manga'] },
    { num: '3', titulo: 'Anime #3' },
    { num: '4', titulo: 'Numero 77' }
  ];
  const nums = (q) => filtrarEnCategoria(q, s).map((x) => x.num);
  it('por nombre, por tag y por número exacto', () => {
    expect(nums('vege')).toEqual(['20']);
    expect(nums('manga')).toEqual(['2', '20']);
    expect(nums('2')).toEqual(['2']);
    expect(nums('#20')).toEqual(['20']);
  });
  it('un número que no es de ningún diseño busca en el nombre', () => {
    expect(nums('77')).toEqual(['4']);
  });
  it('vacío no filtra', () => {
    expect(nums('  ')).toHaveLength(4);
  });
});

describe('contra el índice publicado', () => {
  const indice = JSON.parse(
    readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data', 'buscador.json'), 'utf8')
  );
  it('goku encuentra a Goku, y lo primero lo dice en el nombre', () => {
    const { total, disenos } = buscarDisenos('goku', indice, 6);
    expect(total).toBeGreaterThan(0);
    expect(norm(disenos[0].nombre)).toContain('goku');
  });
});
