import { useCart, formatPrice } from '../context/CartContext.jsx';
import { ESCALERA, TRANSFER_PCT, TRANSFER_MIN_SUBTOTAL } from '../config/pricing.js';

/**
 * El precio del pack, transparente (spec 047): cuántas calcos, a cuánto cada
 * una, cuánto se ahorra contra el Pack Inicial (P-5 = B: nunca contra un precio
 * que no se cobra) y qué pasa pagando por transferencia.
 *
 * El ahorro se mide solo sobre las calcos: Polaroid, tatuajes o imprimibles no
 * tienen escalera.
 */
export default function DesglosePack({ className = '' }) {
  const { calcos, cotizacion, lineaRelleno, subtotal, transferSavings, faltanMinimo } = useCart();
  if (!calcos || faltanMinimo > 0) return null;

  const inicial = ESCALERA[0].unitario;
  const ahorro = (inicial - cotizacion.unitario) * cotizacion.cobradas;
  const faltaTransferencia = Math.max(0, TRANSFER_MIN_SUBTOTAL - subtotal);

  return (
    <dl className={`rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-sm space-y-1.5 ${className}`}>
      <div className="flex justify-between gap-3">
        <dt className="text-white/60">Calcos en tu pack</dt>
        <dd className="tabular-nums">
          {calcos}
          {lineaRelleno ? ` + ${lineaRelleno.quantity} sorpresa` : ''}
        </dd>
      </div>
      <div className="flex justify-between gap-3">
        <dt className="text-white/60">Precio por calco</dt>
        <dd className="tabular-nums">
          {formatPrice(cotizacion.unitario)}
          {cotizacion.escalon.nombre && <span className="text-white/45"> · {cotizacion.escalon.nombre}</span>}
        </dd>
      </div>
      {ahorro > 0 && (
        <div className="flex justify-between gap-3 text-emerald-400">
          <dt>Ahorrás contra el Pack Inicial ({formatPrice(inicial)} c/u)</dt>
          <dd className="tabular-nums whitespace-nowrap">−{formatPrice(ahorro)}</dd>
        </div>
      )}
      <div className="flex justify-between gap-3 pt-1 border-t border-white/10">
        <dt className="text-white/60">Pagando por transferencia</dt>
        <dd className="tabular-nums text-right">
          {faltaTransferencia > 0 ? (
            <span className="text-white/60">
              {TRANSFER_PCT}% OFF desde {formatPrice(TRANSFER_MIN_SUBTOTAL)} · te faltan {formatPrice(faltaTransferencia)}
            </span>
          ) : (
            <span className="text-emerald-400 font-semibold">{formatPrice(subtotal - transferSavings)}</span>
          )}
        </dd>
      </div>
    </dl>
  );
}
