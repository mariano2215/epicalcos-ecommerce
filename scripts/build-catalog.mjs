#!/usr/bin/env node
/**
 * build-catalog.mjs
 * Escanea frontend/public/stickers/<categoria>/*.webp y genera:
 *   - frontend/public/data/<categoria>.json  → [{ id, file }]   (fetch on-demand por categoría)
 *   - frontend/public/data/catalog.json       → [{ slug, count, cover }]  (metadata liviana)
 *   - frontend/src/data/catalogStats.js       → CATEGORY_COUNT  (se hornea en el bundle)
 *   - frontend/public/data/buscador.json      → índice de nombres para el buscador (spec 048)
 *
 * Los nombres (nombre, slug, tags, alt) salen de scripts/data/nombres.json, y
 * solo los `aprobado`. Acá NO se editan: este script reescribe los manifests
 * enteros en cada corrida (ver scripts/nombres.mjs).
 *
 * Correr DESPUÉS de import-catalogo-completo.mjs y de build-duplicados.mjs (de
 * ahí sale la URL canónica de los diseños repetidos). Es resumible: regenera con lo que haya.
 *
 * Y DESPUÉS de este, build-portadas.mjs: decide qué diseños de cada categoría
 * sirven de portada (los de fondo gris uniforme) y escribe data/portadas.json.
 * Si se reemplaza el catálogo y no se corre, los índices quedan apuntando a
 * otros dibujos — hay un test que lo caza.
 */
import { readdirSync, statSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { numDeArchivo, slugDiseno, urlFicha } from '../frontend/src/lib/nombreDiseno.js';
import { norm } from '../frontend/src/lib/searchCatalog.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', 'frontend', 'public');
const STICKERS = join(ROOT, 'stickers');
const DATA = join(ROOT, 'data');

if (!existsSync(STICKERS)) {
  console.error('No existe', STICKERS, '— corré primero scripts/import-catalogo-completo.mjs');
  process.exit(1);
}
mkdirSync(DATA, { recursive: true });

// Por el número del final (2 antes que 10), y no por el nombre del archivo.
const byNum = (a, b) => numDeArchivo(a) - numDeArchivo(b);

/**
 * ¿La imagen trae su propio fondo (foto o dibujo sobre gris) o es un recorte
 * transparente? Se lee de la cabecera del WebP. La tarjeta lo necesita: con fondo
 * va de borde a borde, y un recorte lleva aire alrededor.
 */
function tieneFondo(ruta) {
  const b = readFileSync(ruta);
  const tipo = b.toString('latin1', 12, 16);
  if (tipo === 'VP8X') return !(b[20] & 0x10);
  if (tipo === 'VP8L') return !(b[24] & 0x10);
  return true; // 'VP8 ': con pérdida y sin canal alfa
}

const cats = readdirSync(STICKERS)
  .filter((d) => statSync(join(STICKERS, d)).isDirectory())
  .sort();

const catalog = [];

const NOMBRES = join(__dirname, 'data', 'nombres.json');
const nombres = existsSync(NOMBRES) ? JSON.parse(readFileSync(NOMBRES, 'utf8')).disenos : {};
/** Tope del índice comprimido (spec 048, RNF): se baja al tocar el buscador. */
const TOPE_INDICE = 153600;
const indice = {};

/** Copia → original (build-duplicados.mjs): corre ANTES que este script. */
const DUPLICADOS = join(DATA, 'duplicados.json');
const duplicados = existsSync(DUPLICADOS) ? JSON.parse(readFileSync(DUPLICADOS, 'utf8')) : {};
const porCategoria = [];

