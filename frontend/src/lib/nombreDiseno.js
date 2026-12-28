// src/lib/nombreDiseno.js
// Nombre, slug y dirección de un diseño del catálogo (spec 048).
//
// Puro y sin DOM: lo usan las pantallas, el prerender, el sitemap, el feed y la
// function de redirecciones. Una sola regla para armar la URL de una ficha: si
// dos lugares la armaran distinto, cada link interno costaría una redirección.

/** Largo máximo del slug, sin el número. */
const LARGO_SLUG = 50;

/**
 * "Ñandú en el Aconcagua" → "nandu-en-el-aconcagua". Devuelve '' si no queda nada
 * (un nombre solo con emojis): ese diseño conserva la URL numérica.
 */
export function slugDiseno(nombre) {
  const base = String(nombre || '')
    .normalize('NFD') // la ñ también se descompone: n + tilde
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '') // "Don't" → "dont", no "don-t"
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (base.length <= LARGO_SLUG) return base;
  // Se corta en un guion para no dejar una palabra por la mitad.
  const corte = base.lastIndexOf('-', LARGO_SLUG);
  return base.slice(0, corte > 0 ? corte : LARGO_SLUG);
}

/** "rosario-central-77" → "77". El slug de la categoría puede tener guiones. */
export const numDeId = (id) => String(id).split('-').pop();

/** Lo que se lee en la tarjeta y en la ficha: el nombre, o "Anime #20" si no tiene. */
export const tituloDiseno = (item, categoria) =>
  item.nombre || `${categoria} #${numDeId(item.id)}`;

/**
 * Lo que viaja al carrito, al pedido y a los eventos: nombre + referencia. El
 * taller busca el archivo por categoría y número (P-6), así que la referencia va
 * SIEMPRE, aunque el nombre alcance para reconocer el dibujo.
 */
export const nombreLinea = (item, categoria) => {
  const ref = `${categoria} #${numDeId(item.id)}`;
  return item.nombre ? `${item.nombre} · ${ref}` : ref;
};

/**
 * Último segmento de la URL. El número va al FINAL: hace única la dirección
 * aunque dos diseños se llamen igual, y permite corregir un nombre sin romper el
 * link viejo, porque se resuelve por el número.
 */
export const archivoFicha = (item) =>
  item.slug ? `${item.slug}-${numDeId(item.id)}` : numDeId(item.id);

/** Imagen del diseño: mismo nombre que su ficha (`goku-22.webp`). */
export const urlImagen = (cat, item) => `/stickers/${cat}/${archivoFicha(item)}.webp`;

/**
 * El mismo diseño con fondo, para lo que se ve FUERA de la tienda (Meta, WhatsApp).
 * `/stickers` son recortes transparentes; `/redes` lo mantiene scripts/build-redes.py.
 */
export const archivoRedes = (file) => file.replace(/^\/stickers\//, '/redes/');

/** "goku-22.webp" o "22.webp" → "22"; `null` si no termina en número. */
export const numDeArchivo = (archivo) => {
  const m = String(archivo).match(/^(?:.*-)?(\d+)\.webp$/i);
  return m ? String(Number(m[1])) : null;
};

export const urlFicha = (cat, item) => `/producto/${cat}/${archivoFicha(item)}`;

/** "goku-20", "20" o "goku-20/" → { num: '20', slug: 'goku' }. Sin número → num: null. */
export function parseFicha(param) {
  const m = String(param || '').match(/^(?:(.*)-)?(\d+)\/?$/);
  return m ? { num: String(Number(m[2])), slug: m[1] || '' } : { num: null, slug: '' };
}

/**
 * Ítem crudo del manifest → forma que consumen StickerCard, el carrito y los
 * eventos. Reemplaza a las seis copias de este mapeo que había en las pantallas.
 */
export function aSticker(cat, categoria, item) {
  return {
    id: item.id,
    sku: item.sku, // SKU del catálogo de Meta
    num: numDeId(item.id),
    image: item.file,
    fondo: !!item.fondo, // trae su propio fondo: en la tarjeta va de borde a borde
    name: nombreLinea(item, categoria),
    titulo: tituloDiseno(item, categoria),
    alt: item.alt || tituloDiseno(item, categoria),
    slug: item.slug,
    tags: item.tags,
    category: cat,
    categoryLabel: categoria
  };
}
