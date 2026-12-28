// src/lib/fichaEstatica.js
// Lo que las fichas y las categorías le dicen a un buscador (spec 048, design §4):
// título, descripción, canonical, datos estructurados y el contenido que va
// dentro de `#root` antes de que corra JavaScript.
//
// ⚠️ UNA SOLA FUENTE (RF-S5): lo usan el prerender del build Y las páginas React.
// Si `Producto.jsx` armara su propio título, Google leería una cosa en el HTML y
// otra en la página ya cargada.
//
// ⚠️ Corre en Node (lo importa scripts/prerender.mjs): sin React ni `window`.
import { site } from '../config/site.js';
import { DEFAULT_SIZE, MINIMO_CALCOS, SIZES, priceForSize } from '../config/pricing.js';
import { formatPrice } from './formato.js';
import { esc } from './prerender.js';
import { norm } from './searchCatalog.js';
import { archivoRedes, numDeId, tituloDiseno, urlFicha } from './nombreDiseno.js';
import { breadcrumbJsonLd, productJsonLd } from './seo.js';

const LARGO_TITULO = 60;
const LARGO_DESCRIPCION = 155;

/** "4 o 6 cm": sale de SIZES, para que un cambio de tamaños llegue solo a Google. */
const TAMANOS = `${SIZES.map((s) => s.label.replace(' cm', '')).join(' o ')} cm`;

/** La primera variante que entra; si ninguna, la última (la más corta). */
const queEntre = (tope, variantes) => variantes.find((v) => v.length <= tope) ?? variantes.at(-1);

/**
 * URL que la ficha declara como propia. En un diseño repetido en dos categorías
 * es la del original (`canonica` lo escribe build-catalog.mjs): sin eso Google
 * elige una de las dos por su cuenta, o ninguna.
 */
export const canonicaFicha = (cat, item) => item.canonica || urlFicha(cat, item);

/**
 * Sin nombre no se indexa (D-9): miles de páginas que solo cambian en un número
 * le restan calidad al sitio entero. Una copia sigue el estado del original: un
 * `noindex` junto a un canonical hacia otra página son señales contradictorias.
 */
export const esIndexable = (item) =>
  item.canonica ? !/\/\d+$/.test(item.canonica) : Boolean(item.nombre);

/**
 * WhatsApp y Facebook no siempre muestran WebP: la imagen para redes va en JPG. Y sale
 * de `/redes/` (el diseño sobre gris), no de `/stickers/`: el JPG no tiene transparencia
 * y Netlify la rellena de negro (spec 048, E-3).
 */
const imagenRedes = (file) => `${site.url}/.netlify/images?url=${archivoRedes(file)}&fm=jpg&w=600`;

/** `title` va SIN el " | EPICALCOS", que lo agregan `useSeo` y el prerender. */
export function metaFicha(cat, item, categoria) {
  const titulo = tituloDiseno(item, categoria);
  const base = {
    canonical: site.url + canonicaFicha(cat, item),
    image: imagenRedes(item.file),
    noindex: !esIndexable(item)
  };
  if (!item.nombre) {
    return {
      ...base,
      title: titulo,
      description: `${titulo}: calco de vinilo premium resistente al agua y al sol, en ${TAMANOS}. Sumala a tu pack desde ${MINIMO_CALCOS} calcos combinando categorías. Pagás con Mercado Pago, envíos a todo el país.`
    };
  }
  const corto = `Calco ${titulo}`;
  // Repetir la categoría cuando el nombre ya la dice ("Snape Harry Potter ·
  // Sticker de Harry Potter") gasta el renglón de Google en nada.
  const title = norm(titulo).includes(norm(categoria))
    ? corto
    : queEntre(LARGO_TITULO, [`${corto} · Sticker de ${categoria}`, corto]);
  const pack = `Armá tu pack desde ${MINIMO_CALCOS} calcos`;
  const vinilo = `Calco de ${titulo} en vinilo premium`;
  const agua = 'resistente al agua y al sol';
  return {
    ...base,
    title,
    description: queEntre(LARGO_DESCRIPCION, [
      `${vinilo}, ${agua}, en ${TAMANOS}. ${pack} combinando diseños. Envíos a todo el país.`,
      `${vinilo}, ${agua}, en ${TAMANOS}. ${pack}. Envíos a todo el país.`,
      `${vinilo}, en ${TAMANOS}. ${pack}. Envíos a todo el país.`
    ])
  };
}

