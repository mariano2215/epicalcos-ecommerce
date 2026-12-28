import { Link } from 'react-router-dom';
import { useCart, usePrecioCalco, formatPrice } from '../context/CartContext.jsx';
import { precioVidriera, sizeLabel } from '../config/pricing.js';
import { useTamanoElegido } from '../lib/tamanoElegido.js';
import { trackSelectItem } from '../lib/analytics.js';
import { urlFicha } from '../lib/nombreDiseno.js';
import { volarAlCarrito } from '../motion/vueloDiferido.js';
import NumeroVivo from '../motion/NumeroVivo.jsx';

/**
 * Card de un calco en la grilla. Compacta a propósito.
 *
 * Antes traía selector de tamaño (3 botones), contador de cantidad y botón de
 * agregar: 379 px de alto, con la imagen ocupando menos de la mitad de su
 * propia card. En mobile entraban ~3 diseños por pantalla sobre 254.
 *
 * Ahora la card es la IMAGEN, que es lo que vende un calco. El tamaño se elige
 * una vez para toda la grilla (ver SizePicker + lib/tamanoElegido.js) y la
 * cantidad se resuelve tocando "+" las veces que haga falta —o desde el
 * carrito—, que es más rápido que un stepper de 44 px por card.
 *
 * PRECIO (spec 047): el de la escalera para lo que YA tiene el carrito
 * (`usePrecioCalco`): con el carrito vacío, el del Pack Inicial; con 30 calcos,
 * el del Pack Termo. Es lo que cuesta cada calco que se suma, y baja sola con
 * la cantidad. 4 y 6 cm valen lo mismo (P-2).
 *
 * `botonSumar` (Home, "Los más elegidos"): botón ancho "+ Sumar al pack" en
 * lugar del "+" compacto de la grilla.
 *
 * NOMBRE (spec 048): se muestra `titulo` (el nombre solo) y no `name`, que lleva
 * la referencia "· Anime #20" para el taller: en 100 px de tarjeta esa cola se
 * comería el nombre. La referencia queda en la ficha y en el carrito.
 *
 * @param {{ id:string, image:string, name:string, titulo?:string, alt?:string, slug?:string, category:string, categoryLabel:string }} sticker
 */
