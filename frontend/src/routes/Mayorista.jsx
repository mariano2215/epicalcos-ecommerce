import { Link } from 'react-router-dom';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import PackBuilder from '../components/PackBuilder.jsx';
import { formatPrice } from '../context/CartContext.jsx';
import { ESCALERA, TRANSFER_DISCOUNT, TRANSFER_PCT, ahorroVsInicial } from '../config/pricing.js';
import { isSectionHidden } from '../config/site.js';
import { useSeo } from '../lib/seo.js';

/**
 * /mayorista desde la spec 047 (14/12/2026): el armador de la escalera con
 * meta 100 —el Pack Mayorista / Marca— y acceso directo al x250.
 *
 * Hasta la 047 esta página vendía su propia regla: 50 % off desde 100 calcos
 * (`pack:mayorista`) o la promo de 100 calcos a precio fijo
 * (`pack:mayorista100`), y durante EPICYBER el x100 de campaña. Las tres se
 * retiraron (P-11): 100 calcos son un escalón más y se cobran igual que en
 * cualquier otro carrito. Las líneas viejas guardadas en un carrito se siguen
 * cobrando, por escalera (ver `calcosPorUnidad` en config/pricing.js).
 *
 * La URL se queda: es keyword ("calcos mayoristas") y la usan anuncios viejos.
 */
const X100 = ESCALERA.find((e) => e.desde === 100);
const X250 = ESCALERA.find((e) => e.desde === 250);
const total = (p) => p.desde * p.unitario;

export default function Mayorista() {
  useSeo({
    title: `Calcos mayoristas · ${X100.desde} calcos a ${formatPrice(total(X100))}`,
    description:
      `Calcos mayoristas: ${X100.desde} calcos a ${formatPrice(total(X100))} (${formatPrice(X100.unitario)} c/u) ` +
      `y ${X250.desde} a ${formatPrice(total(X250))}, combinando diseños del catálogo o con tu logo. ` +
      `${TRANSFER_PCT}% OFF por transferencia. Envío gratis a todo el país.`
  });

  return (
    <div className="page-gradient min-h-screen">
      <div className="container-app py-10">
        <Breadcrumbs items={[{ name: 'Inicio', to: '/' }, { name: 'Categorías', to: '/categorias' }, { name: 'Pack Mayorista' }]} />

        <p className="mt-6 card-glass p-4 text-sm text-white/75">
          ¿Más cantidad?{' '}
          <Link to={`/armar-pack?n=${X250.desde}`} className="font-semibold text-white underline decoration-white/30 underline-offset-2">
            {X250.nombre} x{X250.desde}: {formatPrice(total(X250))} ({formatPrice(X250.unitario)} c/u, {ahorroVsInicial(X250.unitario)}% de ahorro)
          </Link>
          {!isSectionHidden('negocio') && (
            <>
              {' '}· ¿Con tu logo?{' '}
              <Link to={`/negocio?n=${X100.desde}`} className="font-semibold text-white underline decoration-white/30 underline-offset-2">
                Calcos para tu negocio
              </Link>
            </>
          )}
        </p>

        <div className="mt-6">
          <PackBuilder
            packType="catalogo"
            emit="stickers"
            packSizeLabel={`x${X100.desde}`}
            target={X100.desde}
            discount={TRANSFER_DISCOUNT}
            title={`${X100.nombre} x${X100.desde}`}
            subtitle={`Elegí ${X100.desde} calcos combinando categorías —podés repetir diseños—: ${formatPrice(X100.unitario)} c/u, ${formatPrice(total(X100))} el pack. Para revender, regalar o tu negocio.`}
          />
        </div>
      </div>
    </div>
  );
}
