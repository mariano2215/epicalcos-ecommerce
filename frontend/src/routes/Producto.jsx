import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useLocation, Navigate, Link, useNavigate } from 'react-router-dom';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import DiscountNote from '../components/DiscountNote.jsx';
import { CyberAvisoProducto } from '../components/cyber/CyberAvisos.jsx';
import ShippingInfo from '../components/ShippingInfo.jsx';
import SizeGuide from '../components/SizeGuide.jsx';
import { hrefWhatsapp } from '../lib/whatsapp.js';
import SocialProof from '../components/SocialProof.jsx';
import StickyMobileBar from '../components/StickyMobileBar.jsx';
import TrustBadges from '../components/TrustBadges.jsx';
import { getCategory } from '../data/categories.js';
import { useCart, formatPrice } from '../context/CartContext.jsx';
import {
  SIZES,
  DEFAULT_SIZE,
  priceForSize,
  sizeLabel,
  precioVidriera,
  cotizarCalcos,
  MINIMO_CALCOS,
  PROMO_ARGENTINA
} from '../config/pricing.js';
import { shipping } from '../config/site.js';
import { useSeo } from '../lib/seo.js';
import { trackViewItem, trackStickerPeel } from '../lib/analytics.js';
import CalcoDespegable from '../motion/CalcoDespegable.jsx';
import { volarAlCarrito } from '../motion/vueloDiferido.js';
import NumeroVivo from '../motion/NumeroVivo.jsx';
import { useEfecto } from '../motion/estado.js';
import { registrarVista } from '../lib/recientes.js';
import { archivoFicha, aSticker, parseFicha, tituloDiseno, urlFicha } from '../lib/nombreDiseno.js';
import { jsonLdFicha, metaFicha, referencia, siguientes, textoDescripcion } from '../lib/fichaEstatica.js';

/**
 * El diseño que el build dejó escrito en el HTML de esta ficha (spec 048, D-12).
 * Con él la página pinta sin esperar el manifest de la categoría: la mayoría
 * entra por un anuncio directo acá, en un celular con datos.
 */
function leerSemilla(slug, num) {
  try {
    const datos = JSON.parse(document.getElementById('ficha-datos')?.textContent || 'null');
    return datos?.cat === slug && datos.item.id === `${slug}-${num}` ? datos.item : null;
  } catch {
    return null;
  }
}

/**
 * Subpágina de detalle de un calco (estilo Mercado Libre): imagen en grande,
 * selector de tamaño/cantidad, condiciones de compra y diseños relacionados.
 *
 * URL: /producto/:slug/:ficha, con el nombre y el número al final (ej.
 * /producto/anime/goku-nino-silueta-dragon-ball-20). Manda el NÚMERO: el nombre
 * puede corregirse, y una URL vieja lleva igual al mismo diseño.
 *
 * El manifest /data/<slug>.json trae { id, file, sku, nombre, slug, tags, alt }
 * por ítem; sin nombre se muestra "Anime #20". La página ya lee campos
 * opcionales `images` (array) y `description` por si en el futuro se suman más
 * fotos (aplicaciones en distintos materiales) y texto por diseño.
 */
