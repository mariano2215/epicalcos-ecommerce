import { Link } from 'react-router-dom';
import { TAMANOS } from '../../../config/personalizados.js';
import { PACKS_TARJETAS, ahorroVsInicial } from '../../../config/pricing.js';
import { PRECIOS, NEGOCIO_COPY } from '../../../config/personalizadosLanding.js';
import { usoCorto } from '../../../lib/usosPorTamano.js';
import { formatPrice } from '../../../lib/formato.js';
import { trackWholesaleClick } from '../../../lib/analytics.js';

/**
 * Precios y cantidades (RF-L12, L13). Desde la spec 047 son los packs de la
 * escalera, los mismos del Home: `PACKS_TARJETAS` de `config/pricing.js`. El
 * tamaño no cambia el precio (4 y 6 cm valen lo mismo), así que las tarjetas
 * de tamaño ya no muestran un precio propio: dicen para qué sirve cada una.
 *
 * El "−X %" es contra el Pack Inicial (P-5 = B), un precio que se puede
 * comprar. Hasta la 047 esta tabla mostraba el 3x2, y se escondía sola con la
 * promo apagada.
 */
export default function Precios() {
  return (
    <section className="seccion">
      <div className="container-app max-w-4xl">
        <div className="seccion-encabezado text-center">
          <h2 className="font-display font-extrabold text-3xl md:text-5xl">{PRECIOS.titulo}</h2>
          <p className="text-white/65 mt-3 text-sm md:text-base">{PRECIOS.bajada}</p>
        </div>

        <ul className="grid grid-cols-2 gap-2 sm:gap-4">
          {TAMANOS.map((t) => (
            <li key={t.id} className="card-glass p-4 sm:p-6 text-center">
              <div className="font-display font-extrabold text-lg sm:text-2xl">{t.label}</div>
              <div className="text-[11px] sm:text-xs text-white/55 mt-2 leading-tight">{usoCorto(t.id)}</div>
            </li>
          ))}
        </ul>

        <div className="card-glass p-5 sm:p-6 mt-4">
          <p className="font-semibold">Precio por calco según cuántas sumes en el pedido:</p>
          <ul className="mt-3 divide-y divide-white/10">
            {PACKS_TARJETAS.map((p) => {
              const off = ahorroVsInicial(p.unitario);
              return (
                <li key={p.id} className="grid grid-cols-[5.5rem_1fr_auto] items-baseline gap-3 py-2 text-sm tabular-nums">
                  <span className="text-white/80 whitespace-nowrap">
                    {p.desde} calcos
                    <span className="block text-[10px] text-white/40 normal-case">{p.nombre}</span>
                  </span>
                  <span className="text-white/60 text-right whitespace-nowrap">
                    {formatPrice(p.unitario)} c/u · <strong className="text-white">{formatPrice(p.desde * p.unitario)}</strong>
                  </span>
                  <span className="text-emerald-400 font-semibold text-right whitespace-nowrap min-w-[3.5rem]">
                    {off > 0 ? `−${off} %` : ''}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div>
            <p className="font-display font-extrabold text-lg">{NEGOCIO_COPY.titulo}</p>
            <p className="text-sm text-white/65 mt-1">{NEGOCIO_COPY.texto}</p>
          </div>
          <Link to={NEGOCIO_COPY.to} onClick={() => trackWholesaleClick('personalizados')} className="btn-secondary shrink-0">
            {NEGOCIO_COPY.link}
          </Link>
        </div>
      </div>
    </section>
  );
}
