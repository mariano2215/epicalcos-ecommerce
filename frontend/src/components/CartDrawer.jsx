import { Link, useNavigate } from 'react-router-dom';
import { useCart, formatPrice } from '../context/CartContext.jsx';
import FreeShippingProgress from './FreeShippingProgress.jsx';
import AvisoTransferencia from './AvisoTransferencia.jsx';
import ProgresoPack from './ProgresoPack.jsx';
import { MINIMO_CALCOS } from '../config/pricing.js';
import OrderBump from './OrderBump.jsx';
import { CyberUpsellCarrito } from './cyber/CyberAvisos.jsx';
import { useMontaje, useListaAnimada } from '../motion/hooks.js';
import NumeroVivo from '../motion/NumeroVivo.jsx';
import { useCuponEnCarrito, CuponEnCarritoLinea } from './popup/CuponEnCarrito.jsx';

// `custom`: cada línea es UN diseño personalizado y su cantidad son las copias.
const EDITABLE = new Set(['sticker', 'fixed', 'custom']);

// Mismo criterio que routes/Cart.jsx: las calcos sorpresa (spec 047) son una
// línea DERIVADA de la escalera: no se editan ni se quitan, se van solas
// cuando el pedido sale del tope del pack.
const esRelleno = (item) => item.type === 'relleno';

/** El motivo del botón deshabilitado (lo lee `aria-describedby`). */
const MOTIVO_MINIMO_ID = 'motivo-minimo-drawer';

