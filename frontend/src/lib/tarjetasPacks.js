/**
 * Lo que dice cada tarjeta de pack (spec 047, RF-S1 a RF-S5), calculado con las
 * MISMAS reglas que el carrito y el servidor — nunca escrito a mano.
 *
 * El precio con transferencia redondea POR CALCO, como `pricedItems` en el
 * CartContext (y el servidor): 50 × round($858 × 0,9) = $38.600. Con el 10 %
 * sobre el total daría $38.610, y la tarjeta prometería $10 menos de lo que
 * cobra el checkout.
 */
import {
  PACKS_TARJETAS,
  TRANSFER_DISCOUNT,
  TRANSFER_MIN_SUBTOTAL,
  ahorroVsInicial,
  cotizarCalcos
} from '../config/pricing.js';
import { shipping } from '../config/site.js';

/**
 * @param {{ desde: number }} pack un escalón de la escalera
 * @returns {{ calcos: number, total: number, unitario: number, ahorroPct: number,
 *   transferencia: number|null, envioGratis: 'pais'|'rosario'|null }}
 */
export function datosTarjeta(pack) {
  const cot = cotizarCalcos(pack.desde);
  // El umbral se mide a precio de vidriera (P-3 = A), igual que el carrito.
  const transferencia =
    cot.total >= TRANSFER_MIN_SUBTOTAL
      ? Math.round(cot.unitario * (1 - TRANSFER_DISCOUNT)) * cot.cobradas
      : null;
  // El envío gratis también se mide sobre la vidriera (P-4 = B).
  const envioGratis =
    cot.total >= shipping.freeShippingThresholdNational
      ? 'pais'
      : cot.total >= shipping.freeShippingThresholdRosario
        ? 'rosario'
        : null;
  return {
    calcos: cot.cobradas,
    total: cot.total,
    unitario: cot.unitario,
    ahorroPct: ahorroVsInicial(cot.unitario),
    transferencia,
    envioGratis
  };
}

/** Las cinco tarjetas, en orden, con sus números. */
export const TARJETAS_PACKS = PACKS_TARJETAS.map((p) => ({ ...p, ...datosTarjeta(p) }));
