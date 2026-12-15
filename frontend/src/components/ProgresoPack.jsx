import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useCart, formatPrice } from '../context/CartContext.jsx';
import { MINIMO_CALCOS } from '../config/pricing.js';
import { trackMinimoBloqueado, trackRellenoElegido } from '../lib/analytics.js';

/**
 * Dónde está el carrito en la escalera de packs (spec 047): el mínimo, el
 * escalón alcanzado, cuánto falta para el siguiente y las calcos sorpresa.
 *
 * Todo sale de `cotizacion` y `proximo` del CartContext —la MISMA cuenta que
 * cobra el servidor—, así que el "te faltan" no puede prometer un precio que
 * después el checkout no da.
 *
 * `id` va al párrafo del motivo: el botón de checkout deshabilitado lo apunta
 * con `aria-describedby` para que un lector de pantalla diga POR QUÉ no anda.
 *
 * `compacto` es para el carrito lateral: a 375 px el botón de checkout tiene
 * que quedar a la vista (ver el comentario de FreeShippingProgress).
 *
 * `origen` va al evento `minimo_bloqueado` (`drawer` / `carrito`).
 *
 * @param {{ compacto?: boolean, id?: string, origen?: string, onNavegar?: () => void, className?: string }} props
 */
export default function ProgresoPack({ compacto = false, id, origen = 'carrito', onNavegar, className = '' }) {
  const { calcos, cotizacion, faltanMinimo, proximo, lineaRelleno } = useCart();
  const bloqueado = calcos > 0 && faltanMinimo > 0;
  useEffect(() => {
    if (bloqueado) trackMinimoBloqueado({ calcos, faltan: faltanMinimo, origen });
  }, [bloqueado, calcos, faltanMinimo, origen]);
  if (!calcos) return null;

  const texto = compacto ? 'text-xs' : 'text-sm';
  const barra = (pct, label) => (
    <div
      className={`${compacto ? 'mt-2 h-1.5' : 'mt-2.5 h-2'} rounded-full bg-white/10 overflow-hidden`}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${pct}%`, background: 'linear-gradient(90deg,#FF1B8D,#FF5A1F)' }}
      />
    </div>
  );

  // Debajo del mínimo: lo único que importa es completarlo.
  if (faltanMinimo > 0) {
    const pct = Math.round((calcos / MINIMO_CALCOS) * 100);
    return (
      <div className={`rounded-xl border border-brand-yellow/40 bg-brand-yellow/10 ${compacto ? 'p-2.5' : 'p-3.5'} ${className}`}>
        <p id={id} className={`${texto} text-white/85`} role="status">
          {/* AC-M1: "Te falta 1 calco", no "Te faltan 1 calco". */}
          {faltanMinimo === 1 ? 'Te falta' : 'Te faltan'}{' '}
          <strong className="text-white">{faltanMinimo} calco{faltanMinimo === 1 ? '' : 's'}</strong> para completar el
          mínimo de {MINIMO_CALCOS} unidades.
        </p>
        {barra(pct, `Progreso hacia el mínimo de ${MINIMO_CALCOS} calcos`)}
        {!compacto && (
          <p className="text-xs text-white/50 mt-2">
            Combiná diseños de cualquier categoría y tus personalizadas.{' '}
            <Link to="/categorias" onClick={onNavegar} className="underline decoration-white/30 underline-offset-2 hover:text-white">
              Sumar calcos
            </Link>
          </p>
        )}
      </div>
    );
  }

  const pct = proximo ? Math.round((calcos / (calcos + proximo.faltan)) * 100) : 100;
  return (
    <div className={`rounded-xl border border-white/10 bg-white/5 ${compacto ? 'p-2.5' : 'p-3.5'} ${className}`}>
      <p className={`${texto} text-white/80`}>
        <span className="text-emerald-400 font-semibold">✓ {cotizacion.escalon.nombre}</span>
        {cotizacion.escalon.nombre ? ' · ' : ''}
        <strong className="text-white tabular-nums">{formatPrice(cotizacion.unitario)}</strong> c/u
      </p>
      {proximo && (
        <>
          <p className={`${texto} text-white/70 mt-1`}>
            Sumá <strong className="text-white">{proximo.faltan}</strong> calco{proximo.faltan === 1 ? '' : 's'} y pasás al{' '}
            {proximo.escalon.nombre || `pack de ${proximo.escalon.desde}`}:{' '}
            <strong className="text-white tabular-nums">{formatPrice(proximo.escalon.unitario)}</strong> c/u.
          </p>
          {barra(pct, 'Progreso hacia el próximo pack')}
        </>
      )}
      {lineaRelleno && (
        <p className={`${texto} text-emerald-300 mt-2`}>
          🎁 Te sumamos {lineaRelleno.quantity} calco{lineaRelleno.quantity === 1 ? '' : 's'} sorpresa: el{' '}
          {cotizacion.escalon.nombre} cuesta lo mismo.{' '}
          {!compacto && (
            <Link
              to="/categorias"
              onClick={() => {
                trackRellenoElegido({ pack: cotizacion.escalon.id, relleno: lineaRelleno.quantity });
                onNavegar?.();
              }}
              className="underline decoration-white/30 underline-offset-2 text-white/80 hover:text-white"
            >
              ¿Preferís elegirlas?
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
