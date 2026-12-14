// Plazo de producción según el tamaño del pedido (spec 031, RF-P3), para el
// mail al cliente.
//
// ⚠️ ESPEJO de frontend/src/lib/plazoProduccion.js y de `produccionVolumen` /
// `produccionVolumenDesde` en frontend/src/config/site.js. Si cambia el plazo o
// el umbral allá, cambia acá: si no, el sitio promete un plazo y el mail otro.
// Lo verifica frontend/src/lib/plazoProduccion.test.js.
//
// Las calcos se cuentan desde el ID y la `quantity` de cada línea: es lo único
// que tiene el servidor (el pedido guardado o, si Blobs falla, los items que
// devuelve Mercado Pago, que traen además una línea `shipping`).

export const PRODUCCION_VOLUMEN = '3 a 5 días hábiles';
export const PRODUCCION_VOLUMEN_DESDE = 100;
// Las calcos de cada línea se cuentan con la MISMA función que la escalera
// (spec 047), relleno incluido: el plazo y el precio no pueden contar distinto.
import { calcosDeLinea } from './pricing.js';

export { calcosDeLinea };

export function calcosDelPedido(items = []) {
  return (items || []).reduce((total, linea) => total + calcosDeLinea(linea), 0);
}

export function esPedidoVolumen(items = []) {
  return calcosDelPedido(items) >= PRODUCCION_VOLUMEN_DESDE;
}
