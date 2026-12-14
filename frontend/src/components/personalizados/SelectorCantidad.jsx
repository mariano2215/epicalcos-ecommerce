import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CANTIDAD } from '../../config/personalizados.js';
import { ESCALERA } from '../../config/pricing.js';
import { CANTIDAD_COPY, NEGOCIO_COPY } from '../../config/personalizadosLanding.js';
import { formatPrice } from '../../lib/formato.js';
import { trackPersonalizedQuantitySelected, trackWholesaleClick } from '../../lib/analytics.js';

/** El precio por calco más bajo de la escalera que se vende en la web. */
const precioDesde = ESCALERA[0].unitario;

/**
 * Cantidad y precio (RF-Q1…Q5, RF-L13).
 *
 * `cotizacion` viene de `cotizarTanda()`: el precio es el de la escalera con
 * el carrito entero (spec 047), la misma cuenta que hace el carrito al sumar
 * la tanda. El "ahorrás" es contra el Pack Inicial y solo aparece si hay
 * ahorro de verdad.
 *
 * La cantidad de los atajos se trackea al toque; la del −/+ y la tipeada, cuando
 * el cliente deja de tocar (si no, un "50" tipeado serían dos eventos: 5 y 50).
 *
 * El cartel de "¿Son para tu negocio?" aparece desde 50 calcos: ahí es donde
 * alguien empieza a comprar para un local, y /negocio le cotiza con el logo.
 */
export default function SelectorCantidad({ copias, disenos, tamano, cotizacion, onCopias }) {
  const [texto, setTexto] = useState(String(copias));
  const asentar = useRef(null);

  useEffect(() => setTexto(String(copias)), [copias]);
  useEffect(() => () => clearTimeout(asentar.current), []);

  const cambiar = (n, { inmediato = false } = {}) => {
    const v = Math.min(CANTIDAD.max, Math.max(CANTIDAD.min, Math.floor(Number(n) || CANTIDAD.min)));
    onCopias(v);
    clearTimeout(asentar.current);
    if (inmediato) trackPersonalizedQuantitySelected(v);
    else asentar.current = setTimeout(() => trackPersonalizedQuantitySelected(v), 800);
  };

  const c = cotizacion;
  const variosDisenos = disenos > 1;
  const conviene = c.unidades >= 50;
  const enCarrito = c.calcosPedido - c.unidades;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-display font-extrabold text-sm" id="titulo-cantidad">
          {CANTIDAD_COPY.titulo}
        </span>
        {variosDisenos && <span className="text-[11px] text-white/50">copias de cada diseño</span>}
      </div>

      <div className="flex items-center gap-2 mt-3">
        <button
          type="button"
          onClick={() => cambiar(copias - 1)}
          disabled={copias <= CANTIDAD.min}
          aria-label="Una menos"
          className="w-11 h-11 rounded-full border border-white/15 text-xl leading-none disabled:opacity-30 hover:border-white/40"
        >
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={CANTIDAD.min}
          max={CANTIDAD.max}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            if (e.target.value !== '') cambiar(e.target.value);
          }}
          onBlur={() => setTexto(String(copias))}
          aria-labelledby="titulo-cantidad"
          className="input-dark !w-20 h-11 text-center !py-0 font-semibold tabular-nums"
        />
        <button
          type="button"
          onClick={() => cambiar(copias + 1)}
          disabled={copias >= CANTIDAD.max}
          aria-label="Una más"
          className="w-11 h-11 rounded-full border border-white/15 text-xl leading-none disabled:opacity-30 hover:border-white/40"
        >
          +
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 mt-2" role="group" aria-label="Cantidades rápidas">
        {CANTIDAD_COPY.atajos.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => cambiar(n, { inmediato: true })}
            aria-pressed={copias === n}
            className={`min-w-[44px] min-h-[44px] px-3 rounded-full text-sm border transition-colors ${
              copias === n ? 'border-brand-fuchsia bg-brand-fuchsia/15 text-white' : 'border-white/10 text-white/70 hover:border-white/30'
            }`}
          >
            {n}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
        {tamano && c.unitario > 0 ? (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-white/60 text-sm">
                Total · {c.unidades} calco{c.unidades === 1 ? '' : 's'}
                {c.relleno > 0 && ` + ${c.relleno} sorpresa`}
                <span className="block text-[10px] text-white/40 normal-case">{c.escalon.nombre}</span>
              </span>
              <span className="font-display font-extrabold text-3xl tabular-nums" aria-live="polite">
                {formatPrice(c.total)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-sm mt-1">
              <span className="text-white/65 tabular-nums">{formatPrice(c.unitario)} por calco</span>
              {c.ahorroPct > 0 && <span className="text-emerald-400 font-semibold">Ahorrás {c.ahorroPct} %</span>}
            </div>
            {c.recargo > 0 && (
              // El recargo se ve como su propio concepto, no escondido en el unitario.
              <p className="text-xs text-white/50 mt-1">
                Incluye tornasolado: +{formatPrice(c.recargo)} por calco
              </p>
            )}
            {c.relleno > 0 && (
              <p className="text-xs text-emerald-400 mt-1">{CANTIDAD_COPY.relleno(c.relleno, c.escalon.desde)}</p>
            )}
            {enCarrito > 0 && <p className="text-[11px] text-white/40 mt-1">{CANTIDAD_COPY.conCarrito(enCarrito)}</p>}
            {c.faltanTornasolado > 0 ? (
              <p className="text-xs text-brand-yellow mt-2" role="status">
                {CANTIDAD_COPY.faltanTornasolado(c.faltanTornasolado)}
              </p>
            ) : c.faltanMinimo > 0 ? (
              <p className="text-xs text-brand-yellow mt-2" role="status">
                {CANTIDAD_COPY.faltanMinimo(c.faltanMinimo)}
              </p>
            ) : (
              c.proximo && (
                <p className="text-xs text-white/60 mt-2">
                  Sumá {c.proximo.faltan} más y pasás al {c.proximo.escalon.nombre}: {formatPrice(c.proximo.escalon.unitario)} c/u.
                </p>
              )
            )}
          </>
        ) : (
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-white/60 text-sm">{tamano ? '' : 'Elegí el tamaño para ver el total'}</span>
            <span className="text-sm text-white/80">
              Desde <strong className="font-display text-lg">{formatPrice(precioDesde)}</strong> c/u
            </span>
          </div>
        )}
      </div>

      {conviene && (
        <p className="mt-3 text-xs text-white/70 rounded-2xl border border-white/10 px-4 py-3">
          <strong className="text-white">{NEGOCIO_COPY.titulo}</strong> {NEGOCIO_COPY.texto}{' '}
          <Link
            to={NEGOCIO_COPY.to}
            onClick={() => trackWholesaleClick('personalizados')}
            className="underline decoration-white/40 underline-offset-2 hover:text-white whitespace-nowrap"
          >
            {NEGOCIO_COPY.link}
          </Link>
        </p>
      )}
    </div>
  );
}