/** El párrafo de "Descripción" de la ficha: el mismo en el HTML y en la página. */
export const textoDescripcion = (item, categoria) =>
  item.description ||
  `${tituloDiseno(item, categoria)} en vinilo premium de alta calidad. Corte preciso, colores vivos y terminación resistente al agua y al sol, ideal para notebook, botella, mate, casco y mucho más. Elegí el tamaño que mejor te quede: ${TAMANOS}.`;

/**
 * Sin `aggregateRating` ni `review`: no hay reseñas por diseño y no se inventan.
 * El precio es el de referencia (Pack Inicial) y no el que depende del carrito
 * de quien mira: el JSON-LD lo lee un buscador.
 */
export function jsonLdFicha(cat, item, categoria) {
  const meta = metaFicha(cat, item, categoria);
  const titulo = tituloDiseno(item, categoria);
  const { '@context': contexto, ...producto } = productJsonLd({
    id: item.id,
    sku: item.sku,
    url: meta.canonical,
    name: titulo,
    description: meta.description,
    image: item.file,
    categoryLabel: categoria,
    price: priceForSize(DEFAULT_SIZE),
    minQuantity: MINIMO_CALCOS,
    stock: 999
  });
  producto.image.push(meta.image);
  const { '@context': _, ...ruta } = breadcrumbJsonLd([
    { name: 'Inicio', url: '/' },
    { name: 'Categorías', url: '/categorias' },
    { name: categoria, url: `/categoria/${cat}` },
    { name: titulo, url: canonicaFicha(cat, item) }
  ]);
  return { '@context': contexto, '@graph': [producto, ruta] };
}

const miga = (partes) =>
  `<nav aria-label="Breadcrumb" class="mb-6"><ol class="flex flex-wrap items-center gap-1 text-xs sm:text-sm text-white/50">${partes
    .map(([nombre, to], i) =>
      to
        ? `<li class="flex items-center gap-1"><a href="${to}">${esc(nombre)}</a><span class="text-white/30 px-1">/</span></li>`
        : `<li class="flex items-center gap-1"><span class="${i === partes.length - 1 ? 'text-white/80' : ''}">${esc(nombre)}</span></li>`
    )
    .join('')}</ol></nav>`;

/**
 * El contenido de la ficha sin JavaScript. Repite las clases de layout de
 * `Producto.jsx` a propósito: se ve un instante antes de que monte React, y el
 * reemplazo no puede saltar (CLS).
 *
 * @param {{ emoji?: string, otros?: Array }} ctx  `otros` = ítems de la categoría a linkear
 */
