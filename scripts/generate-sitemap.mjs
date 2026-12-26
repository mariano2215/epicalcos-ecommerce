#!/usr/bin/env node
/**
 * generate-sitemap.mjs
 * Genera en frontend/public, desde la fuente real de datos:
 *   - sitemap.xml          → índice de los otros dos (es el que conoce Google)
 *   - sitemap-paginas.xml  → rutas estáticas indexables + una URL por categoría
 *   - sitemap-fichas.xml   → una URL por diseño, con su imagen (spec 048)
 *
 * De las fichas van SOLO las que tienen nombre y son canónicas: una "Anime #20"
 * es contenido vacío, y una copia declara que la buena es la otra. Mandarle a
 * Google una URL que la propia página dice que no indexe es contradecirse.
 *
 * Van en archivos separados para poder leer en Search Console cuántas fichas
 * se indexaron sin que las tape el resto del sitio.
 *
 * Corre en el prebuild de Netlify (npm run build en base=frontend). Las rutas
 * se resuelven contra este archivo (import.meta.url), no contra el cwd.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isSectionHidden } from '../frontend/src/config/site.js';
import { LANDING_SLUGS } from '../frontend/src/config/landings.js';
import { getCategory } from '../frontend/src/data/categories.js';
import { numDeId, urlFicha } from '../frontend/src/lib/nombreDiseno.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(__dirname, '..', 'frontend', 'public');
const CATALOG = join(PUBLIC, 'data', 'catalog.json');
const NOMBRES = join(__dirname, 'data', 'nombres.json');

const BASE = 'https://epicalcos.com';

// Rutas estáticas indexables (excluye checkout, pago-* y búsqueda interna).
// Las secciones despublicadas (HIDDEN_SECTIONS en frontend/src/config/site.js)
// se filtran solas: su ruta redirige, así que indexarlas sería una URL muerta.
const STATIC_ROUTES = [
  { path: '/', priority: 1.0 },
  { path: '/categorias', priority: 0.9 },
  // Solo la portada del armador: /armar-pack?n=10 es la misma página con un
  // parámetro, y `useSeo` ya canonicaliza sin query.
  { path: '/armar-pack', priority: 0.8 },
  { path: '/personalizados', priority: 0.8 },
  { path: '/negocio', priority: 0.8 },
  { path: '/archivos-imprimibles', priority: 0.8 },
  { path: '/mayorista', priority: 0.8 },
  { path: '/tatuajes', priority: 0.8 },
  { path: '/polaroid', priority: 0.8 },
  { path: '/contacto', priority: 0.5 },
  { path: '/politicas/envios', priority: 0.4 },
  { path: '/politicas/cambios', priority: 0.4 },
  { path: '/politicas/privacidad', priority: 0.3 },
  { path: '/terminos-y-condiciones', priority: 0.3 }
];

const escapeXml = (v) =>
  String(v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const catalog = JSON.parse(readFileSync(CATALOG, 'utf8'));

const routes = [
  ...STATIC_ROUTES.filter((r) => !isSectionHidden(r.path)),
  // Landings por caso de uso: contenido propio, no duplican ninguna categoría.
  ...LANDING_SLUGS.map((s) => ({ path: `/${s}`, priority: 0.7 })),
  ...catalog.map((c) => ({ path: `/categoria/${c.slug}`, priority: 0.8 }))
];

// Deduplicar por loc por las dudas.
const seen = new Set();
const unique = routes.filter((r) => (seen.has(r.path) ? false : seen.add(r.path)));

const urlEntry = (r) =>
  [
    '  <url>',
    `    <loc>${escapeXml(BASE + r.path)}</loc>`,
    ...(r.lastmod ? [`    <lastmod>${r.lastmod}</lastmod>`] : []),
    ...(r.priority ? [`    <priority>${r.priority.toFixed(1)}</priority>`] : []),
    ...(r.image ? [`    <image:image><image:loc>${escapeXml(BASE + r.image)}</image:loc></image:image>`] : []),
    '  </url>'
  ].join('\n');

const escribir = (archivo, cuerpo) =>
  writeFileSync(join(PUBLIC, archivo), ['<?xml version="1.0" encoding="UTF-8"?>', ...cuerpo, ''].join('\n'));

const XMLNS = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';

escribir('sitemap-paginas.xml', [`<urlset ${XMLNS}>`, ...unique.map(urlEntry), '</urlset>']);
const hijos = ['sitemap-paginas.xml'];

// Si algo de las fichas falla, el build sigue y el índice apunta solo a las
// páginas: un problema de SEO no puede frenar un deploy (RF-S12).
let fichas = [];
try {
  const registro = JSON.parse(readFileSync(NOMBRES, 'utf8')).disenos;
  for (const { slug } of catalog) {
    if (!getCategory(slug)) continue;
    for (const it of JSON.parse(readFileSync(join(PUBLIC, 'data', `${slug}.json`), 'utf8'))) {
      if (!it.nombre || it.canonica) continue;
      const r = registro[`${slug}/${numDeId(it.id)}`];
      // La fecha en que se nombró o se corrigió: es cuando cambió la página. La
      // del build diría todos los días que cambió todo, y Google deja de creerle.
      fichas.push({ path: urlFicha(slug, it), image: it.file, lastmod: r?.revisado || r?.propuesto });
    }
  }
  escribir('sitemap-fichas.xml', [
    `<urlset ${XMLNS} xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">`,
    ...fichas.map(urlEntry),
    '</urlset>'
  ]);
  hijos.push('sitemap-fichas.xml');
} catch (err) {
  fichas = [];
  console.warn('[sitemap] ⚠️ sin sitemap de fichas:', err?.message || err);
}

escribir('sitemap.xml', [
  `<sitemapindex ${XMLNS}>`,
  ...hijos.map((h) => `  <sitemap><loc>${BASE}/${h}</loc></sitemap>`),
  '</sitemapindex>'
]);
console.log(`[sitemap] ${unique.length} páginas (${catalog.length} categorías) + ${fichas.length} fichas`);
