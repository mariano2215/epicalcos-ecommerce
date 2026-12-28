/**
 * Las calcos que protagonizan las escenas: recortes reales del catálogo. La 0 es
 * la principal (la misma en todo el recorrido) y las demás acompañan. La 0 tiene
 * que tener borde blanco: sin él se pierde sobre un termo o un celular oscuros.
 */
const R = '/stickers-cutout/nuevas/';
export const CALCOS_DEMO = ['mate-8', 'carpincho-1', 'ruta-40-2', 'bandera-4', 'patagonia-3'].map((n) => `${R}${n}.webp`);

/** Logo de muestra para negocio: dice "TU MARCA" y no simula ser un cliente. */
export const LOGO_MUESTRA =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='480' height='480' viewBox='0 0 240 240'><circle cx='120' cy='120' r='116' fill='#fff'/><circle cx='120' cy='120' r='106' fill='#111'/><circle cx='120' cy='120' r='97' fill='none' stroke='#FF1B8D' stroke-width='4'/><g font-family='Montserrat,Arial Black,Arial,sans-serif' font-weight='900' text-anchor='middle' fill='#fff'><text x='120' y='112' font-size='50'>TU</text><text x='120' y='156' font-size='38'>MARCA</text></g><path d='M88 176h64' stroke='#FF1B8D' stroke-width='6' stroke-linecap='round'/></svg>"
  );
