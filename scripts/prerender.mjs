#!/usr/bin/env node
/**
 * prerender.mjs — HTML propio para las páginas que tienen que leer los
 * buscadores: /personalizados (spec 023), las categorías y las fichas (spec 048).
 *
 * Corre en el `postbuild` de frontend/package.json, después de `vite build`:
 * toma `dist/index.html` y escribe un archivo por página con título, descripción,
 * canonical, Open Graph, JSON-LD y el contenido estático. Netlify sirve ese
 * archivo en su ruta (un archivo que existe le gana al fallback del SPA), así que
 * un buscador —o WhatsApp, que nunca corre JavaScript— lee la página completa.
 *
 * POR QUÉ `personalizados.html` Y NO `personalizados/index.html` (D-8): con una
 * carpeta, Netlify puede normalizar `/personalizados` → `/personalizados/` con un
 * 301 y contradecir el canonical sin barra. Se verifica con `curl` después de
 * cada deploy que toque esto. Vale igual para las fichas y las categorías.
 *
 * ⚠️ NUNCA CORTA EL BUILD (D-9): un problema de SEO no puede frenar el deploy de
 * un arreglo de ventas. Cada bloque tiene su try/catch: si se caen las fichas,
 * /personalizados sale igual. Lo que sí frena son los tests de los builders
 * (`prerender.test.js`, `fichaEstatica.test.js`), que corren antes del build.
 *
 * Una página que falla queda SIN archivo, y no con una copia de index.html: la
 * sirven igual el fallback del SPA o la function `ficha`.
 */
