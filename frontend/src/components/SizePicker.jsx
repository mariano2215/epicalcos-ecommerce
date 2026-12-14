import { SIZES, PROMO_ARGENTINA, MINIMO_CALCOS, esCategoriaEnPromoArgentina } from '../config/pricing.js';
import { useTamanoElegido } from '../lib/tamanoElegido.js';
import { usoCorto } from '../lib/usosPorTamano.js';

/**
 * Selector de tamaño de la grilla: una sola vez para toda la categoría, en vez
 * de tres botones repetidos en cada card (ver lib/tamanoElegido.js).
 *
 * A propósito NO es pegajoso: el header ya ocupa 177 px fijos en mobile (22 %
 * de la pantalla) y sumarle otra barra clavada iría en contra de lo único que
 * importa acá, que es ver diseños. La elección se hace una vez al entrar y se
 * recuerda hasta en la próxima visita.
 *
 * CADA BOTÓN DICE PARA QUÉ SIRVE SU TAMAÑO ("Termo · notebook"). Antes decía
 * sólo "6 cm · $1.600", y quien nunca compró un calco no tiene forma de saber
 * si 6 cm le sirve para un termo — la respuesta existía en SizeGuide, pero ese
 * componente vive en la ficha de producto y en las landings, o sea NO en la
 * pantalla donde se toca "+". Los textos salen de lib/usosPorTamano.js, que es
 * la misma fuente que lee la guía.
 *
 * SIN PRECIO desde la spec 047: 4 y 6 cm valen lo mismo (P-2) y el precio
 * depende de la cantidad del pedido, no del tamaño. Lo dice cada card.
 */
export default function SizePicker({ className = '', categoria }) {
  const [size, setSize] = useTamanoElegido();
  const enPromo = esCategoriaEnPromoArgentina(categoria);

  return (
    <div className={`card-glass p-3 flex flex-wrap items-center gap-x-3 gap-y-2 ${className}`}>
      <span className="text-[10px] uppercase tracking-widest text-white/40">Tamaño</span>
      <div className="flex gap-1.5 flex-1" role="group" aria-label="Elegir tamaño de los calcos">
        {SIZES.map((s) => {
          const active = s.id === size;
          const uso = usoCorto(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSize(s.id)}
              aria-pressed={active}
              // `aria-label` completo: leído a secas, el botón dice "6 cm
              // Termo · notebook" en nodos sueltos.
              aria-label={`${s.label}${uso ? `, ideal para ${uso.replace(' · ', ' o ')}` : ''}`}
              className={`flex-1 min-h-[44px] px-1.5 py-1.5 rounded-xl border flex flex-col items-center justify-center leading-none transition-colors ${
                active
                  ? 'border-brand-fuchsia bg-brand-fuchsia/15 text-white'
                  : 'border-white/10 bg-white/[0.03] text-white/60 hover:border-white/25'
              }`}
            >
              <span className="text-xs font-bold">{s.label}</span>
              {/* `text-[9px]` y `leading-tight`: a 375 px cada botón mide
                  ~110 px y "Termo · notebook" tiene que entrar sin partir la
                  fila. Es decorativo — el aria-label de arriba ya lo dice. */}
              {uso && (
                <span
                  className="text-[9px] text-white/35 mt-1 leading-tight text-center"
                  aria-hidden="true"
                >
                  {uso}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="basis-full text-[11px] text-white/40 leading-snug">
        {enPromo
          ? `${PROMO_ARGENTINA.titulo} — ya aplicado. Se agrega a todos los calcos que sumes; podés mezclar tamaños volviendo a cambiarlo.`
          : `Mismo precio en los dos tamaños, y podés mezclarlos. Mínimo ${MINIMO_CALCOS} calcos por pedido: cuantas más, menos pagás cada una.`}
      </p>
    </div>
  );
}
