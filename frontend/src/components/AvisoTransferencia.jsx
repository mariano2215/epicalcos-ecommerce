import { useCart, formatPrice } from '../context/CartContext.jsx';
import { TRANSFER_PCT, TRANSFER_MIN_SUBTOTAL } from '../config/pricing.js';

/**
 * El descuento por transferencia en el carrito, con cuánto se ahorra.
 *
 * Spec 047 (P-3 = A): el % corre desde `TRANSFER_MIN_SUBTOTAL` en productos,
 * a precio de vidriera — el total del Pack Termo—. Debajo, el aviso dice
 * cuánto falta, que es justamente lo que empuja a sumar calcos. Del 27/9 al
 * 14/12/2026 corría desde una sola calco.
 *
 * ⚠️ LA CONDICIÓN NO ES OPCIONAL: nunca "10% off" a secas. Corre SOLO pagando
 * por transferencia, y el medio se elige recién en el checkout (ver el
 * comentario de DiscountNote.jsx sobre el "10% off automático" de /categorias).
 *
 * `transferSavings` sale de `pricedItems`, la MISMA cuenta del checkout: el
 * ahorro que se muestra acá es exactamente el que se cobra.
 *
 * @param {{ className?: string, compacto?: boolean }} props
 */
export default function AvisoTransferencia({ className = '', compacto = false }) {
  const { transferSavings, items, subtotal } = useCart();
  if (!items.length) return null;
  const falta = Math.max(0, TRANSFER_MIN_SUBTOTAL - subtotal);

  return (
    <div
      className={`rounded-xl border ${falta > 0 ? 'border-white/10 bg-white/5' : 'border-emerald-500/30 bg-emerald-500/10'} ${
        compacto ? 'p-2.5 text-xs' : 'p-3.5 text-sm'
      } ${className}`}
    >
      {falta > 0 ? (
        <span className="text-white/80">
          🏦 Te faltan <strong className="text-white">{formatPrice(falta)}</strong> para el {TRANSFER_PCT}% OFF pagando por
          transferencia.
        </span>
      ) : (
        <span className="text-emerald-400 font-semibold">
          🏦 {TRANSFER_PCT}% OFF pagando por transferencia
          {transferSavings > 0 && <> · ahorrás {formatPrice(transferSavings)}</>}
        </span>
      )}
      {!compacto && (
        <p className="text-xs text-white/45 mt-1">
          Desde {formatPrice(TRANSFER_MIN_SUBTOTAL)} en productos. El medio de pago se elige en el checkout.
        </p>
      )}
    </div>
  );
}
