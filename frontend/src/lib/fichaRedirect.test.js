/**
 * Los links viejos de una ficha (spec 048, RF-U2, U3 y S11). Están en anuncios
 * de Meta y en Google: si esto se rompe, el tráfico pago cae en el lugar
 * equivocado sin que falle nada a la vista.
 */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolverFicha } from '../../../netlify/functions/lib/ficha.js';
import { handler, HEADERS_SEGURIDAD } from '../../../netlify/functions/ficha.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DATOS = {
  catalog: [{ slug: 'anime' }, { slug: 'disney' }, { slug: 'rosario-central' }],
  anime: [
    { id: 'anime-20', nombre: 'Goku', slug: 'goku', file: '/stickers/anime/goku-20.webp' },
    { id: 'anime-21', file: '/stickers/anime/21.webp' }
  ],
  disney: [{ id: 'disney-234', nombre: 'Mickey', slug: 'mickey', file: '/stickers/disney/mickey-234.webp' }],
  'rosario-central': [{ id: 'rosario-central-1', nombre: 'Escudo', slug: 'escudo' }],
  mudados: { disenos: { 'rosario-central/74': 'disney/234' } }
};
const leer = async (a) => {
  if (!(a in DATOS)) throw new Error(`se pidió ${a}`);
  return DATOS[a];
};
const ir = (path) => resolverFicha(path, leer);
const a = (destino) => ({ tipo: 'redirige', destino });

describe('resolverFicha', () => {
  it('número pelado, nombre viejo y barra final → la canónica, en un salto', async () => {
    for (const p of ['/producto/anime/20', '/producto/anime/nombre-viejo-20', '/producto/anime/goku-20/', '/producto/anime/020']) {
      expect(await ir(p), p).toEqual(a('/producto/anime/goku-20'));
    }
  });
  it('un diseño sin nombre conserva la URL numérica', async () => {
    expect(await ir('/producto/anime/21')).toEqual({ tipo: 'shell' });
    expect(await ir('/producto/anime/algo-21')).toEqual(a('/producto/anime/21'));
  });
  it('la canónica sin archivo se sirve: redirigirla sería un bucle', async () => {
    expect(await ir('/producto/anime/goku-20')).toEqual({ tipo: 'shell' });
  });
  it('ningún destino vuelve a redirigir', async () => {
    for (const p of ['/producto/anime/20', '/producto/rosario-central/74']) {
      expect(await ir((await ir(p)).destino)).toEqual({ tipo: 'shell' });
    }
  });
  it('lo que no existe va a su categoría, o a /categorias', async () => {
    expect(await ir('/producto/anime/99999')).toEqual(a('/categoria/anime'));
    expect(await ir('/producto/anime/goku')).toEqual(a('/categoria/anime'));
    expect(await ir('/producto/anime')).toEqual(a('/categoria/anime'));
    expect(await ir('/producto/no-existe/1')).toEqual(a('/categorias'));
    expect(await ir('/producto/viejo-id')).toEqual(a('/categorias'));
    expect(await ir('/producto/')).toEqual(a('/categorias'));
    expect(await ir('/producto/anime/20/otra')).toEqual(a('/categorias'));
  });
  it('una categoría rara no llega a pedirse', async () => {
    expect(await ir('/producto/..%2Fsecreto/1')).toEqual(a('/categorias'));
    expect(await ir('/producto/catalog/1')).toEqual(a('/categorias'));
  });
  it('un diseño mudado va a su ficha nueva, y su imagen también', async () => {
    expect(await ir('/producto/rosario-central/74')).toEqual(a('/producto/disney/mickey-234'));
    expect(await ir('/stickers/rosario-central/74.webp')).toEqual(a('/stickers/disney/mickey-234.webp'));
  });
  it('la imagen con el número pelado o un nombre viejo va al archivo de hoy', async () => {
    // La piden los carritos guardados en localStorage y el catálogo de Meta
    // mientras no se recargue.
    for (const p of ['/stickers/anime/20.webp', '/stickers/anime/nombre-viejo-20.webp']) {
      expect(await ir(p), p).toEqual(a('/stickers/anime/goku-20.webp'));
    }
  });
  it('una imagen que no existe es un 404, y nunca un bucle', async () => {
    // Está en el manifest con ese mismo nombre pero falta el archivo.
    expect(await ir('/stickers/anime/goku-20.webp')).toEqual({ tipo: 'no-esta' });
    expect(await ir('/stickers/anime/sin-numero.webp')).toEqual({ tipo: 'no-esta' });
    expect(await ir('/stickers/no-existe/1.webp')).toEqual({ tipo: 'no-esta' });
    expect(await ir('/stickers/anime/999.webp')).toEqual({ tipo: 'no-esta' });
    expect(await ir('/stickers/cualquier/cosa.txt')).toEqual({ tipo: 'no-esta' });
  });
});