export default function StickerCard({ sticker, listName = 'catalog', mostrarTamano = false, botonSumar = false }) {
  const { addSticker, items } = useCart();
  const [size] = useTamanoElegido();
  const precioPack = usePrecioCalco();

  // Durante una promo por categoría (Argentina), el precio de la promo. Si no,
  // el de la escalera. Sin esto la grilla anunciaría un precio que el carrito no
  // cobra.
  const vidriera = precioVidriera(sticker.id, size);
  const enPromo = vidriera.enPromo;
  const unit = enPromo ? vidriera.price : precioPack;
  const listPrice = vidriera.listPrice;
  const href = urlFicha(sticker.category, sticker);
  const titulo = sticker.titulo ?? sticker.name;

  // Cuántas ya lleva de ESTE diseño en ESTE tamaño. Sin el contador, tocar "+"
  // tres veces no tiene ninguna devolución visible en la grilla.
  const enCarrito = items.find((i) => i.id === `sticker:${sticker.id}:${size}`)?.quantity || 0;

  // Click desde la grilla a la ficha: cierra el par view_item_list → select_item.
  const onSelect = () => trackSelectItem({ ...sticker, price: unit }, listName);

  // Primero se agrega; la calco que vuela es solo la confirmación (spec 050).
  const sumar = (e) => {
    addSticker(sticker, size, 1, { openDrawer: false });
    volarAlCarrito(e.currentTarget.closest('article')?.querySelector('[data-peel] img'));
  };

  return (
    // `sticker-card` y no `card-glass-hover`: el hover de la card crece con la
    // propiedad `scale` y deja el `transform` para la inclinación. El porqué
    // completo está en index.css. `data-tilt` y `data-peel` los lee
    // motion/puntero.js: la tarjeta no carga ningún listener.
    <article data-tilt="calco" className="card-glass sticker-card overflow-hidden flex flex-col">
      <Link
        to={href}
        onClick={onSelect}
        aria-label={`Ver ${titulo}`}
        data-peel
        className="relative block aspect-square overflow-hidden bg-white/[0.03]"
      >
        <img
          src={sticker.image}
          alt={sticker.alt ?? titulo}
          loading="lazy"
          decoding="async"
          /* Los recortes del catálogo son cuadrados de 320 px: con el tamaño
             declarado el navegador reserva el lugar antes de bajarlos y la
             grilla no salta (CLS). El contenedor ya fija el aspect-square, así
             que las clases mandan sobre estos números. */
          width={320}
          height={320}
          /* `absolute inset-0`, y no `h-full` adentro de un grid. Un calco más alto
             que ancho desbordaba y `overflow-hidden` le cortaba los pies: en
             Chrome, 17 de los primeros 48 de Disney (el #7 medía 93×121 en un
             cuadrado de 109). La fila del grid es automática, así que se estira
             hasta el alto natural de la foto, y el `100%` se calcula contra esa
             fila ya estirada. Fallaba igual con `max-h-full` y con `h-full`, y
             solo con la imagen bajada: por eso el arreglo anterior pareció
             alcanzar. Contra una caja posicionada no hay fila que se estire. El
             `p-2` va en la imagen: `object-contain` dibuja adentro del padding.
             Es solo para los recortes. La que trae su fondo va de borde a borde: con
             margen se veía un cuadrado gris flotando adentro de la tarjeta.
             La imagen NO tiene zoom propio (hasta la spec 024 hacía un
             `scale-105` al pasarle el cursor): ahora crece la card entera, y un
             segundo zoom adentro, que arrancaba solo cuando el cursor tocaba la
             foto y no el nombre, se veía como un tirón. */
          className={`absolute inset-0 w-full h-full object-contain ${sticker.fondo ? '' : 'p-2 drop-shadow-[0_8px_20px_rgba(0,0,0,0.45)]'}`}
        />
        {enCarrito > 0 && (
          <span
            className="absolute top-1.5 left-1.5 min-w-[22px] h-[22px] px-1.5 grid place-items-center rounded-full bg-brand-fuchsia text-white text-[11px] font-bold tabular-nums shadow-lg"
            aria-hidden
          >
            <NumeroVivo valor={enCarrito} />
          </span>
        )}
      </Link>

      {/* El nombre va en su propia línea: compartiendo fila con el botón le
          quedaban ~50 px y se truncaba. Y en DOS renglones (spec 048): en tres
          columnas, "Goku Niño Silueta Dragon Ball" en uno se leía "GOKU NI…",
          igual para quince diseños distintos. El alto queda reservado para que
          los precios sigan alineados cuando el nombre entra en uno, y va en px
          enteros: con 2.5em (27,5 px) asomaban los acentos del tercer renglón. */}
      <div className="px-2 pb-2 pt-1.5">
        {/* `mostrarTamano` solo donde NO hay SizePicker arriba (el Home): ahí el
            precio depende de lo que la persona eligió antes y sin el dato sería
            un número sin explicación. En la grilla de categoría el selector ya
            lo dice, y meterlo acá le robaba ancho al nombre — "Argentina #129"
            truncaba a "Argentin…" y se perdía el número, que es lo único que
            distingue un diseño de otro. */}
        <div className="flex items-baseline gap-1">
          <h3 className="text-[11px] sm:text-xs text-white/60 leading-[14px] sm:leading-[15px] line-clamp-2 break-words min-h-[28px] sm:min-h-[30px] flex-1 min-w-0">
            <Link to={href} onClick={onSelect} className="hover:text-brand-fuchsia transition-colors">
              {titulo}
            </Link>
          </h3>
          {mostrarTamano && (
            <span className="shrink-0 text-[10px] text-white/35 tabular-nums">{sizeLabel(size)}</span>
          )}
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-1">
          <p className="text-xs sm:text-sm font-bold text-white leading-none tabular-nums min-w-0">
            {formatPrice(unit)}
            <span className="ml-0.5 text-[10px] font-normal text-white/45">c/u</span>
            {enPromo && (
              <span className="block text-[10px] font-normal text-white/40 line-through leading-none mt-0.5">
                {formatPrice(listPrice)}
              </span>
            )}
          </p>

          {/* `openDrawer: false` — tocando "+" varias veces seguidas, abrir el
              carrito en cada toque tapa la grilla y corta la elección. El toast
              y el contador sobre la imagen alcanzan como devolución. */}
          {!botonSumar && (
          <button
            type="button"
            onClick={sumar}
            aria-label={
              enCarrito > 0
                ? `Agregar otro ${titulo} de ${sizeLabel(size)} (llevás ${enCarrito})`
                : `Agregar ${titulo} de ${sizeLabel(size)} al carrito`
            }
            className="shrink-0 -my-1.5 -mr-1 w-11 h-11 grid place-items-center text-white/80 hover:text-white active:scale-95 transition"
          >
            <span
              className="w-8 h-8 grid place-items-center rounded-lg bg-brand-fuchsia/15 border border-brand-fuchsia/40 text-base leading-none font-bold"
              aria-hidden
            >
              +
            </span>
          </button>
          )}
        </div>
        {botonSumar && (
          <button
            type="button"
            onClick={sumar}
            aria-label={
              enCarrito > 0
                ? `Sumar otro ${titulo} de ${sizeLabel(size)} al pack (llevás ${enCarrito})`
                : `Sumar ${titulo} de ${sizeLabel(size)} al pack`
            }
            className="mt-2 w-full min-h-[44px] rounded-lg bg-brand-fuchsia/15 border border-brand-fuchsia/40 text-sm font-semibold text-white hover:bg-brand-fuchsia/25 active:scale-[.98] transition"
          >
            + Sumar al pack
          </button>
        )}
      </div>
    </article>
  );
}
