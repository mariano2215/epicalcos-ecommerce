import { describe, it, expect } from 'vitest';
import {
  slugDiseno, numDeId, numDeArchivo, tituloDiseno, nombreLinea, urlFicha, urlImagen, parseFicha, aSticker
} from './nombreDiseno.js';

const goku = {
  id: 'anime-20', file: '/stickers/anime/20.webp', sku: '000020',
  nombre: 'Goku Niño Silueta Dragon Ball', slug: 'goku-nino-silueta-dragon-ball',
  alt: 'Calco de Goku', tags: ['anime']
};
const sinNombre = { id: 'rosario-central-77', file: '/stickers/rosario-central/77.webp' };

describe('slugDiseno', () => {
  it('minúsculas, sin acentos ni ñ, con guiones', () => {
    expect(slugDiseno('Choose happy')).toBe('choose-happy');
    expect(slugDiseno('Ñandú en el Aconcagua')).toBe('nandu-en-el-aconcagua');
    expect(slugDiseno("Don't Stop! (E=mc²)")).toBe('dont-stop-e-mc');
  });

  it('un nombre sin letras ni números no tiene slug', () => {
    expect(slugDiseno('🔥🔥')).toBe('');
    expect(slugDiseno(undefined)).toBe('');
  });

  it('pasado el largo, corta en un guion y no por la mitad de una palabra', () => {
    const s = slugDiseno('Un nombre larguísimo que claramente no entra en cincuenta caracteres');
    expect(s.length).toBeLessThanOrEqual(50);
    expect('un-nombre-larguisimo-que-claramente-no-entra-en-cincuenta-caracteres'.startsWith(`${s}-`)).toBe(true);
  });
});

describe('el archivo de la imagen', () => {
  it('lleva el mismo nombre que la ficha, con el número al final', () => {
    expect(urlImagen('anime', goku)).toBe('/stickers/anime/goku-nino-silueta-dragon-ball-20.webp');
    expect(urlImagen('rosario-central', sinNombre)).toBe('/stickers/rosario-central/77.webp');
  });

  it('del archivo se recupera el número, con y sin nombre', () => {
    expect(numDeArchivo('goku-20.webp')).toBe('20');
    expect(numDeArchivo('20.webp')).toBe('20');
    // parseInt daría 9: el nombre puede empezar con un número.
    expect(numDeArchivo('9-3-4-harry-potter-18.webp')).toBe('18');
    expect(numDeArchivo('.DS_Store')).toBe(null);
    expect(numDeArchivo('sin-numero.webp')).toBe(null);
  });
});

describe('parseFicha', () => {
  it('toma el número del final, con y sin nombre, con y sin barra', () => {
    expect(parseFicha('goku-20')).toEqual({ num: '20', slug: 'goku' });
    expect(parseFicha('20')).toEqual({ num: '20', slug: '' });
    expect(parseFicha('goku-20/').num).toBe('20');
    // Un nombre que termina en número no confunde: manda el último.
    expect(parseFicha('numero-10-139')).toEqual({ num: '139', slug: 'numero-10' });
  });

  it('sin número no hay ficha', () => {
    expect(parseFicha('goku').num).toBeNull();
    expect(parseFicha('goku20').num).toBeNull();
    expect(parseFicha('').num).toBeNull();
  });
});

describe('títulos y dirección', () => {
  it('con nombre', () => {
    expect(tituloDiseno(goku, 'Anime')).toBe('Goku Niño Silueta Dragon Ball');
    expect(nombreLinea(goku, 'Anime')).toBe('Goku Niño Silueta Dragon Ball · Anime #20');
    expect(urlFicha('anime', goku)).toBe('/producto/anime/goku-nino-silueta-dragon-ball-20');
  });

  it('sin nombre queda exactamente como antes de la spec 048', () => {
    expect(numDeId(sinNombre.id)).toBe('77');
    expect(tituloDiseno(sinNombre, 'Rosario Central')).toBe('Rosario Central #77');
    expect(nombreLinea(sinNombre, 'Rosario Central')).toBe('Rosario Central #77');
    expect(urlFicha('rosario-central', sinNombre)).toBe('/producto/rosario-central/77');
    expect(aSticker('rosario-central', 'Rosario Central', sinNombre).alt).toBe('Rosario Central #77');
  });

  it('la URL que arma se vuelve a leer con parseFicha', () => {
    expect(parseFicha(urlFicha('anime', goku).split('/').pop()).num).toBe('20');
  });

  it('el título del pedido entra en el tope del servidor (150)', () => {
    const largo = { id: 'lord-of-the-rings-999', nombre: 'x'.repeat(50) };
    expect(`${nombreLinea(largo, 'El Señor de los Anillos')} · 6 cm`.length).toBeLessThan(150);
  });
});
