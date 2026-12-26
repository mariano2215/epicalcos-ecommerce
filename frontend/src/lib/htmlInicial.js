// src/lib/htmlInicial.js
// El contenido que el build dejó escrito en `#root` (scripts/prerender.mjs).
//
// React lo borra al montar, y mientras baja el código de la ruta mostraba
// "Cargando…": el diseño aparecía, desaparecía y volvía a aparecer, y el pie de
// página saltaba de lugar (CLS 0,14 en una ficha, medido el 26/12/2026). El
// fallback de App.jsx vuelve a poner este HTML hasta que la página está lista.
//
// Se lee UNA vez y al importar el módulo, antes del render: después ya no está.
const raiz = typeof document === 'undefined' ? null : document.getElementById('root');

const inicial = raiz?.innerHTML.trim() ? { ruta: window.location.pathname, html: raiz.innerHTML } : null;

/** HTML de esta ruta, o `null` si la página no venía escrita o ya se navegó a otra. */
export const htmlInicial = (ruta) => (inicial?.ruta === ruta ? inicial.html : null);
