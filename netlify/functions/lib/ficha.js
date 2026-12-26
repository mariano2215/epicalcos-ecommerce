/**
 * A dónde va un pedido de ficha que NO tiene archivo propio (spec 048, design §6).
 *
 * El build escribe un HTML por ficha en su URL canónica
 * (`/producto/anime/goku-nino-silueta-dragon-ball-20`), y un archivo que existe
 * le gana a la regla de Netlify. Así que acá llega solo lo demás: el link viejo
 * con el número pelado, un nombre que después se corrigió, un diseño que cambió
 * de categoría o uno que ya no existe.
 *
 * Pura: los datos se piden por `leer`, y se testea sin red
 * (frontend/src/lib/fichaRedirect.test.js).
 *
 * Importa `nombreDiseno.js` del frontend en vez de espejarlo: la URL canónica se
 * arma en UN lugar. Con dos copias, el día que difieran cada link interno cae
 * acá, o peor, se redirige en círculo.
 */
import { archivoFicha, numDeId, parseFicha, urlFicha } from '../../../frontend/src/lib/nombreDiseno.js';

const SLUG = /^[a-z0-9-]{1,40}$/;

const a = (destino) => ({ tipo: 'redirige', destino });
const SHELL = { tipo: 'shell' };
const NO_ESTA = { tipo: 'no-esta' };

/**
 * @param {string} path  ruta pedida, sin query
 * @param {(archivo: string) => Promise<any>} leer  lee un JSON de /data
 * @returns {Promise<{tipo:'redirige',destino:string}|{tipo:'shell'}|{tipo:'no-esta'}>}
 */
export async function resolverFicha(path, leer) {
  const imagen = String(path).match(/^\/stickers\/([a-z0-9-]{1,40})\/(\d+)\.webp$/);
  if (imagen) {
    // La imagen de un diseño mudado: la piden los carritos guardados y los mails
    // de pedidos viejos. Una que no existe es un 404 de verdad, y no el HTML del
    // Home con status 200 que devolvía el fallback del SPA.
    const { disenos } = await leer('mudados');
    const nueva = disenos?.[`${imagen[1]}/${imagen[2]}`];
    return nueva ? a(`/stickers/${nueva}.webp`) : NO_ESTA;
  }
  if (path.startsWith('/stickers/')) return NO_ESTA;

  const [, , cat = '', param = '', ...resto] = path.split('/');
  // Se valida contra catalog.json ANTES de pedir el manifest: un JSON que no
  // existe no da 404, da index.html con 200 (el fallback del SPA).
  if (!SLUG.test(cat) || resto.some(Boolean)) return a('/categorias');
  const categorias = await leer('catalog');
  if (!categorias.some((c) => c.slug === cat)) return a('/categorias');

  const { num } = parseFicha(param);
  const categoria = a(`/categoria/${cat}`);
  if (!num) return categoria;

  const buscar = async (c, n) => (await leer(c)).find((it) => numDeId(it.id) === n);
  let destino = null;
  const item = await buscar(cat, num);
  if (item) destino = urlFicha(cat, item);
  else {
    const mudado = (await leer('mudados')).disenos?.[`${cat}/${num}`];
    if (mudado) {
      const [catNueva, numNuevo] = mudado.split('/');
      const it = await buscar(catNueva, numNuevo);
      if (it) destino = `/producto/${catNueva}/${archivoFicha(it)}`;
    }
  }
  if (!destino) return categoria;

  // Ya está en su URL canónica: falta el archivo porque el prerender lo salteó.
  // Se sirve la página igual. Redirigir acá sería un bucle.
  return destino === path ? SHELL : a(destino);
}
