/**
 * El hero del Home desde la spec 047 (escalera de packs, 14/12/2026).
 *
 * Historia: del 5/10/2026 al 14/12/2026 fue un selector de dos pasos, POR MENOR /
 * POR MAYOR (spec 031, enmienda E-1). Con el mínimo de 10 calcos ya no existe
 * "por menor": todo pedido es un pack. Quedan dos caminos, que son las dos
 * tarjetas de abajo — armar un pack mixto o pedir calcos con tu logo.
 *
 * ⚠️ Ni un precio, ni una cantidad, ni un plazo a mano: salen de
 * config/pricing.js (espejado en el servidor), de config/site.js y del
 * catálogo. Lo verifica `selectorCompra.test.js`. Una tarjeta cuya sección
 * esté en HIDDEN_SECTIONS no se muestra.
 */
import { MINIMO_CALCOS, PACKS_TARJETAS } from './pricing.js';
import { isSectionHidden, shipping } from './site.js';
import { formatPrice } from '../lib/formato.js';
import { CATEGORY_COUNT } from '../data/catalogStats.js';

// RF-HO3: "desde $X c/u" es el precio del pack más grande de las TARJETAS (hoy
// $450). Los escalones de 500 y 1.000 (P-7) existen en el carrito, pero no se
// anuncian en el hero.
const PACK_MAS_GRANDE = PACKS_TARJETAS[PACKS_TARJETAS.length - 1];
// "x50, x100 y x250": los packs de las tarjetas que se piden con logo.
const PACKS_NEGOCIO = PACKS_TARJETAS.filter((p) => p.desde >= 50).map((p) => `x${p.desde}`);
const listaPacks = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0]);

export const HERO_SELECTOR = {
  // RF-HO1. El H1 dice "calcos" (piso de SEO de la spec 015) y es el LCP: texto
  // puro, sin esperar imágenes ni chunks. El hero resalta la segunda mitad.
  h1: ['Calcos de vinilo premium', 'para tu termo, tu marca o tu evento.'],
  // RF-HO2. Plazo: P-6 = B. "2 a 3 días hábiles" es la producción de siempre;
  // la tarjeta de negocios dice el de 100+.
  subtitulo:
    `Armá tu pack desde ${MINIMO_CALCOS} unidades combinando +${CATEGORY_COUNT} categorías o subiendo tu diseño. ` +
    `Resistentes al agua y al sol, listos en ${shipping.production}.`
};

/**
 * Las dos tarjetas del hero (RF-HO3). `seccion` = el slug de HIDDEN_SECTIONS
 * que la apaga. `pack` = el id de la tarjeta para `select_promotion`.
 */
const TODAS = [
  {
    id: 'pack-mixto',
    titulo: 'Armá tu Pack Mixto',
    etiqueta: `Desde ${MINIMO_CALCOS} calcos`,
    texto: [
      'Combiná diseños del catálogo o subí los tuyos',
      `Desde ${formatPrice(PACK_MAS_GRANDE.unitario)} c/u según cantidad`
    ],
    to: `/armar-pack?n=${MINIMO_CALCOS}`,
    seccion: 'armar-pack',
    destacada: true
  },
  {
    id: 'negocio',
    titulo: 'Packs para Negocios y Marcas',
    etiqueta: listaPacks(PACKS_NEGOCIO),
    texto: [
      'Tu logo troquelado en vinilo blanco o tornasolado',
      `Producción en ${shipping.produccionVolumen}`
    ],
    to: '/negocio',
    seccion: 'negocio'
  }
];

export const TARJETAS_HERO = TODAS.filter((t) => !isSectionHidden(t.seccion));
