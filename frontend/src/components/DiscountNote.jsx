import { TRANSFER_PCT, TRANSFER_OFF, TRANSFER_DESDE, MINIMO_CALCOS } from '../config/pricing.js';

/**
 * La condición del descuento por transferencia, escrita UNA sola vez.
 *
 * NO es automático: corre solo pagando por transferencia bancaria (ver
 * TRANSFER_PAYMENT_METHOD en config/pricing.js). Antes cada pantalla lo contaba
 * a su manera —"10% off automático" en /categorias, "10% off" a secas en el
 * hero— y el cliente se enteraba de la condición recién al elegir medio de pago
 * en el checkout. Todo el sitio consume estas constantes para que la promesa
 * sea siempre la misma.
 *
 * Spec 027 (26/9/2026): 15 % en cualquier compra, desde 1 calco (20 % desde la
 * spec 029, 1/10/2026 — el número sale de TRANSFER_PCT). Hasta la 027 era
 * 10 % desde 10 calcos, y esta caja tenía tres estados ("ya llegaste", "te
 * faltan N", "desde 10"); sin umbral queda uno solo.
 *
 * Spec 047 (14/12/2026): vuelve el umbral —desde $ 29.900 en productos, a precio
 * de vidriera— y se suma la regla que más importa en estas pantallas: el
 * pedido mínimo y que el precio baja con la cantidad.
 */
export const BULK_DISCOUNT_SHORT = TRANSFER_OFF;
export const BULK_DISCOUNT_LONG =
  `Mínimo ${MINIMO_CALCOS} calcos por pedido, combinando categorías: cuantas más, menos pagás cada una. ` +
  `${TRANSFER_PCT}% OFF pagando por transferencia ${TRANSFER_DESDE}.`;

/**
 * Caja del descuento por transferencia. Se usa en la grilla de categoría, en la
 * ficha de producto y en las landings de uso.
 *
 * @param {{ className?: string }} props
 */
export default function DiscountNote({ className = '' }) {
  return (
    <div className={`rounded-xl bg-white/5 border border-white/10 px-4 py-2.5 text-sm text-white/70 flex items-start gap-2 ${className}`}>
      <span aria-hidden>🏷️</span>
      <span>{BULK_DISCOUNT_LONG}</span>
    </div>
  );
}
