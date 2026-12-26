// src/lib/buscarDisenos.js
// Búsqueda de DISEÑOS por nombre y palabras clave (spec 048, design §8.2).
// searchCatalog.js busca categorías; esto es lo que faltaba: "goku" lleva a los
// diseños de Goku y no a una grilla de 118.
//
// Puro: recibe el índice ya descargado (lib/indiceBuscador.js).

import { norm } from './searchCatalog.js';

/** Palabras que no filtran: las tienen todos los diseños, o ninguno. */
export const STOPWORDS = new Set(
  ('calco calcos calcomania calcomanias sticker stickers pegatina pegatinas diseno disenos ' +
    'de del la el los las para con y en un una mi a al por que').split(' ')
);

/**
 * Dónde se pega, no qué muestra. "calco de goku para el termo" busca Goku.
 * ⚠️ `mate` NO está a propósito: el mate se dibuja (hay decenas de diseños), y
 * con él en la lista "frase mate" buscaría solo "frase".
 */
export const USOS = new Set(
  ('termo termos botella botellas notebook laptop compu computadora celular celu funda casco cascos ' +
    'auto autos moto motos bici bicis skate heladera cuaderno cuadernos valija').split(' ')
);

const limpiar = (s) => norm(s).replace(/['’]/g, '').replace(/[^a-z0-9ñ]+/g, ' ').trim();

/** Lo que hay que encontrar. Vacío = solo había usos o relleno (RF-B6). */
export const tokenizar = (q) =>
  limpiar(q).split(' ').filter((t) => t && !STOPWORDS.has(t) && !USOS.has(t));

/** "gatos" → gatos, gato · "corazones" → corazones, corazone, corazon. */
export function variantes(token) {
  const out = [token];
  if (token.length > 3 && token.endsWith('s')) out.push(token.slice(0, -1));
  if (token.length > 4 && token.endsWith('es')) out.push(token.slice(0, -2));
  return out;
}

/**
 * ¿Alguna palabra del texto EMPIEZA con el token? Por prefijo y no en cualquier
 * lado: "boca" no tiene que encontrar "rocaboca", y mientras se escribe "gok" ya
 * tiene que aparecer Goku. El singular también va del lado del texto: "gato"
 * encuentra "Gatitos" por el tag, y "corazón" encuentra "Corazones" por prefijo.
 */
const contiene = (texto, vars) => vars.some((v) => texto.includes(` ${v}`));

/** Texto preparado una sola vez por índice: normalizar 6.700 nombres por tecla se nota. */
const preparados = new WeakMap();

function preparar(indice) {
  if (preparados.has(indice)) return preparados.get(indice);
  const filas = [];
  for (const [cat, disenos] of Object.entries(indice.c || {})) {
    for (const [num, nombre, tags, sku, fondo] of disenos) {
      filas.push({ cat, num, nombre, sku, fondo, n: ` ${limpiar(nombre)} `, t: ` ${limpiar(tags || '')} ` });
    }
  }
  preparados.set(indice, filas);
  return filas;
}

/**
 * @param {string} q
 * @param {{c: Object}} indice  contenido de /data/buscador.json
 * @param {number} [limite]
 * @param {string[]} [categorias] slugs que matchean la consulta por alias: a
 *        igual puntaje van primero
 * @returns {{ total: number, disenos: Array<{cat,num,nombre,sku,fondo}> }}
 */
export function buscarDisenos(q, indice, limite = Infinity, categorias = []) {
  const toks = tokenizar(q);
  // Con una letra matchea medio catálogo.
  if (!indice || !toks.length || toks.join('').length < 2) return { total: 0, disenos: [] };
  const vars = toks.map(variantes);
  const frase = ` ${toks.join(' ')} `;
  const prioridad = new Map(categorias.map((c, i) => [c, i]));

  const hits = [];
  for (const d of preparar(indice)) {
    let enNombre = 0;
    let ok = true;
    for (const v of vars) {
      if (contiene(d.n, v)) enNombre++;
      else if (!contiene(d.t, v)) { ok = false; break; }
    }
    if (!ok) continue;
    const puntos = d.n.includes(frase) ? 100 : enNombre === vars.length ? 70 : 40;
    hits.push({ d, puntos, p: prioridad.get(d.cat) ?? 999 });
  }
  // `sort` es estable: a igualdad queda el orden del índice (categoría, número).
  hits.sort((a, b) => b.puntos - a.puntos || a.p - b.p);
  return {
    total: hits.length,
    disenos: hits.slice(0, limite).map(({ d }) => ({ cat: d.cat, num: d.num, nombre: d.nombre, sku: d.sku, fondo: d.fondo }))
  };
}

/**
 * Filtro del buscador de adentro de una categoría: nombre, tags y número. Un
 * número solo busca el diseño con ESE número: con "20" salían además el 120 y el
 * 200, y quien escribe un número ya sabe cuál quiere.
 *
 * @param {string} q
 * @param {Array<{num:string, titulo:string, tags?:string[]}>} stickers
 */
export function filtrarEnCategoria(q, stickers) {
  const term = limpiar(q);
  if (!term) return stickers;
  const numero = term.match(/^\d+$/)?.[0];
  const exacto = numero && stickers.filter((s) => s.num === String(Number(numero)));
  if (exacto?.length) return exacto;
  // Acá no se descartan usos ni relleno: mientras se tipea "de" no puede
  // aparecer la grilla vacía, así que lo descartado simplemente no filtra.
  const vars = tokenizar(q).map(variantes);
  return stickers.filter((s) => {
    const texto = ` ${limpiar(s.titulo)} ${(s.tags || []).map(limpiar).join(' ')} `;
    return vars.every((v) => contiene(texto, v));
  });
}
