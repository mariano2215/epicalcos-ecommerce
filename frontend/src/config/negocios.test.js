import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as copy from './negocios.js';
import { ESCALERA, MINIMO_CALCOS, PACKS_TARJETAS } from './pricing.js';
import { shipping, footerLinks, COTIZAR_FORM_HREF } from './site.js';
import { formatPrice } from '../lib/formato.js';
import { MARCAS } from '../data/marcas.js';
import { FOTO_HERO } from '../data/negociosFotos.js';

/**
 * Las páginas de negocio (spec 031). Dos cosas que este test frena antes del
 * deploy: copy que Mariano decidió no decir, y números escritos a mano que
 * quedarían viejos en la próxima suba de precios.
 */
const AQUI = dirname(fileURLToPath(import.meta.url));
const COMPONENTES = join(AQUI, '..', 'components', 'negocios');
const PUBLIC = join(AQUI, '..', '..', 'public');

/** Todos los strings de un valor, recorriendo objetos y arrays. */
function textos(v, out = []) {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => textos(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => textos(x, out));
  return out;
}
const TODO = textos(Object.fromEntries(Object.entries(copy)));
const FUENTES = readdirSync(COMPONENTES)
  .filter((f) => f.endsWith('.jsx'))
  .map((f) => ({ f, src: readFileSync(join(COMPONENTES, f), 'utf8') }));

describe('copy de negocios — lo que no se dice (RF-CO1, RF-CO2)', () => {
  /**
   * "archivo perfecto": Mariano lo sacó el 15/8 y lo ratificó el 14/9/2026.
   * "boceto": no se diseña desde cero. Códigos de cupón: son ocultos.
   * Y las frases genéricas que el pedido del 5/10/2026 prohibió por nombre.
   */
  const PROHIBIDO =
    /perfect|boceto|EPICA10|EPI50|EMOJI50|siguiente nivel|cobra vida|marcan la diferencia|potenci[aá] tu identidad|transformamos ideas/i;

  it('ni el config ni los componentes dicen nada de la lista prohibida', () => {
    for (const t of TODO) expect(t, `"${t}"`).not.toMatch(PROHIBIDO);
    for (const { f, src } of FUENTES) expect(src, f).not.toMatch(PROHIBIDO);
  });

  it('"muestra" va siempre aclarada como vista previa digital (5/10/2026)', () => {
    // La MUESTRA GRATIS es una vista previa por WhatsApp, no una calco física
    // por correo: dicha a secas, el cliente espera un sobre.
    const conMuestra = TODO.filter((t) => /muestra/i.test(t));
    expect(conMuestra.length).toBeGreaterThan(0);
    for (const t of conMuestra) {
      const aclarada = /vista previa|digital/i.test(t) || t === copy.MUESTRA_GRATIS.titulo;
      expect(aclarada, `"${t}"`).toBe(true);
    }
    // Y donde aparece el título, la aclaración viaja con él.
    expect(copy.MUESTRA_GRATIS.aclaracion).toMatch(/vista previa digital/i);
  });

  // Hasta la spec 047 este test PROHIBÍA "cuantas más, más barato": el precio
  // era plano desde 100. Con la escalera es verdad, así que el guardarraíl se da
  // vuelta: la promesa solo puede estar si el precio por calco de verdad baja.
  it('"cuantas más, menos pagás" solo si la escalera de verdad baja (spec 047)', () => {
    const promete = TODO.some((t) => /cuant[ao]s? m[aá]s .*(barat|mejor el precio|menos pag)/i.test(t));
    const baja = PACKS_TARJETAS.every((p, i) => i === 0 || p.unitario < PACKS_TARJETAS[i - 1].unitario);
    if (promete) expect(baja).toBe(true);
  });

  it('RAE: pronombre pegado sin tilde', () => {
    for (const t of TODO) expect(t, `"${t}"`).not.toMatch(/mandál[oa]|hacél[oa]|pegál[oa]/i);
  });
});