for (const slug of cats) {
  const dir = join(STICKERS, slug);
  const files = readdirSync(dir).filter(numDeArchivo).sort(byNum);
  if (files.length === 0) continue;

  // Preservar sku/stock ya asignados (los pone scripts/build-meta-feed.mjs).
  // Meta trackea productos por id → un rebuild NO debe borrar ni renumerar SKUs.
  const outPath = join(DATA, `${slug}.json`);
  const prevById = existsSync(outPath)
    ? Object.fromEntries(JSON.parse(readFileSync(outPath, 'utf8')).map((p) => [p.id, p]))
    : {};

  const items = files.map((f) => {
    const stem = numDeArchivo(f);
    const id = `${slug}-${stem}`;
    const item = { id, file: `/stickers/${slug}/${f}` };
    const prev = prevById[id];
    if (prev?.sku) {
      item.sku = prev.sku;
      item.stock = prev.stock ?? 50;
    }
    if (tieneFondo(join(dir, f))) item.fondo = 1;
    const n = nombres[`${slug}/${stem}`];
    if (n?.estado === 'aprobado') {
      item.nombre = n.nombre;
      item.slug = slugDiseno(n.nombre);
      item.tags = n.tags;
      item.alt = n.alt;
      // En el índice no se repiten los tags que ya están en el nombre: pesan y
      // no suman ningún resultado.
      const enNombre = ` ${norm(n.nombre)} `;
      const extra = n.tags.filter((t) => !enNombre.includes(` ${norm(t)}`));
      (indice[slug] ||= []).push([Number(stem), n.nombre, extra.join(' '), item.sku ?? '', ...(item.fondo ? [1] : [])]);
    }
    return item;
  });

  porCategoria.push({ outPath, slug, items });
  catalog.push({ slug, count: items.length, cover: items[0].file });
  console.log(`${slug}: ${items.length}`);
}

// La dirección canónica de una copia es la del original, que puede estar en otra
// categoría: por eso va en una segunda pasada, con todos los slugs ya armados.
const porArchivo = new Map(
  porCategoria.flatMap(({ slug, items }) => items.map((it) => [it.file, { slug, it }]))
);
for (const { outPath, items } of porCategoria) {
  for (const it of items) {
    const original = porArchivo.get(duplicados[it.file]);
    if (original) it.canonica = urlFicha(original.slug, original.it);
  }
  writeFileSync(outPath, JSON.stringify(items));
}

writeFileSync(join(DATA, 'catalog.json'), JSON.stringify(catalog, null, 0));
const total = catalog.reduce((a, c) => a + c.count, 0);

// La cantidad de categorías se muestra en el Hero y en las landings por caso de
// uso. Estaba escrita a mano ("99 categorías") en tres lugares y quedaba vieja
// cada vez que cambiaba el catálogo: ahora sale de acá.
//
// Se escribe como módulo JS y NO se lee de /data/catalog.json en runtime a
// propósito: el Hero es eager por LCP (regla 12) y un fetch para pintar un
// número del copy sería un salto de layout servido a costa del LCP. Como el
// build de Netlify no corre este script, el archivo se commitea igual que
// catalog.json.
const STATS_FILE = join(ROOT, '..', 'src', 'data', 'catalogStats.js');
writeFileSync(
  STATS_FILE,
  '// GENERADO por scripts/build-catalog.mjs — no editar a mano.\n' +
    '// Se regenera al correr el pipeline del catálogo y se commitea con él.\n\n' +
    '/** Categorías de calcos publicadas (las que tienen al menos un .webp). */\n' +
    `export const CATEGORY_COUNT = ${catalog.length};\n`
);

const textoIndice = JSON.stringify({ v: 1, c: indice });
const peso = gzipSync(textoIndice, { level: 9 }).length;
writeFileSync(join(DATA, 'buscador.json'), textoIndice);
if (peso > TOPE_INDICE) {
  console.error(`✗ buscador.json pesa ${peso} bytes comprimido (tope ${TOPE_INDICE}): partirlo por categoría (spec 048, design §3.3)`);
  process.exitCode = 1;
}

console.log(`\ncatalog.json → ${catalog.length} categorías, ${total} stickers`);
console.log(`buscador.json → ${Object.values(indice).flat().length} diseños con nombre, ${peso} bytes comprimido`);
console.log(`catalogStats.js → CATEGORY_COUNT = ${catalog.length}`);
