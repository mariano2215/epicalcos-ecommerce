/**
 * Las animaciones de vuelo, sin que el arranque las pague: el código baja en
 * reposo (lo pide `iniciarMotion`) o en el primer toque, lo que pase antes.
 * Quien llama ya agregó la calco: que esto tarde o falle no cambia nada.
 */
let modulo = null;
const pedir = () => import('./vuelo.js').then((m) => (modulo = m));
export const precargarVuelo = () => { pedir().catch(() => {}); };

const diferida = (nombre) => (...args) => {
  if (modulo) modulo[nombre](...args);
  else pedir().then((m) => m[nombre](...args)).catch(() => {});
};
export const volarAlCarrito = diferida('volarAlCarrito');
export const volarA = diferida('volarA');
export const celebrar = diferida('celebrar');
