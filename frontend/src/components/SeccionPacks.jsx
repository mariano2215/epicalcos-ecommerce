import { Link } from 'react-router-dom';
import Reveal from './Reveal.jsx';
import { formatPrice } from '../lib/formato.js';
import { TARJETAS_PACKS } from '../lib/tarjetasPacks.js';
import { AHORRO_MAXIMO_TARJETAS, MINIMO_CALCOS, TRANSFER_PCT } from '../config/pricing.js';
import { isSectionHidden } from '../config/site.js';
import { trackPackElegido } from '../lib/analytics.js';

/**
 * "Elegí tu Pack y Ahorrá hasta X %" (spec 047, RF-S1 a RF-S6): las cinco
 * tarjetas de la escalera, la x50 destacada.
 *
 * Reemplaza en el Home a `OfertaPrincipal` (la promo x100, retirada por P-11):
 * es LA oferta, y va arriba de "Los más elegidos" en lugar de al final.
 *
 * ⚠️ Ni un número escrito a mano: cantidades, precios, ahorro, transferencia y
 * envío salen de la escalera (`lib/tarjetasPacks.js`), que usa las mismas
 * reglas que el carrito y el servidor. El "hasta X %" del título también.
 *
 * A 375 px van en columna (RF-S4: sin scroll horizontal de la página); en
 * desktop, las cinco en una fila.
 */
const ENVIO = {
  rosario: '🚚 Envío gratis en Rosario',
  pais: '🚚 Envío gratis a todo el país'
};

/** Con /negocio despublicada, las tarjetas grandes se quedan sin "con tu logo". */
const conLogo = (pack) => pack.desde >= 100 && !isSectionHidden('negocio');

function Tarjeta({ pack, origen }) {
  const destacado = !!pack.destacado;
  const elegir = (via) =>
    trackPackElegido({ id: `pack_x${pack.desde}`, nombre: `${pack.nombre}${via ? ` · ${via}` : ''}`, origen });

  return (
    <article
      className={`relative flex flex-col rounded-2xl p-5 h-full ${
        destacado
          ? 'border-2 border-brand-fuchsia bg-brand-fuchsia/10 shadow-[0_0_40px_-12px_rgba(255,27,141,.6)]'
          : 'border border-white/10 bg-white/[0.04]'
      }`}
      aria-labelledby={`pack-${pack.id}`}
    >
      {destacado && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 badge badge-hot whitespace-nowrap">RECOMENDADO</span>
      )}
      <h3 id={`pack-${pack.id}`} className="font-display font-extrabold text-lg leading-tight uppercase">
        {pack.nombre}
      </h3>
      <p className="text-sm text-white/60">{pack.calcos} calcos · {pack.para}</p>

      <p className="mt-3 font-display font-black text-3xl leading-none">{formatPrice(pack.total)}</p>
      <p className="mt-1.5 text-sm">
        <span className="font-semibold">{formatPrice(pack.unitario)} c/u</span>
        {pack.ahorroPct > 0 ? (
          <span className="ml-2 font-semibold text-emerald-400">Ahorrás {pack.ahorroPct}%</span>
        ) : (
          <span className="ml-2 text-white/50">Precio base</span>
        )}
      </p>

      <ul className="mt-3 space-y-1 text-sm text-white/70">
        {pack.transferencia ? (
          <li>
            🏦 {formatPrice(pack.transferencia)} con transferencia ({TRANSFER_PCT}% OFF)
          </li>
        ) : null}
        {pack.envioGratis && <li>{ENVIO[pack.envioGratis]}</li>}
      </ul>

      <div className="mt-auto pt-4 space-y-2">
        <Link
          to={`/armar-pack?n=${pack.desde}`}
          onClick={() => elegir('')}
          className={`${destacado ? 'btn-primary' : 'btn-secondary'} w-full justify-center min-h-[44px]`}
        >
          Armar mi Pack x{pack.desde}
        </Link>
        {conLogo(pack) && (
          <Link
            to={`/negocio?n=${pack.desde}`}
            onClick={() => elegir('con tu logo')}
            className="block text-center text-sm text-white/75 underline decoration-white/30 underline-offset-4 hover:text-white min-h-[44px] leading-[44px]"
          >
            Con tu logo →
          </Link>
        )}
      </div>
    </article>
  );
}

/**
 * La grilla de las cinco tarjetas. La usan el Home (`home_packs`) y la portada
 * de /armar-pack (`armar_pack`): `origen` va al `creative_slot` del evento.
 */
export function GrillaPacks({ origen = 'home_packs', className = '' }) {
  return (
    <ul className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4 ${className}`}>
      {TARJETAS_PACKS.map((pack, i) => (
        <li key={pack.id}>
          <Reveal delay={i * 60} className="h-full">
            <Tarjeta pack={pack} origen={origen} />
          </Reveal>
        </li>
      ))}
    </ul>
  );
}

export default function SeccionPacks() {
  return (
    <section className="seccion" aria-labelledby="titulo-packs">
      <div className="container-app">
        <Reveal>
          <div className="text-center max-w-2xl mx-auto">
            <h2 id="titulo-packs" className="font-display font-black text-3xl md:text-5xl leading-[1.05]">
              Elegí tu Pack y <span className="gradient-text">Ahorrá hasta {AHORRO_MAXIMO_TARJETAS}%</span>
            </h2>
            <p className="mt-3 text-white/70">
              Combiná diseños del catálogo con los tuyos. Cuantas más calcos, menos pagás cada una. Mínimo{' '}
              {MINIMO_CALCOS} calcos por pedido.
            </p>
          </div>
        </Reveal>

        <GrillaPacks className="mt-10" />

        <p className="mt-6 text-center text-sm text-white/50 max-w-2xl mx-auto">
          ¿Quedaste cerca del pack siguiente? Si te sale igual o más barato, te cobramos ese y te completamos con
          calcos sorpresa.
        </p>
      </div>
    </section>
  );
}
