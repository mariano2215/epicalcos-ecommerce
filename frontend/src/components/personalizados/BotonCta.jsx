import { useCallback } from 'react';
import { useCart } from '../../context/CartContext.jsx';
import { formatPrice } from '../../lib/formato.js';
import { estadoCta, construirLineas, disenosListos } from '../../lib/borradorPersonalizado.js';
import { precioEfectivoTanda } from '../../lib/precioPersonalizados.js';
import { trackPersonalizedAddToCart } from '../../lib/analytics.js';
import { CTA } from '../../config/personalizadosLanding.js';
import { RECARGO_HOLOGRAFICO } from '../../config/personalizados.js';
import { customImageDataUri } from './swatches.jsx';
import { borrador } from './useBorrador.js';
import { IDS, abrirSelector, irA } from './acciones.js';

/**
 * "Agregar al carrito" (D-1): UNA línea `custom:` por diseño, con el link de su
 * archivo adentro, y el carrito lateral se abre UNA vez al final (con 20
 * diseños serían 20 drawers y 20 toasts). El mismo hook lo usan el hero y la
 * barra fija.
 *
 * Desde la spec 047 no hay más caminos: ni el tope a la Promo Negocio ni el
 * pack holográfico de 100 (los dos agregaban líneas `negocio:` + un recargo
 * fijo). El precio lo pone la escalera con el carrito entero, y el tornasolado
 * va dentro de la misma línea. Lo único que frena el alta es el tornasolado con
 * menos de 100 calcos en el pedido: el servidor lo rechazaría.
 */
export function useAgregarAlCarrito() {
  const { addCustom, openDrawer, calcos } = useCart();
  return useCallback(() => {
    const store = borrador();
    const e = store.leer();
    if (estadoCta(e).tipo !== 'agregar') return;
    const disenos = disenosListos(e);
    const c = precioEfectivoTanda({
      tamano: e.tamano,
      copias: e.copias,
      disenos: disenos.length,
      calcosEnCarrito: calcos,
      material: e.material
    });
    if (!c.configuracionCompleta) return;
    const lineas = construirLineas(e, { imagenGenerica: customImageDataUri() });
    if (!lineas.length) return;
    for (const l of lineas) addCustom(l, { openDrawer: false, silent: true });

    trackPersonalizedAddToCart({
      size: e.tamano,
      designs: disenos.length,
      units: c.unidades,
      value: c.total,
      material: e.material,
      items: lineas.map((l) => ({ ...l, price: c.unitario }))
    });
    store.marcarAgregado();
    openDrawer();
  }, [addCustom, openDrawer, calcos]);
}

/**
 * El CTA de tres estados (RF-C6) más los de paso. Es el MISMO en el hero y en
 * la barra fija: los dos leen `estadoCta()` del borrador, así que no pueden
 * decir cosas distintas.
 *
 *   sin diseño            → Subir mi diseño      (abre el selector)
 *   diseño, sin tamaño    → Crear mi calco       (lleva al tamaño)
 *   subiendo              → Subiendo tu diseño…  (espera: D-2)
 *   algún error           → Revisá tus diseños   (lleva a la lista)
 *   todo listo            → Agregar al carrito · $total
 *   recién agregado       → ✓ Tu calco está en el carrito
 */
export default function BotonCta({ estado, total, faltanTornasolado = 0, origen = 'hero', className = '', id }) {
  const agregar = useAgregarAlCarrito();
  const { openDrawer } = useCart();
  const cta = estadoCta(estado);

  const base = `btn-primary w-full min-h-[48px] ${className}`;

  switch (cta.tipo) {
    case 'subir':
      return (
        <button id={id} type="button" className={base} onClick={() => abrirSelector(origen)}>
          {CTA.subir}
        </button>
      );
    case 'crear':
      return (
        <button id={id} type="button" className={base} onClick={() => irA(IDS.tamano, '[role="radio"][tabindex="0"]')}>
          {CTA.crear}
        </button>
      );
    case 'esperando':
      return (
        <button id={id} type="button" className={base} disabled aria-live="polite">
          {CTA.esperando} {cta.progreso} %
        </button>
      );
    case 'revisar':
      return (
        <button id={id} type="button" className={base} onClick={() => irA(IDS.lista)}>
          {CTA.revisar}
        </button>
      );
    case 'agregado':
      return (
        <button id={id} type="button" className={`${base} !bg-none !bg-emerald-600 !shadow-none`} onClick={openDrawer} aria-live="polite">
          {CTA.agregado}
        </button>
      );
    default:
      // Tornasolado con menos de 100 calcos en el pedido: no se puede agregar
      // (el servidor lo rechaza). El botón dice cuánto falta en vez de fallar.
      if (faltanTornasolado > 0) {
        return (
          <button id={id} type="button" className={base} disabled aria-live="polite">
            Tornasolado desde {RECARGO_HOLOGRAFICO.minimo} calcos · faltan {faltanTornasolado}
          </button>
        );
      }
      return (
        <button id={id} type="button" className={base} onClick={agregar}>
          {CTA.agregar} · <span className="tabular-nums">{formatPrice(total)}</span>
        </button>
      );
  }
}
