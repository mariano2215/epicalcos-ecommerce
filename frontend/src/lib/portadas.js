// src/lib/portadas.js
// Qué diseño muestra la card de cada categoría.
//
// La fórmula vivía adentro de CategoryCard, pero la grilla de /categorías
// necesita mirar TODAS las portadas juntas: la única forma de garantizar que
// dos categorías no muestren el mismo dibujo es resolverlas en conjunto, no
// card por card.
//
// Desde la spec 011 la elección además está FILTRADA: 12 diseños por categoría que
// quedan bien sobre el gris de la card. Los resuelve scripts/build-portadas.mjs y
// viajan en /data/portadas.json.

/**
 * Gris del catálogo: el recuadro de la card. Es también el de las imágenes de
 * `/redes/` (scripts/build-redes.py).
 *
 * Lo importan las dos puntas —`CategoryCard` para pintar y
 * `scripts/build-portadas.mjs` para saber qué buscar— justamente para que no
 * puedan desincronizarse.
 */
export const PORTADA_BG = '#F8F8F8';

/** Mismo slug → mismo número. Es lo que hace que la portada sea determinística. */
const hashDe = (slug) => [...slug].reduce((a, ch) => a + ch.charCodeAt(0), 0);

/**
 * Diseño que le toca a una categoría dentro de su propia carpeta.
 * `rotation` corre el índice: misma categoría + misma rotación → misma imagen.
 *
 * Se elige SIEMPRE de `portadas`. Hasta el 26/12/2026,
 * sin lista se sorteaba un número entre 1 y la cantidad: ya no sirve, porque el
 * archivo lleva el nombre del diseño y la numeración tiene huecos.
 *
 * @param {string} slug
 * @param {number} rotation
 * @param {string} [cover]      portada de /data/catalog.json, fallback
 * @param {string[]} [portadas] archivos elegibles sin extensión ("goku-22"), de
 *                              /data/portadas.json
 */
export function portadaDe(slug, rotation = 0, cover, portadas) {
  if (!slug || !portadas?.length) return cover;
  return `/stickers/${slug}/${portadas[(hashDe(slug) + rotation) % portadas.length]}.webp`;
}

/**
 * Identidad visual de un archivo. Dos categorías pueden tener el MISMO dibujo
 * en carpetas distintas (Disney y TV - Disney, Memes y TV - Bob Esponja…): son
 * archivos distintos con el mismo contenido. `duplicados` —generado por
 * scripts/build-duplicados.mjs— los colapsa en uno solo para poder detectarlo.
 */
const huella = (url, duplicados) => (url ? duplicados[url] || url : url);

/**
 * Rotación por categoría de forma que ninguna repita el diseño de otra.
 *
 * Empieza por `semilla` (la misma para todas: cambia en cada visita) y a la que
 * choca le corre la rotación hasta encontrar un diseño libre. Con una categoría
 * de N portadas prueba como mucho N veces: si todos están tomados se queda con
 * el último — mostrar algo repetido es mejor que no mostrar nada.
 *
 * @param {Array}  categorias  [{ slug }] en el orden en que se van a renderizar
 * @param {Object} counts      { [slug]: { cover, portadas } }
 * @param {number} semilla
 * @param {Object} duplicados  { [urlDuplicada]: urlCanónica }
 * @returns {Object} { [slug]: rotation }
 */
export function rotacionesSinRepetir(categorias, counts, semilla = 0, duplicados = {}) {
  const usadas = new Set();
  const out = {};

  for (const cat of categorias) {
    const cover = counts[cat.slug]?.cover;
    const portadas = counts[cat.slug]?.portadas;
    // Correr la rotación más allá de la lista sería dar vueltas sobre las mismas
    // imágenes.
    const opciones = portadas?.length || 0;
    let rot = semilla;

    // Las categorías de 1 portada (o sin catálogo) no tienen de dónde elegir.
    if (opciones > 1) {
      for (let intento = 0; intento < opciones; intento++) {
        const id = huella(
          portadaDe(cat.slug, semilla + intento, cover, portadas),
          duplicados
        );
        if (!usadas.has(id)) {
          rot = semilla + intento;
          usadas.add(id);
          break;
        }
        rot = semilla + intento;
      }
    } else {
      usadas.add(huella(portadaDe(cat.slug, semilla, cover, portadas), duplicados));
    }

    out[cat.slug] = rot;
  }

  return out;
}
