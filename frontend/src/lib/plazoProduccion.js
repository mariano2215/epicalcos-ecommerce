/**
 * Plazo de producción según el TAMAÑO del pedido (spec 031, RF-P3).
 * Función PURA, sin React.
 *
 * Mariano, 5/10/2026: los pedidos de 100 calcos o más llevan 3 a 5 días
 * hábiles de producción, de cualquier producto. Con menos, el plazo de
 * siempre (`shipping.production`). Hasta ese día el checkout y el mail le
 * prometían 2 a 3 días también a quien compraba la Promo Negocio o el pack de
 * 100: un plazo que el taller no cumple con esa cantidad.
 *
 * Las calcos se cuentan desde el ID de cada línea y su `quantity`, que son los
 * dos datos que tiene también el servidor (el pedido guardado y el que devuelve
 * Mercado Pago). Contarlas desde `meta` dejaría al mail sin forma de llegar al
 * mismo número.
 *
 * ⚠️ ESPEJO: netlify/functions/lib/plazoProduccion.js (el mail al cliente). Lo
 * verifica `plazoProduccion.test.js`.
 */
import { shipping } from '../config/site.js';
import { calcosDeLinea } from '../config/pricing.js';

/**
 * Cuántas calcos trae una línea: desde la spec 047 es la MISMA cuenta que usa
 * la escalera (`calcosDeLinea` de config/pricing.js), así el plazo y el precio
 * no pueden contar distinto. Incluye las calcos sorpresa (`relleno:`), que
 * también se imprimen. Hasta la 047 esta función tenía su propia lista de
 * tipos de línea.
 */
export { calcosDeLinea };

export function calcosDelPedido(items = []) {
  return items.reduce((total, linea) => total + calcosDeLinea(linea), 0);
}

/** ¿Lleva el plazo de los pedidos grandes? */
export function esPedidoVolumen(items = []) {
  return calcosDelPedido(items) >= shipping.produccionVolumenDesde;
}