import { readFileSync, writeFileSync, readdirSync, copyFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST = join(__dirname, '..', 'frontend', 'dist');
const INDEX = join(DIST, 'index.html');

const indexHtml = readFileSync(INDEX, 'utf8');
const leerData = (archivo) => JSON.parse(readFileSync(join(DIST, 'data', `${archivo}.json`), 'utf8'));
const miles = (n) => n.toLocaleString('es-AR');
const mb = (bytes) => `${(bytes / 1024 / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB`;

/** Chunk de la ruta, para el `modulepreload`: acorta el "Cargando…" entre el HTML y React. */
const chunkDe = (ruta) => {
  const f = readdirSync(join(DIST, 'assets')).find((n) => new RegExp(`^${ruta}-[\\w-]+\\.js$`).test(n));
  return f ? `/assets/${f}` : null;
};

/**
 * Si la sección está oculta (`HIDDEN_SECTIONS`), NO se genera nada: el archivo
 * le ganaría a la redirección del SPA y la página "apagada" seguiría viva.
 */
async function personalizados() {
  const salida = join(DIST, 'personalizados.html');
  // Los imports van ACÁ adentro: un error al cargar un módulo también cae en el catch.
  const { site, isSectionHidden } = await import('../frontend/src/config/site.js');
  if (isSectionHidden('personalizados')) {
    console.log('[prerender] /personalizados está oculta (HIDDEN_SECTIONS): no se genera nada.');
    return;
  }
  try {
    const { prerenderRuta } = await import('../frontend/src/lib/prerender.js');
    const { RUTA, jsonLdPersonalizados, cuerpoPersonalizados } = await import('../frontend/src/lib/personalizadosEstatico.js');
    const { SEO } = await import('../frontend/src/config/personalizadosLanding.js');

    const chunk = chunkDe('Personalizados');
    const html = prerenderRuta(indexHtml, {
      title: `${SEO.title} | ${site.name}`,
      description: SEO.description,
      canonical: `${site.url}${RUTA}`,
      image: `${site.url}${SEO.imagen}`,
      jsonLd: jsonLdPersonalizados(),
      cuerpo: cuerpoPersonalizados(),
      modulepreload: chunk
    });
    writeFileSync(salida, html);
    console.log(
      `[prerender] ✓ dist/personalizados.html (${(html.length / 1024).toFixed(1)} kB)` +
        (chunk ? '' : ' — sin modulepreload: no se encontró el chunk Personalizados-*.js')
    );
  } catch (err) {
    copyFileSync(INDEX, salida);
    throw err;
  }
}

/** Un HTML por categoría, con el link a cada uno de sus diseños (RF-S9). */
async function categorias() {
  const { site } = await import('../frontend/src/config/site.js');
  const { getCategory } = await import('../frontend/src/data/categories.js');
  const { prerenderRuta } = await import('../frontend/src/lib/prerender.js');
  const { metaCategoria, jsonLdCategoria, cuerpoCategoria } = await import('../frontend/src/lib/fichaEstatica.js');

  const dir = join(DIST, 'categoria');
  mkdirSync(dir, { recursive: true });
  const modulepreload = chunkDe('Category');
  let hechas = 0;
  for (const { slug } of leerData('catalog')) {
    const cat = getCategory(slug);
    // Una carpeta sin alta en categories.js: el SPA la redirige a /categorias.
    if (!cat) continue;
    try {
      const meta = metaCategoria(slug, cat.name);
      const html = prerenderRuta(indexHtml, {
        ...meta,
        title: `${meta.title} | ${site.name}`,
        robots: 'index,follow',
        jsonLd: jsonLdCategoria(slug, cat.name),
        cuerpo: cuerpoCategoria(slug, leerData(slug), cat.name, { emoji: cat.emoji }),
        modulepreload
      });
      writeFileSync(join(dir, `${slug}.html`), html);
      hechas++;
    } catch (err) {
      console.warn(`[prerender] ⚠️ categoría ${slug} sin archivo propio: ${err.message}`);
    }
  }
  console.log(`[prerender] categorías: ${hechas} ✓`);
}

/** Un HTML por diseño, en su URL canónica (RF-S1). */
async function fichas() {
  const { site } = await import('../frontend/src/config/site.js');
  const { getCategory } = await import('../frontend/src/data/categories.js');
  const { archivoFicha } = await import('../frontend/src/lib/nombreDiseno.js');
  const { prerenderRuta } = await import('../frontend/src/lib/prerender.js');
  const { metaFicha, jsonLdFicha, cuerpoFicha, siguientes } = await import('../frontend/src/lib/fichaEstatica.js');

  const modulepreload = chunkDe('Producto');
  let hechas = 0;
  let bytes = 0;
  const salteadas = [];
  for (const { slug } of leerData('catalog')) {
    const cat = getCategory(slug);
    if (!cat) continue;
    let items;
    try {
      items = leerData(slug);
      mkdirSync(join(DIST, 'producto', slug), { recursive: true });
    } catch (err) {
      salteadas.push(`${slug} entera (${err.message})`);
      continue;
    }
    items.forEach((item, i) => {
      try {
        const meta = metaFicha(slug, item, cat.name);
        const html = prerenderRuta(indexHtml, {
          ...meta,
          title: `${meta.title} | ${site.name}`,
          robots: meta.noindex ? 'noindex,follow' : 'index,follow',
          jsonLd: jsonLdFicha(slug, item, cat.name),
          cuerpo: cuerpoFicha(slug, item, cat.name, { emoji: cat.emoji, otros: siguientes(items, i) }),
          modulepreload,
          semilla: { cat: slug, item }
        });
        writeFileSync(join(DIST, 'producto', slug, `${archivoFicha(item)}.html`), html);
        hechas++;
        bytes += Buffer.byteLength(html);
      } catch (err) {
        salteadas.push(`${item?.id} (${err.message})`);
      }
    });
  }
  console.log(`[prerender] fichas: ${miles(hechas)} ✓ · ${salteadas.length} salteadas · ${mb(bytes)}`);
  if (salteadas.length) console.warn(`[prerender] ⚠️ sin archivo propio: ${salteadas.slice(0, 10).join(', ')}`);
}

for (const [nombre, bloque] of Object.entries({ personalizados, categorias, fichas })) {
  try {
    await bloque();
  } catch (err) {
    console.warn(`[prerender] ⚠️ falló "${nombre}"; esas páginas se publican sin HTML propio:`, err?.message || err);
  }
}