describe('la function', () => {
  const pedir = (path, query = '', httpMethod = 'GET') =>
    handler({ httpMethod, rawUrl: `https://epicalcos.com${path}${query && `?${query}`}`, rawQuery: query });
  const red = (falla = () => false) =>
    vi.stubGlobal('fetch', async (url) => {
      const ruta = new URL(url).pathname;
      if (falla(ruta)) throw new Error('sin red');
      if (ruta === '/index.html') return new Response('<html>shell</html>');
      const d = DATOS[ruta.replace('/data/', '').replace('.json', '')];
      // Como Netlify: un JSON que no existe NO es un 404, es index.html.
      return new Response(d ? JSON.stringify(d) : '<html>shell</html>');
    });
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  afterEach(() => vi.unstubAllGlobals());

  it('301 con los parámetros de campaña intactos, y sin ellos en el log', async () => {
    red();
    const r = await pedir('/producto/anime/20', 'utm_source=ig&fbclid=abc%20d');
    expect(r.statusCode).toBe(301);
    expect(r.headers.Location).toBe('/producto/anime/goku-20?utm_source=ig&fbclid=abc%20d');
    expect(JSON.stringify([log.mock.calls, warn.mock.calls])).not.toContain('fbclid');
  });
  it('si algo falla, el cliente ve la página igual', async () => {
    red((r) => r.startsWith('/data/'));
    expect(await pedir('/producto/anime/20')).toMatchObject({ statusCode: 200, body: '<html>shell</html>' });
    red(() => true);
    expect(await pedir('/producto/anime/20')).toMatchObject({ statusCode: 302, headers: { Location: '/' } });
  });
  it('solo GET y HEAD', async () => {
    red();
    expect((await pedir('/producto/anime/20', '', 'POST')).statusCode).toBe(405);
    expect((await pedir('/producto/anime/20', '', 'HEAD')).statusCode).toBe(301);
  });
  it('sus headers de seguridad son los de netlify.toml', () => {
    const toml = readFileSync(join(ROOT, 'netlify.toml'), 'utf8');
    for (const [k, v] of Object.entries(HEADERS_SEGURIDAD)) expect(toml).toContain(`${k} = "${v}"`);
  });
});

describe('con los datos publicados', () => {
  const real = async (f) => JSON.parse(readFileSync(join(ROOT, 'frontend', 'public', 'data', `${f}.json`), 'utf8'));
  it('los 39 diseños mudados llegan a una ficha que existe', async () => {
    const { disenos } = await real('mudados');
    expect(Object.keys(disenos)).toHaveLength(39);
    for (const vieja of Object.keys(disenos)) {
      const r = await resolverFicha(`/producto/${vieja}`, real);
      expect(r.destino, vieja).toMatch(/^\/producto\/disney\/.+-\d+$/);
      expect(await resolverFicha(r.destino, real)).toEqual({ tipo: 'shell' });
    }
  });
});
