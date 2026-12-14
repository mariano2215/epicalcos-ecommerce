import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HERO_SELECTOR, TARJETAS_HERO } from './selectorCompra.js';
import { MINIMO_CALCOS, PACKS_TARJETAS } from './pricing.js';
import { shipping } from './site.js';
import { formatPrice } from '../lib/formato.js';
import { CATEGORY_COUNT } from '../data/catalogStats.js';
import { validarConsulta, TOPES, CONSULTA_COTIZAR } from '../lib/contacto.js';

/**
 * El hero del Home (spec 047, RF-HO1 a RF-HO4): H1, subtítulo y las dos
 * tarjetas, con cada número leído del config.
 */
const AQUI = dirname(fileURLToPath(import.meta.url));

describe('hero del Home (spec 047)', () => {
  it('H1 y subtítulo con el texto aprobado', () => {
    expect(HERO_SELECTOR.h1.join(' ')).toBe('Calcos de vinilo premium para tu termo, tu marca o tu evento.');
    expect(HERO_SELECTOR.subtitulo).toBe(
      'Armá tu pack desde 10 unidades combinando +72 categorías o subiendo tu diseño. ' +
        'Resistentes al agua y al sol, listos en 2 a 3 días hábiles.'
        .replace('+72', `+${CATEGORY_COUNT}`)
    );
  });

  it('dos tarjetas: Pack Mixto → armador con n=10, Negocios → /negocio', () => {
    expect(TARJETAS_HERO.map((t) => [t.titulo, t.to])).toEqual([
      ['Armá tu Pack Mixto', `/armar-pack?n=${MINIMO_CALCOS}`],
      ['Packs para Negocios y Marcas', '/negocio']
    ]);
    expect(TARJETAS_HERO[0].etiqueta).toBe('Desde 10 calcos');
    expect(TARJETAS_HERO[1].etiqueta).toBe('x50, x100 y x250');
  });

  it('precios, cantidades y plazos salen del config, no escritos a mano', () => {
    const [mixto, negocio] = TARJETAS_HERO;
    const masGrande = PACKS_TARJETAS[PACKS_TARJETAS.length - 1];
    expect(mixto.texto.join(' ')).toContain(`Desde ${formatPrice(masGrande.unitario)} c/u`);
    expect(negocio.texto.join(' ')).toContain(shipping.produccionVolumen);
    expect(HERO_SELECTOR.subtitulo).toContain(shipping.production);

    const src = readFileSync(join(AQUI, 'selectorCompra.js'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    expect(src).not.toMatch(/\$\s?\d/);
    expect(src).not.toMatch(/['"`]\s*\d{2,}/);
  });

  it('el hero no promete calcos sueltas', () => {
    const todo = [HERO_SELECTOR.subtitulo, ...TARJETAS_HERO.flatMap((t) => [t.titulo, t.etiqueta, ...t.texto])].join(' ');
    expect(todo).not.toMatch(/desde 1 calco/i);
    expect(todo).not.toMatch(/por menor/i);
  });
});

describe('"Dejar mis datos" del botón Cotizar', () => {
  it('la consulta precargada pasa la validación del formulario y pide la razón social', () => {
    const errores = validarConsulta({
      nombre: 'Ana Pérez',
      email: 'ana@ejemplo.com',
      telefono: '3415555555',
      ciudad: 'Rosario',
      provincia: 'Santa Fe',
      consulta: CONSULTA_COTIZAR
    });
    expect(errores.consulta).toBeUndefined();
    expect(CONSULTA_COTIZAR.length).toBeLessThanOrEqual(TOPES.consulta);
    expect(CONSULTA_COTIZAR).toMatch(/razón social/i);
  });
});