export default function Producto() {
  const { slug, ficha } = useParams();
  const { num } = parseFicha(ficha);
  const { search } = useLocation();
  const category = getCategory(slug);
  const navigate = useNavigate();
  const { addSticker, calcos: calcosEnCarrito } = useCart();

  // La categoría va junto con sus diseños: al saltar a una ficha de OTRA
  // categoría, el primer render todavía tiene los de la anterior y encontraría
  // "el 20" equivocado. `completo: false` = solo la semilla, sin los vecinos.
  const [carga, setCarga] = useState(() => {
    const semilla = leerSemilla(slug, num);
    return { cat: slug, items: semilla && [semilla], completo: false };
  });
  const items = carga.cat === slug ? carga.items : null; // null = cargando
  const completo = carga.cat === slug && carga.completo;
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [qty, setQty] = useState(1);
  const [activeImg, setActiveImg] = useState(0);
  const foto = useRef(null);
  const peel = useEfecto('peel');

  // Cargar el manifest de la categoría
  useEffect(() => {
    if (!category) return;
    let vigente = true;
    const cargar = (lista) => vigente && setCarga({ cat: slug, items: lista, completo: true });
    fetch(`/data/${slug}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(cargar)
      // Si ya se está viendo el diseño, un corte de red no puede sacarlo de la
      // pantalla: queda la ficha sin "Más de…".
      .catch(() => vigente && setCarga((c) => (c.cat === slug && c.items ? c : { cat: slug, items: [], completo: true })));
    return () => {
      vigente = false;
    };
  }, [slug, category]);

  // Historial local para "Seguí donde estabas" (ver lib/recientes.js).
  useEffect(() => {
    if (category) registrarVista(slug);
  }, [category, slug]);

  // Reset al cambiar de diseño (incluye scroll arriba al navegar entre productos)
  useEffect(() => {
    setSize(DEFAULT_SIZE);
    setQty(1);
    setActiveImg(0);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [slug, num]);

  const index = useMemo(() => {
    if (!items) return -1;
    return items.findIndex((it) => it.id === `${slug}-${num}`);
  }, [items, slug, num]);

  const raw = index >= 0 ? items[index] : null;

  const sticker = useMemo(() => {
    if (!category || !raw) return null;
    return {
      ...aSticker(slug, category.name, raw),
      images: Array.isArray(raw.images) && raw.images.length ? raw.images : [raw.file]
    };
  }, [category, raw, slug]);

  // Diseños siguientes (con wrap) para "Más de esta categoría"
  const related = useMemo(() => {
    if (!completo || index < 0 || !category) return [];
    return siguientes(items, index).map((it) => ({
      id: it.id,
      to: urlFicha(slug, it),
      image: it.file,
      fondo: !!it.fondo,
      titulo: tituloDiseno(it, category.name)
    }));
  }, [items, completo, index, category, slug]);

  const prevNext = useMemo(() => {
    if (!completo || index < 0) return { prev: null, next: null };
    const at = (i) => urlFicha(slug, items[(i + items.length) % items.length]);
    return { prev: at(index - 1), next: at(index + 1) };
  }, [items, completo, index, slug]);

  // Precio (spec 047): el de la ESCALERA para el pedido entero —lo que ya hay
  // en el carrito más estas— que es lo que va a cobrar el carrito. 4 y 6 cm
  // valen lo mismo (P-2). Durante una promo por categoría (Argentina), la de
  // la promo, como antes.
  const vidriera = precioVidriera(sticker?.id, size);
  const { listPrice, enPromo } = vidriera;
  const cotFicha = cotizarCalcos(calcosEnCarrito + qty);
  const unit = enPromo ? vidriera.price : cotFicha.unitario;

  // Meta Pixel / GA4: ViewContent al abrir la ficha, con el SKU del catálogo.
  useEffect(() => {
    if (!sticker) return;
    trackViewItem({
      id: sticker.id,
      catalogSku: sticker.sku,
      name: sticker.name,
      category: sticker.category,
      categoryLabel: sticker.categoryLabel,
      price: priceForSize(DEFAULT_SIZE)
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sticker?.id]);

  // Los mismos textos que el HTML del build (spec 048, RF-S5): si acá se armaran
  // aparte, Google leería una cosa en el HTML y otra con la página cargada.
  useSeo({
    ...(sticker ? metaFicha(slug, raw, category.name) : { title: 'Producto' }),
    type: 'product',
    jsonLd: sticker ? jsonLdFicha(slug, raw, category.name) : undefined
  });

  if (!category) return <Navigate to="/categorias" replace />;
  // Cargado pero el número no existe en la categoría → volver a la grilla. Con la
  // semilla sola no se sabe: faltan los demás diseños.
  if (completo && !raw) return <Navigate to={`/categoria/${slug}`} replace />;

  // Link con el número pelado o con un nombre que se corrigió. Entrando de
  // afuera lo resuelve la function `ficha` con un 301; esto cubre la navegación
  // de adentro. Conserva los parámetros de campaña.
  if (raw && ficha !== archivoFicha(raw)) return <Navigate to={urlFicha(slug, raw) + search} replace />;

  // Estado de carga
  if (!sticker) {
    return (
      <div className="page-gradient min-h-screen">
        <div className="container-app py-10">
          <div className="grid lg:grid-cols-2 gap-8">
            <div className="aspect-square rounded-3xl bg-white/5 animate-pulse" />
            <div className="space-y-4">
              <div className="h-8 w-2/3 rounded-lg bg-white/5 animate-pulse" />
              <div className="h-12 w-1/2 rounded-lg bg-white/5 animate-pulse" />
              <div className="h-40 rounded-2xl bg-white/5 animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const addToCart = () => {
    addSticker(sticker, size, qty);
    volarAlCarrito(foto.current, `sticker:${sticker.id}:${size}`);
  };
  const buyNow = () => {
    addSticker(sticker, size, qty);
    navigate('/carrito');
  };

  return (
    <div className="page-gradient min-h-screen">
      <div className="container-app py-8">
        <Breadcrumbs
          items={[
            { name: 'Inicio', to: '/' },
            { name: 'Categorías', to: '/categorias' },
            { name: category.name, to: `/categoria/${slug}` },
            { name: sticker.titulo }
          ]}
        />

        {/* Volver + navegación entre diseños */}
        <div className="flex items-center justify-between mb-4">
          <Link to={`/categoria/${slug}`} className="btn-ghost !px-0 hover:!bg-transparent text-sm min-h-[44px] inline-flex items-center">
            ← Volver a {category.name}
          </Link>
          <div className="flex items-center gap-2 text-sm">
            {prevNext.prev && (
              <Link to={prevNext.prev} className="btn-ghost min-h-[44px] inline-flex items-center">← Anterior</Link>
            )}
            {prevNext.next && (
              <Link to={prevNext.next} className="btn-ghost min-h-[44px] inline-flex items-center">Siguiente →</Link>
            )}
          </div>
        </div>

        {/* ── Galería + panel de compra ─────────────────────────────── */}
        <div className="grid lg:grid-cols-2 gap-6 lg:gap-8 items-start">
          {/* Galería */}
          <div>
            <div ref={foto} className="relative overflow-hidden rounded-3xl bg-white aspect-square shadow-[0_24px_80px_rgba(0,0,0,0.35)]">
              {/* `key`: cada diseño arma su propio doblez (spec 050). */}
              <CalcoDespegable
                key={sticker.images[activeImg] || sticker.image}
                src={sticker.images[activeImg] || sticker.image}
                alt={sticker.alt}
                imgProps={{ width: 600, height: 600, fetchpriority: 'high', 'data-vt-calco': '' }}
                imgClassName={sticker.fondo ? '' : 'p-6 sm:p-10 drop-shadow-[0_10px_24px_rgba(0,0,0,0.18)]'}
                onUso={(como) => trackStickerPeel({ id: sticker.id, como })}
              />
            </div>
            {peel.activo && (
              <p className="mt-2 text-center text-xs text-white/50">Arrastrá la punta para despegarla</p>
            )}

            {/* Miniaturas — se llenan cuando un diseño tenga varias fotos */}
            {sticker.images.length > 1 && (
              <div className="mt-3 flex gap-2 flex-wrap">
                {sticker.images.map((img, i) => (
                  <button
                    key={img + i}
                    type="button"
                    onClick={() => setActiveImg(i)}
                    aria-label={`Ver imagen ${i + 1}`}
                    aria-pressed={i === activeImg}
                    className={`w-16 h-16 rounded-xl bg-white grid place-items-center p-1.5 border-2 transition-colors ${
                      i === activeImg ? 'border-brand-fuchsia' : 'border-transparent hover:border-white/30'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Panel de compra */}
          <div className="lg:sticky lg:top-6">
            <div className="card-glass p-5 sm:p-7">
              <span className="badge badge-soft mb-3">{category.emoji} {category.name}</span>
              <h1 className="font-display font-extrabold text-3xl md:text-4xl leading-tight">
                {sticker.titulo}
              </h1>
              {/* Con la referencia se pide el diseño por WhatsApp y lo busca el
                  taller. Sin nombre, el título ya es "Anime #20". */}
              {raw.nombre && (
                <p className="text-white/50 text-sm mt-1">{referencia(raw, category.name)}</p>
              )}

              {/* Precio (según tamaño elegido) */}
              <div className="mt-4 flex items-end gap-2 flex-wrap">
                <span className="gradient-text font-display font-extrabold text-4xl">
                  {formatPrice(unit)}
                </span>
                {enPromo && (
                  <span className="text-white/40 text-xl line-through mb-1">{formatPrice(listPrice)}</span>
                )}
                <span className="text-white/50 text-sm mb-1">c/u en tu pack · {sizeLabel(size)}</span>
              </div>
              {!enPromo && (
                <p className="text-white/60 text-sm mt-1">
                  {cotFicha.escalon.nombre} · baja con la cantidad. Mínimo {MINIMO_CALCOS} calcos por pedido,
                  combinando diseños.
                </p>
              )}
              {enPromo && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand-fuchsia/15 border border-brand-fuchsia/40 px-2.5 py-1 text-xs font-bold text-white">
                  🇦🇷 {PROMO_ARGENTINA.titulo}
                </p>
              )}
              <p className="text-emerald-400 text-sm mt-1 font-medium">
                Pagás seguro con Mercado Pago
              </p>

              {/* Selector de tamaño */}
              <div className="mt-5">
                <span className="text-xs uppercase tracking-widest text-white/40">Tamaño</span>
                {/* P-2: 4 y 6 cm al mismo precio, así que el botón ya no lo
                    repite. El 9 cm salió de la web (se pide por WhatsApp). */}
                <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label="Elegir tamaño">
                  {SIZES.map((s) => {
                    const active = s.id === size;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSize(s.id)}
                        aria-pressed={active}
                        className={`rounded-xl py-2 text-center border transition-colors ${
                          active
                            ? 'border-brand-fuchsia bg-brand-fuchsia/15 text-white'
                            : 'border-white/10 bg-white/[0.03] text-white/60 hover:border-white/25'
                        }`}
                      >
                        <span className="block text-sm font-bold leading-none py-1">{s.label}</span>
                      </button>
                    );
                  })}
                </div>
                {/* P-2: el 9 cm se cotiza aparte. El mensaje ya dice qué
                    diseño es, así no hace falta preguntarlo de vuelta. */}
                <a
                  href={hrefWhatsapp(`Hola! Quiero la calco ${sticker.name} en 9 cm. ¿Me pasan el precio?`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center min-h-[44px] mt-1 text-xs text-white/60 underline underline-offset-2 hover:text-white"
                >
                  ¿La querés de 9 cm? Pedila por WhatsApp
                </a>
                {/* `experimento`: la ficha es la única superficie que entra al
                    A/B `guia_tamano` (ver lib/experiments.js). */}
                <SizeGuide selectedSize={size} onSelect={setSize} experimento />
              </div>

              {/* Cantidad */}
              <div className="mt-5">
                <span className="text-xs uppercase tracking-widest text-white/40">Cantidad</span>
                <div className="mt-2 flex items-center gap-3">
                  <div className="flex items-center rounded-xl border border-white/10 bg-white/[0.03]">
                    <button
                      type="button"
                      className="w-11 h-11 grid place-items-center rounded-l-xl text-xl leading-none text-white/70 hover:text-white hover:bg-white/5"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Restar"
                    >–</button>
                    <NumeroVivo valor={qty} className="w-12 text-center text-base font-semibold tabular-nums" />
                    <button
                      type="button"
                      className="w-11 h-11 grid place-items-center rounded-r-xl text-xl leading-none text-white/70 hover:text-white hover:bg-white/5"
                      onClick={() => setQty((q) => q + 1)}
                      aria-label="Sumar"
                    >+</button>
                  </div>
                  <span className="text-white/50 text-sm">
                    Total: <strong className="text-white">{formatPrice(unit * qty)}</strong>
                  </span>
                </div>
                <CyberAvisoProducto size={size} />
              </div>

              {/* CTAs */}
              <div className="mt-6 flex flex-col gap-2.5">
                <button type="button" onClick={buyNow} className="btn-primary w-full">
                  Comprar ahora
                </button>
                <button type="button" onClick={addToCart} className="btn-secondary w-full">
                  Agregar al carrito · {formatPrice(unit * qty)}
                </button>
              </div>

              {/* Nudge de descuento por volumen (condición única, ver DiscountNote) */}
              <DiscountNote className="mt-4" />

              {/* Señales de producto, arriba del pliegue */}
              <TrustBadges className="mt-4 !justify-start" compact />

              {/* Envío y plazos ANTES del checkout, con calculadora */}
              <ShippingInfo className="mt-4" />

              {/* Prueba social dentro del panel de compra, no al final de la
                  página: el testimonio tiene que estar donde se decide. */}
              <SocialProof className="mt-4" conFoto={false} />

              <p className="mt-3 text-xs text-white/50">
                🔄{' '}
                <Link to="/politicas/cambios" className="underline decoration-white/30 hover:decoration-white">
                  Cambios y devoluciones
                </Link>{' '}
                según nuestras políticas.
              </p>
            </div>
          </div>
        </div>

        {/* ── Descripción + ficha técnica ───────────────────────────── */}
        <section className="mt-10 card-glass p-6 sm:p-8">
          <h2 className="font-display font-extrabold text-2xl mb-3">Descripción</h2>
          <p className="text-white/70 leading-relaxed max-w-2xl">
            {textoDescripcion(raw, category.name)}
          </p>

          <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-2xl">
            {[
              { label: 'Material', value: 'Vinilo premium' },
              { label: 'Resistencia', value: 'Agua y sol' },
              { label: 'Tamaños', value: SIZES.map((s) => s.label.replace(' cm', '')).join(' · ') + ' cm' },
              { label: 'Producción', value: shipping.production }
            ].map(({ label, value }) => (
              <div key={label} className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2">
                <dt className="text-[10px] uppercase tracking-widest text-white/40 mb-0.5">{label}</dt>
                <dd className="text-sm font-semibold text-white">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ── Más diseños de la categoría ───────────────────────────── */}
        {related.length > 0 && (
          <section className="mt-10">
            <div className="flex items-end justify-between mb-4">
              <h2 className="font-display font-extrabold text-2xl">Más de {category.name}</h2>
              <Link to={`/categoria/${slug}`} className="btn-ghost hidden sm:inline-flex">Ver todos →</Link>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-3 -mx-1 px-1 snap-x">
              {related.map((r) => (
                <Link
                  key={r.id}
                  to={r.to}
                  className="shrink-0 w-32 snap-start group"
                >
                  <div className="relative overflow-hidden rounded-2xl bg-white aspect-square border border-white/10 group-hover:border-brand-fuchsia/50 transition-colors">
                    <img src={r.image} alt={r.titulo} loading="lazy" className={`absolute inset-0 w-full h-full object-contain ${r.fondo ? '' : 'p-2.5'}`} />
                  </div>
                  <p className="text-xs text-white/60 mt-1.5 truncate group-hover:text-white">{r.titulo}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* CTA sticky en mobile: el panel de compra queda arriba de todo y, apenas
          scrollea a la descripción o a los diseños relacionados, se pierde el
          botón. El componente ya existía sin usarse en ninguna pantalla. */}
      <StickyMobileBar
        product={{ categoryLabel: sticker.categoryLabel, price: unit * qty }}
        onAdd={addToCart}
        onBuyNow={buyNow}
      />
      {/* Colchón para que la barra fija no tape el final de la página. */}
      <div className="h-24 sm:hidden" aria-hidden="true" />
    </div>
  );
}