export function cuerpoFicha(cat, item, categoria, { emoji = '', otros = [] } = {}) {
  const titulo = tituloDiseno(item, categoria);
  return [
    '<div class="page-gradient min-h-screen"><div class="container-app py-8">',
    miga([['Inicio', '/'], ['Categorías', '/categorias'], [categoria, `/categoria/${cat}`], [titulo]]),
    `<div class="flex items-center justify-between mb-4"><a href="/categoria/${cat}" class="btn-ghost !px-0 hover:!bg-transparent text-sm min-h-[44px] inline-flex items-center">← Volver a ${esc(categoria)}</a></div>`,
    '<div class="grid lg:grid-cols-2 gap-6 lg:gap-8 items-start">',
    '<div><div class="relative overflow-hidden rounded-3xl bg-white aspect-square shadow-[0_24px_80px_rgba(0,0,0,0.35)]">',
    `<img src="${esc(item.file)}" alt="${esc(item.alt || titulo)}" width="600" height="600" fetchpriority="high" class="absolute inset-0 w-full h-full object-contain ${item.fondo ? '' : 'p-6 sm:p-10 drop-shadow-[0_10px_24px_rgba(0,0,0,0.18)]'}" />`,
    '</div></div>',
    '<div class="card-glass p-5 sm:p-7">',
    `<span class="badge badge-soft mb-3">${esc(`${emoji} ${categoria}`.trim())}</span>`,
    `<h1 class="font-display font-extrabold text-3xl md:text-4xl leading-tight">${esc(titulo)}</h1>`,
    item.nombre ? `<p class="text-white/50 text-sm mt-1">${esc(referencia(item, categoria))}</p>` : '',
    `<p class="mt-4"><span class="gradient-text font-display font-extrabold text-4xl">${esc(formatPrice(priceForSize(DEFAULT_SIZE)))}</span> <span class="text-white/50 text-sm">c/u en tu pack · ${TAMANOS}</span></p>`,
    `<p class="text-white/60 text-sm mt-1">Mínimo ${MINIMO_CALCOS} calcos por pedido, combinando diseños.</p>`,
    '</div></div>',
    `<section class="mt-10 card-glass p-6 sm:p-8"><h2 class="font-display font-extrabold text-2xl mb-3">Descripción</h2><p class="text-white/70 leading-relaxed max-w-2xl">${esc(textoDescripcion(item, categoria))}</p></section>`,
    otros.length
      ? `<section class="mt-10"><h2 class="font-display font-extrabold text-2xl mb-4">Más de ${esc(categoria)}</h2><ul class="text-sm text-white/60 space-y-1">${otros
          .map((o) => `<li><a href="${urlFicha(cat, o)}">${esc(tituloDiseno(o, categoria))}</a></li>`)
          .join('')}</ul></section>`
      : '',
    '</div></div>'
  ].join('');
}

/** "Anime · #20": con esto pide el taller y se busca un diseño por WhatsApp (P-6). */
export const referencia = (item, categoria) => `${categoria} · #${numDeId(item.id)}`;

/** Los `n` diseños que siguen, con vuelta al principio: igual que "Más de…" en la página. */
export const siguientes = (items, i, n = 12) =>
  [...items.slice(i + 1), ...items.slice(0, i)].slice(0, n);

// ─── Categoría ───────────────────────────────────────────────────────────────

export const metaCategoria = (cat, categoria) => ({
  title: `${categoria} · Calcos premium`,
  description: `Calcos de ${categoria.toLowerCase()} en Rosario. Armá tu pack desde ${MINIMO_CALCOS} calcos combinando diseños, en ${TAMANOS}. Vinilo premium, pagás con Mercado Pago.`,
  canonical: `${site.url}/categoria/${cat}`
});

export const jsonLdCategoria = (cat, categoria) =>
  breadcrumbJsonLd([
    { name: 'Inicio', url: '/' },
    { name: 'Categorías', url: '/categorias' },
    { name: categoria, url: `/categoria/${cat}` }
  ]);

/** Todos los diseños con link y nombre: es por donde Google descubre cada ficha. */
export function cuerpoCategoria(cat, items, categoria, { emoji = '' } = {}) {
  return [
    '<div class="page-gradient min-h-screen"><div class="container-app py-10">',
    miga([['Inicio', '/'], ['Categorías', '/categorias'], [categoria]]),
    `<header class="mb-6"><span class="badge badge-soft mb-3">${esc(`${emoji} Categoría`.trim())}</span>`,
    `<h1 class="font-display font-extrabold text-4xl md:text-5xl"><span class="gradient-text">${esc(categoria)}</span></h1>`,
    `<p class="text-white/80 mt-3 max-w-xl">${items.length} ${items.length === 1 ? 'diseño' : 'diseños'}. Elegí el tamaño una vez y tocá + en los que quieras.</p></header>`,
    `<ul class="text-sm text-white/60 space-y-1">${items
      .map((it) => `<li><a href="${urlFicha(cat, it)}">${esc(tituloDiseno(it, categoria))}</a></li>`)
      .join('')}</ul>`,
    '</div></div>'
  ].join('');
}
