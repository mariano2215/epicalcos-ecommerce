import { useSearchParams } from 'react-router-dom';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import PackBuilder from '../components/PackBuilder.jsx';
import SocialProof from '../components/SocialProof.jsx';
import ShippingInfo from '../components/ShippingInfo.jsx';
import { GrillaPacks } from '../components/SeccionPacks.jsx';
import { formatPrice } from '../context/CartContext.jsx';
import {
  ESCALERA,
  MINIMO_CALCOS,
  PACKS_TARJETAS,
  TRANSFER_DISCOUNT,
  TRANSFER_PCT,
  TRANSFER_MIN_SUBTOTAL,
  AHORRO_MAXIMO_TARJETAS
} from '../config/pricing.js';
import { useSeo } from '../lib/seo.js';

/**
 * "Armá tu pack" — desde la spec 047 (14/12/2026), el armador de TODA compra:
 * el mínimo es de 10 calcos y el precio por calco baja por escalones
 * (`ESCALERA` en config/pricing.js, espejada en el servidor).
 *
 * Cómo se cobra: el armador sigue mandando calcos SUELTAS al carrito
 * (`emit="stickers"`), y el carrito las precia por escalera contando el pedido
 * entero. No hay línea `pack:` que espejar: el precio del pack ES la escalera.
 *
 * `?n=` = la meta (los CTA de las tarjetas: 10, 25, 50, 100 y 250). Hasta la
 * 047, `?n=100` redirigía a /mayorista, que tenía su propia regla (50 % off o
 * la promo de $52.999); las dos se retiraron (P-11) y el x100 es un pack más.
 * Sin `n`, la portada muestra las cinco tarjetas.
 *
 * Republicada el 14/12/2026: estuvo en HIDDEN_SECTIONS del 26/8 a esa fecha.
 */
const METAS = PACKS_TARJETAS.map((p) => p.desde);

export default function ArmaTuPack() {
  const [params] = useSearchParams();
  const n = parseInt(params.get('n') || '', 10);
  const pack = METAS.includes(n) ? ESCALERA.find((e) => e.desde === n) : null;

  useSeo({
    title: pack ? `Armá tu ${pack.nombre} x${pack.desde}` : 'Armá tu pack de calcos',
    description: pack
      ? `Elegí ${pack.desde} calcos del catálogo combinando categorías: ${formatPrice(pack.desde * pack.unitario)} (${formatPrice(pack.unitario)} c/u). ${TRANSFER_PCT}% OFF por transferencia desde ${formatPrice(TRANSFER_MIN_SUBTOTAL)}. Envíos a todo el país.`
      : `Packs de calcos desde ${MINIMO_CALCOS} unidades, combinando categorías. Cuantas más, menos pagás cada una: hasta ${AHORRO_MAXIMO_TARJETAS}% de ahorro.`
  });

  if (pack) {
    return (
      <div className="page-gradient min-h-screen">
        <div className="container-app py-10">
          <Breadcrumbs
            items={[
              { name: 'Inicio', to: '/' },
              { name: 'Armá tu pack', to: '/armar-pack' },
              { name: `Pack x${pack.desde}` }
            ]}
          />
          <div className="mt-6">
            <PackBuilder
              // `key`: pasar de ?n=25 a ?n=50 arranca un armador nuevo, con su
              // propio pack_builder_start.
              key={pack.desde}
              packType="catalogo"
              emit="stickers"
              packSizeLabel={`x${pack.desde}`}
              target={pack.desde}
              discount={TRANSFER_DISCOUNT}
              title={`Armá tu ${pack.nombre}`}
              subtitle={`Elegí ${pack.desde} calcos combinando categorías —podés repetir diseños—: ${formatPrice(pack.unitario)} c/u, ${formatPrice(pack.desde * pack.unitario)} el pack.`}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-gradient min-h-screen">
      <div className="container-app py-10">
        <Breadcrumbs items={[{ name: 'Inicio', to: '/' }, { name: 'Armá tu pack' }]} />

        <header className="mt-6 mb-10 max-w-2xl">
          <span className="badge badge-soft mb-3">Desde {MINIMO_CALCOS} calcos</span>
          <h1 className="font-display font-extrabold text-4xl md:text-5xl">
            <span className="gradient-text">Armá tu pack</span>
          </h1>
          <p className="text-white/80 mt-3">
            Elegí el pack y después los diseños: podés mezclar categorías, sumar los tuyos y repetir el mismo
            diseño las veces que quieras. Cuantas más calcos, menos pagás cada una.{' '}
            <strong className="text-white">
              {TRANSFER_PCT}% OFF pagando por transferencia desde {formatPrice(TRANSFER_MIN_SUBTOTAL)}
            </strong>
            .
          </p>
        </header>

        <GrillaPacks origen="armar_pack" />

        <div className="grid md:grid-cols-2 gap-4 mt-10">
          <SocialProof index={1} />
          <ShippingInfo />
        </div>
      </div>
    </div>
  );
}
