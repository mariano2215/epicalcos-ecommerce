// src/lib/indiceBuscador.js
// Descarga única del índice de diseños (spec 048). Pesa ~100 KB comprimido, así
// que baja recién cuando la persona toca el buscador: nunca en la carga del Home.

import { slugDiseno } from './nombreDiseno.js';

let promesa = null;

/** Contenido de /data/buscador.json, o `null` si no se pudo bajar. */
export function cargarIndice() {
  promesa ??= fetch('/data/buscador.json')
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((indice) => {
      // Un corte de red no puede dejar al buscador sin diseños toda la visita.
      if (!indice) promesa = null;
      return indice;
    });
  return promesa;
}

/** Fila del índice → sticker, con la misma forma que sale de un manifest. */
export const itemDeIndice = ({ cat, num, nombre, sku }) => ({
  id: `${cat}-${num}`,
  file: `/stickers/${cat}/${num}.webp`,
  sku: sku || undefined,
  nombre,
  slug: slugDiseno(nombre)
});