describe('ningún número escrito a mano (RF-CO3)', () => {
  it('el config no tiene montos ni plazos literales', () => {
    const src = readFileSync(join(AQUI, 'negocios.js'), 'utf8')
      // los comentarios pueden contar la historia con números
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    expect(src).not.toMatch(/\$\s?\d/); // "$52.999" escrito a mano
    expect(src).not.toMatch(/\d+\s*a\s*\d+\s*d[ií]as/i); // "3 a 5 días"
    expect(src).not.toMatch(/['"`]\s*\d{2,}/); // "100", "35" sueltos al principio de un texto
  });

  // Spec 047: el "desde" es el pack más grande de las tarjetas (x250) y la
  // referencia, el Pack Inicial. El mínimo es el de toda la tienda.
  it('el "desde" del hero es el x250 por calco, contra el Pack Inicial', () => {
    expect(copy.DESDE).toBe(MINIMO_CALCOS);
    expect(copy.PRECIO_POR_CALCO_DESDE).toBe(PACKS_TARJETAS[PACKS_TARJETAS.length - 1].unitario);
    expect(copy.HERO.precio.principal).toContain(formatPrice(copy.PRECIO_POR_CALCO_DESDE));
    expect(copy.HERO.precio.referencia).toContain(formatPrice(ESCALERA[0].unitario));
  });

  it('la muestra gratis dice que es con 100+ (con el mínimo en 10, si no, se la esperaría siempre)', () => {
    expect(copy.MUESTRA_GRATIS.aclaracion).toContain(`${shipping.produccionVolumenDesde}+`);
  });

  it('la barra de confianza lee el plazo de 100+ y la cantidad de marcas', () => {
    const valores = copy.CONFIANZA.map((d) => d.valor);
    expect(valores).toContain(shipping.produccionVolumen);
    expect(valores).toContain(`${MARCAS.length} marcas`);
    expect(copy.CONFIANZA).toHaveLength(4);
  });

  it('"cómo funciona": cuatro pasos, la vista previa en el tercero y el plazo de 100+ en el cuarto', () => {
    expect(copy.PASOS.items).toHaveLength(4);
    expect(copy.PASOS.items[2].t).toMatch(/vista previa/i);
    expect(copy.PASOS.items[3].d).toContain(shipping.produccionVolumen);
  });
});

// El nav de la RF-N1 (Para negocios · Precios · Con tu diseño · Tienda ·
// Preguntas) lo reemplazó el menú de la spec 033 el 15/10/2026: lo prueba
// navMenu.test.js. Las anclas siguen: `#precios` y `#cotizar` las usan los CTAs.
describe('navegación y footer (RF-N4)', () => {
  it('/negocio tiene el ancla #precios; "Dejar mis datos" de Cotizar va al formulario de /contacto', () => {
    const negocio = readFileSync(join(AQUI, '..', 'routes', 'Negocio.jsx'), 'utf8');
    const contacto = readFileSync(join(AQUI, '..', 'routes', 'Contact.jsx'), 'utf8');
    expect(negocio).toContain('id="precios"');
    expect(COTIZAR_FORM_HREF).toBe('/contacto?motivo=cotizar#formulario');
    expect(contacto).toContain('id="formulario"');
    const comoFunciona = FUENTES.find((x) => x.f === 'ComoFunciona.jsx').src;
    expect(footerLinks.ayuda.map((l) => l.to)).toContain('/negocio#como-funciona');
    expect(comoFunciona).toContain('id="como-funciona"');
  });

  it('el footer tiene los cuatro grupos y no perdió ninguna página', () => {
    expect(Object.keys(footerLinks)).toEqual(['productos', 'ayuda', 'epicalcos', 'legal']);
    const rutas = Object.values(footerLinks).flat().map((l) => l.to);
    for (const r of ['/negocio', '/mayorista', '/personalizados', '/categorias', '/tatuajes', '/polaroid', '/contacto',
      '/politicas/envios', '/politicas/cambios', '/politicas/privacidad', '/terminos-y-condiciones']) {
      expect(rutas, r).toContain(r);
    }
  });
});

describe('fotos (RF-H6)', () => {
  it('la foto del hero existe y declara su tamaño real', () => {
    expect(existsSync(join(PUBLIC, FOTO_HERO.src))).toBe(true);
    expect(FOTO_HERO.width / FOTO_HERO.height).toBeCloseTo(4 / 3, 5);
    expect(FOTO_HERO.alt.length).toBeGreaterThan(10);
  });
});
