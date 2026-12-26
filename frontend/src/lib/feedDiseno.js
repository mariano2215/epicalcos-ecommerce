// src/lib/feedDiseno.js
// Textos de un diseño en el catálogo de Meta (spec 048, design §9). Puro: lo usa
// scripts/build-meta-feed.mjs, y vive acá para poder testearlo sin correr el
// script, que reescribe los manifests y el registro de SKUs.
import { MINIMO_CALCOS } from '../config/pricing.js';
import { numDeId, urlFicha } from './nombreDiseno.js';

const COMUN = `resistente al agua y al sol, en 4 y 6 cm. Packs desde ${MINIMO_CALCOS} calcos, combinables entre categorías. Hecho en Rosario, envíos a todo el país.`;

/**
 * @param {{ marca?: boolean, conNombreDeMarca: boolean }} op
 *   `marca`: el diseño nombra algo de un tercero (Goku, Nike).
 *   `conNombreDeMarca`: el paso de la publicación, ver NOMBRES_DE_MARCA en el script.
 */
export function textosFeed(cat, categoria, item, { marca, conNombreDeMarca }) {
  const usaNombre = Boolean(item.nombre) && (!marca || conNombreDeMarca);
  return {
    title: usaNombre ? `${item.nombre} · ${categoria}` : `${categoria} · Calco #${numDeId(item.id)}`,
    description: usaNombre
      ? `Calco de ${item.nombre} (${categoria}). Vinilo premium ${COMUN}`
      : `Calco premium de ${categoria}. Vinilo ${COMUN}`,
    // El link lleva el nombre aunque el título todavía no: es la URL real, y con
    // la vieja cada clic de un anuncio pagaría una redirección.
    link: urlFicha(cat, item),
    // Para poder excluir los de marca de un conjunto de productos si Meta los
    // objeta. Sin nombre no se sabe: queda vacío.
    custom_label_1: item.nombre ? (marca ? 'marca_tercero' : 'propio') : ''
  };
}
