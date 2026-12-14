import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StickerCard from './StickerCard.jsx';
import Reveal from './Reveal.jsx';
import { categoryName } from '../data/categories.js';
import { DEFAULT_SIZE, priceForSize, CATEGORIAS_2X1, MINIMO_CALCOS } from '../config/pricing.js';
import { trackViewItemList } from '../lib/analytics.js';

/**
 * Un sticker al azar de cada una de estas categorías en cada carga de la página.
 *
 * ⚠️ NO SE ESCRIBE ACÁ: sale de `CATEGORIAS_2X1` en config/pricing.js, que es la
 * MISMA lista sobre la que corre la promo 2x1 (spec 017). Tener dos listas era
 * la trampa: cambiar la de esta sección movía qué se muestra como "más elegido"
 * sin mover qué está en promo, y el servidor —que solo lee la del config— ni se
 * enteraba. Con una sola fuente no se pueden desincronizar.
 */
const FEATURED_CATEGORIES = CATEGORIAS_2X1;

/**
 * Nombre de la lista en GA4. **No sigue al título visible.**
 *
 * El título de la sección cambió a "Los más elegidos" (rediseño, spec 014) pero
 * el `item_list_name` se queda en el de siempre: es la clave con la que GA4
 * agrupa el histórico de `view_item_list` → `select_item` desde que existe la
 * sección. Cambiarlo parte la serie en dos y el informe deja de comparar.
 *
 * ⚠️ HALLAZGO (spec 014): ni "más vendidos" ni "más elegidos" salen de un dato
 * de ventas — son ocho diseños AL AZAR de cuatro categorías (dos de cada una
 * desde la spec 047), nuevos en cada carga.
 * Se mantuvo la promesa que ya estaba viva en producción, pero para sostenerla
 * de verdad haría falta el ranking real de ventas.
 */
const LISTA_GA4 = 'Los más vendidos';

/**
 * Cuántos diseños por categoría (spec 047: 8 en total, 2 de cada una de las 4).
 * Con cuatro, en el celular la sección era una fila y media: poco para "armar
 * un pack" desde el Home.
 */
const POR_CATEGORIA = 2;

/** `n` elementos distintos al azar (o todos, si hay menos). */
function elegirAlAzar(items, n) {
  const copia = [...items];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia.slice(0, n);
}

export default function FeaturedStickers() {
  const [stickers, setStickers] = useState([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      FEATURED_CATEGORIES.map((slug) =>
        fetch(`/data/${slug}.json`)
          .then((r) => (r.ok ? r.json() : []))
          .then((items) =>
            elegirAlAzar(items, POR_CATEGORIA).map((it) => ({
              id: it.id,
              image: it.file,
              name: `${categoryName(slug)} #${it.id.split('-').pop()}`,
              category: slug,
              categoryLabel: categoryName(slug),
            }))
          )
          .catch(() => [])
      )
    ).then((porCategoria) => {
      if (cancelled) return;
      // Intercalados (uno de cada categoría, después el segundo de cada una):
      // así la primera fila del celular ya muestra categorías distintas.
      const elegidos = [];
      for (let i = 0; i < POR_CATEGORIA; i++) {
        for (const lista of porCategoria) if (lista[i]) elegidos.push(lista[i]);
      }
      setStickers(elegidos);
      setLoading(false);
      // Primera lista de productos que ve cualquiera que entra al Home: sin este
      // evento, el funnel arranca recién en la grilla de categoría y se pierde
      // todo el tráfico que compra desde acá.
      if (elegidos.length) {
        trackViewItemList(
          elegidos.map((s) => ({ ...s, price: priceForSize(DEFAULT_SIZE) })),
          LISTA_GA4,
          'home_destacados'
        );
      }
    });
    return () => { cancelled = true; };
  }, []);

  return (
    <section className="seccion">
      <div className="container-app">
        {/* Un solo elemento dominante: el título. El badge "🔥 Tendencia" que
            había encima competía con él y no agregaba información. */}
        <div className="seccion-encabezado flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display font-extrabold text-3xl md:text-5xl">Los más elegidos</h2>
            {/* El precio por calco sale de la escalera: el del pack al que
                llega lo que ya tenés en el carrito. */}
            <p className="mt-2 text-sm text-white/60">
              Sumalos a tu pack: desde {MINIMO_CALCOS} calcos, combinando categorías. Cuantas más, menos pagás cada una.
            </p>
          </div>
          <Link to="/categorias" className="btn-ghost hidden sm:inline-flex shrink-0">
            Ver todos →
          </Link>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
            {Array.from({ length: FEATURED_CATEGORIES.length * POR_CATEGORIA }).map((_, i) => (
              <div key={i} className="card-glass aspect-square animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
            {stickers.map((s, i) => (
              <Reveal key={s.id} delay={i * 60} className="h-full">
                {/* El Home no tiene SizePicker: la card tiene que decir de qué tamaño es ese precio. */}
                <StickerCard sticker={s} listName={LISTA_GA4} mostrarTamano botonSumar />
              </Reveal>
            ))}
          </div>
        )}

        {/* Ver todos mobile. `min-h-[44px]`: el btn-ghost mide 40 px y en
            celular este es el único "ver más" de la sección. */}
        <div className="mt-8 text-center sm:hidden">
          <Link to="/categorias" className="btn-ghost min-h-[44px]">
            Ver todas las categorías →
          </Link>
        </div>
      </div>
    </section>
  );
}