export default function CartDrawer() {
  const {
    drawerOpen, closeDrawer, items, removeItem, setQty, subtotal, physicalSubtotal, clear,
    digitalOnly, bloqueadoPorMinimo,
    algunaPromoNxM, promoProxima,
    promoFreeUnits, promoSavings, promoUnits, promoToNextFree
  } = useCart();
  const navigate = useNavigate();
  const totalSinCupon = algunaPromoNxM ? subtotal - promoSavings : subtotal;
  // Antes del `return null`: es un hook y tiene que correr en todos los renders.
  const cupon = useCuponEnCarrito({ totalActual: totalSinCupon });

  // Sigue montado lo que tarda en irse (spec 050). `saliendo` lo deja sin
  // clics: un toque de más no puede sumar en un carrito que ya se cerró.
  const { montado, saliendo } = useMontaje(drawerOpen);
  const lista = useListaAnimada(montado ? items.map((i) => i.id) : []);

  if (!montado) return null;

  const goCheckout = () => {
    if (bloqueadoPorMinimo) return;
    closeDrawer();
    navigate('/checkout');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" data-saliendo={saliendo ? '' : undefined}>
      <div className="panel-velo absolute inset-0 bg-black/70" onClick={closeDrawer} />
      <aside data-drawer className="panel-lateral absolute right-0 top-0 h-full w-full sm:w-[420px] bg-bg-deep border-l border-white/10 flex flex-col">
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <h3 className="font-display font-extrabold text-xl">Tu carrito</h3>
          <button onClick={closeDrawer} className="btn-ghost text-2xl">✕</button>
        </div>

        <div ref={lista} className="relative flex-1 overflow-y-auto overflow-x-hidden p-5 space-y-4">
          {items.length === 0 && (
            <div className="text-center text-white/60 py-10">
              <div className="text-5xl mb-2">🛒</div>
              <p>Tu carrito está vacío.</p>
              <Link to="/categorias" onClick={closeDrawer} className="btn-primary mt-5 inline-flex">
                Ver categorías
              </Link>
            </div>
          )}

          {items.map((item) => (
            <div key={item.id} data-linea={item.id} className="card-glass p-3 flex gap-3">
              <img
                src={item.image}
                alt={item.name}
                loading="lazy"
                decoding="async"
                width={80}
                height={80}
                className="w-20 h-20 rounded-xl object-contain bg-white/5 p-1"
              />
              <div className="flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold text-sm leading-snug">{item.name}</h4>
                  {!esRelleno(item) && (
                    <button onClick={() => removeItem(item.id)} className="text-white/40 hover:text-white text-sm" aria-label="Quitar">
                      ✕
                    </button>
                  )}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  {EDITABLE.has(item.type) ? (
                    <>
                      <button className="w-11 h-11 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10" onClick={() => setQty(item.id, item.quantity - 1)} aria-label="Restar">–</button>
                      <NumeroVivo valor={item.quantity} className="w-8 text-center text-sm" />
                      <button className="w-11 h-11 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10" onClick={() => setQty(item.id, item.quantity + 1)} aria-label="Sumar">+</button>
                    </>
                  ) : (
                    <span className="text-xs text-white/50">
                      {esRelleno(item)
                        ? `🎁 ${item.quantity} de regalo`
                        : item.type === 'digital'
                          ? '📩 Por mail'
                          : item.meta?.qty
                            ? `${item.meta.qty * item.quantity} calcos`
                            : `x${item.quantity}`}
                    </span>
                  )}
                  {/* Mismo criterio que /carrito: tachado si la línea tiene una promo
                      por categoría, `aria-hidden` para no leer los dos precios. */}
                  <div className="ml-auto text-right">
                    {item.price < item.basePrice && (
                      <span
                        className="block text-[10px] font-normal text-white/40 line-through leading-none"
                        aria-hidden="true"
                      >
                        {formatPrice(item.basePrice * item.quantity)}
                      </span>
                    )}
                    <span className="font-semibold text-sm">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Order bump: va al FINAL de la lista que scrollea, no en el pie.
              En el pie competiría por el alto con el botón "Ir al checkout",
              que a 375 px tiene que quedar visible sí o sí (ver el comentario
              de `compacto` en FreeShippingProgress). Acá además cae donde
              corresponde en la lectura: primero lo que ya elegiste, después
              "y esto también". */}
          {items.length > 0 && <CyberUpsellCarrito onNavegar={closeDrawer} />}
          {items.length > 0 && <OrderBump />}
        </div>

        {items.length > 0 && (
          <div className="p-5 border-t border-white/10 space-y-3">
            {/* Con un carrito 100 % digital no corre ningún descuento (precio
                fijo): en vez de nudges de calcos, se dice cómo llega el pedido. */}
            {digitalOnly ? (
              <div className="text-xs text-emerald-400">📩 Te llega por mail — sin envío.</div>
            ) : (
              <>
                {/* Con DOS promos N x M corriendo (spec 017) el mensaje no puede
                    decir "3x2" a secas: el que juntó dos calcos de Disney no
                    llegó a ningún trío y no entendería de dónde salió el gratis.
                    `promoProxima` dice cuál es la que le está por dar la
                    siguiente — el reparto real puede mezclar las dos. */}
                {algunaPromoNxM && promoFreeUnits > 0 && (
                  <div className="text-xs text-emerald-400">
                    🎉 {promoFreeUnits} calco{promoFreeUnits === 1 ? '' : 's'} gratis — ahorrás {formatPrice(promoSavings)}.
                  </div>
                )}
                {algunaPromoNxM && promoFreeUnits === 0 && promoUnits > 0 && promoToNextFree > 0 && (
                  <div className="text-xs text-white/50">
                    Sumá {promoToNextFree} calco{promoToNextFree === 1 ? '' : 's'} y llevás 1 gratis
                    {promoProxima === '2x1' ? ' (2x1 en esta categoría).' : ' (3x2).'}
                  </div>
                )}

                {/* Las dos metas que suben el ticket, ahora con medidor y no como
                    texto suelto. Hasta acá el drawer —la pantalla más vista de
                    toda la compra, porque se abre en cada "+" de la grilla— era
                    la ÚNICA que no decía cuánto faltaba para el envío gratis:
                    esa barra sólo existía en /carrito.

                    El progreso de envío va sobre el subtotal FÍSICO: los
                    archivos digitales no viajan en la caja y no acercan a nadie
                    al umbral (mismo criterio que Cart.jsx). */}
                <ProgresoPack compacto id={MOTIVO_MINIMO_ID} origen="drawer" onNavegar={closeDrawer} />
                <FreeShippingProgress subtotal={physicalSubtotal} compacto />
                <AvisoTransferencia compacto />
              </>
            )}
            <div className="flex justify-between text-white/70 text-sm">
              <span>Subtotal</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            {algunaPromoNxM && promoSavings > 0 && (
              <div className="flex justify-between text-emerald-400 text-sm">
                <span>Calcos gratis</span>
                <span>−{formatPrice(promoSavings)}</span>
              </div>
            )}
            {/* El 10% del popup (spec 026): mismo número que el checkout con
                Mercado Pago. Ver CuponEnCarrito.jsx. */}
            <CuponEnCarritoLinea cupon={cupon} />
            <div className="flex justify-between font-display font-extrabold text-lg">
              <span>Total</span>
              <span>{formatPrice(cupon.activo ? cupon.total : totalSinCupon)}</span>
            </div>
            {algunaPromoNxM && (
              <p className="text-[11px] text-white/40 leading-snug">
                El medio de pago y tu cupón (si tenés uno) se aplican en el checkout.
              </p>
            )}
            {/* Debajo del mínimo (spec 047) el botón queda deshabilitado y dice
                por qué con `aria-describedby`: el motivo es el aviso de arriba. */}
            <button
              onClick={goCheckout}
              disabled={bloqueadoPorMinimo}
              aria-describedby={bloqueadoPorMinimo ? MOTIVO_MINIMO_ID : undefined}
              className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {bloqueadoPorMinimo ? `Completá el mínimo de ${MINIMO_CALCOS} calcos` : 'Ir al checkout →'}
            </button>
            <button onClick={clear} className="btn-ghost w-full justify-center">Vaciar carrito</button>
          </div>
        )}
      </aside>
    </div>
  );
}
