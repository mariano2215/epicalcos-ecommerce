import { createContext, useContext, useEffect, useMemo, useReducer, useState, useCallback } from 'react';
import { trackAddToCart, trackRemoveFromCart, trackRelleno } from '../lib/analytics.js';
import { usePromoActive, use2x1PromoActive, useCyberActive } from '../lib/promo.js';
import { useAvisoDesbloqueo } from '../lib/promoUnlock.js';
import { META_LINE_SKU, FIXED_SKU, DIGITAL_SKU } from '../config/metaCatalog.js';
import { getTamano, MATERIAL_HOLOGRAFICO_ID, RECARGO_HOLOGRAFICO } from '../config/personalizados.js';
import { conPrecioVigente } from '../lib/precioVigente.js';
import {
  priceForSize,
  sizeLabel,
  round,
  TRANSFER_DISCOUNT,
  TRANSFER_PAYMENT_METHOD,
  findCoupon,
  couponBundle,
  couponAnulaTodo,
  couponIncluyeCustom,
  MAX_STICKER_DISCOUNT,
  PROMO_3X2,
  PROMO_2X1,
  PROMO_ARGENTINA,
  esPromoArgentina,
  esPromo2x1,
  precioVidrieraLinea,
  promo3x2,
  repartoPromos,
  cuponTieneVentana,
  ventanaCuponAbierta,
  ESCALERA,
  TAMANOS_ESCALERA,
  TRANSFER_MIN_SUBTOTAL,
  calcosDeLinea,
  calcosPorUnidad,
  cotizarCalcos,
  tamanoRelleno,
  tamanoDeLinea,
  precioCalcoLinea,
  proximoEscalon
} from '../config/pricing.js';

/**
 * Tipos de línea que entran en las promos N x M — la 3x2 por fecha y el cupón
 * de bundle, si hay alguno vivo: calcos de catálogo + personalizados + las
 * sorpresa de la escalera (espejo de `discountable` en el servidor).
 */
const PROMO_ELIGIBLE_TYPES = new Set(['sticker', 'custom', 'relleno']);

const CartContext = createContext(null);
const STORAGE_KEY = 'epicalcos.cart.v2';

const initialState = { items: [], drawerOpen: false };

/**
 * Líneas de personalizados del configurador VIEJO (`custom:{material}:{tamano}:{corte}:{ts}`,
 * con precio por material y mínimo de 10). El configurador nuevo emite
 * `custom:{tamano}:{corte}:{ts}` o, desde la enmienda de material del
 * 22/9/2026, `custom:{tamano}:{corte}:{material}:{ts}`: si una línea del
 * modelo viejo sobrevivió en el localStorage de alguien, el servidor la
 * rechazaría y le trabaría TODO el checkout, así que se descarta al hidratar.
 *
 * ⚠️ Enmienda 22/9/2026: el chequeo pasó de "¿tiene más de 4 segmentos?" a
 * "¿el segundo campo es un tamaño real?", porque el formato nuevo con
 * material TAMBIÉN tiene 5 segmentos. En el modelo viejo el material iba
 * PRIMERO (`parts[1]` = 'vinilo-blanco'/'transparente'/'holografico'/'dtf-uv',
 * ninguno un tamaño válido); en el nuevo, `parts[1]` sigue siendo el tamaño
 * (el material se agregó ANTES del id del diseño, no primero, a propósito
 * para no volver a esta misma trampa — ver design.md §3.2 de la spec 023).
 */
export const esCustomViejo = (id) => {
  const s = String(id);
  if (!s.startsWith('custom:')) return false;
  return !getTamano(s.split(':')[1]);
};

/**
 * Calcos holográficas SUELTAS (`custom:{tamano}:{corte}:vinilo-holografico:{id}`),
 * de entre el 22 y el 26/9/2026. Desde la enmienda del 26/9 el holográfico va
 * solo en packs de 100 y el servidor rechaza esta línea: igual que con
 * `esCustomViejo`, si sobrevivió en el localStorage de alguien le trabaría el
 * checkout entero con un "recargá la página" que recargando no se arregla.
 */
export const esCustomHolografico = (id) => {
  const parts = String(id).split(':');
  return parts[0] === 'custom' && parts.length >= 5 && parts[3] === MATERIAL_HOLOGRAFICO_ID;
};

/**
 * Calcos de 9 cm (spec 047, P-2): ese tamaño salió de la web y se pide por
 * WhatsApp. El servidor las rechaza, así que una línea guardada le trabaría el
 * checkout entero.
 */
export const esLinea9cm = (id) =>
  calcosPorUnidad(id) > 0 && !TAMANOS_ESCALERA.includes(tamanoDeLinea(id));

/** Miniatura de las calcos sorpresa: un regalo sobre el fondo de la tienda. */
export const IMAGEN_RELLENO =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><rect width='200' height='200' rx='24' fill='#202020'/><text x='50%' y='54%' font-size='88' text-anchor='middle' dominant-baseline='middle'>🎁</text></svg>`
  );

/**
 * Lo que se descarta al hidratar: las líneas que el servidor ya no acepta.
 *
 * - `custom:` del configurador viejo.
 * - Calcos de 9 cm (spec 047).
 * - El recargo fijo del holográfico (`fixed:material-holografico:{id}`): desde
 *   la spec 047 el tornasolado se cobra POR CALCO dentro de su línea, y el
 *   servidor rechaza el recargo suelto.
 *
 * Las `custom:` holográficas ya NO se descartan (se descartaban desde el
 * 26/9/2026): vuelven a ser válidas con 100 calcos o más en el pedido.
 */
export function purgarLineasRetiradas(items) {
  if (!Array.isArray(items)) return [];
  return items.filter(
    (i) =>
      !esCustomViejo(i?.id) &&
      !esLinea9cm(i?.id) &&
      !String(i?.id || '').startsWith(`fixed:${RECARGO_HOLOGRAFICO.id}`)
  );
}

/** El aviso de lo que se sacó al cargar (solo las de 9 cm le importan al cliente). */
export function avisoLineasRetiradas(items) {
  if (!Array.isArray(items)) return null;
  const n = items.filter((i) => esLinea9cm(i?.id)).reduce((a, i) => a + calcosDeLinea(i), 0);
  if (!n) return null;
  return `Sacamos ${n === 1 ? '1 calco' : `${n} calcos`} de 9 cm: ese tamaño ahora se pide por WhatsApp`;
}

/** Hidratación síncrona desde localStorage en el primer render (evita el race con el persist). */
function initState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const items = raw ? JSON.parse(raw) : [];
    return {
      // Al día con los precios vigentes (spec 027): un carrito guardado antes de
      // un cambio de precios mandaría el viejo y el checkout se trabaría con
      // `price_mismatch`. Ver lib/precioVigente.js.
      items: purgarLineasRetiradas(items).map(conPrecioVigente),
      drawerOpen: false,
      avisoInicial: avisoLineasRetiradas(items)
    };
  } catch {
    return initialState;
  }
}

function reducer(state, action) {
  switch (action.type) {
    case 'HYDRATE':
      return { ...state, items: Array.isArray(action.items) ? action.items : [] };
    case 'ADD': {
      const line = action.line;
      const existing = state.items.find((i) => i.id === line.id);
      const items = existing
        ? state.items.map((i) =>
            i.id === line.id ? { ...i, quantity: i.quantity + (line.quantity || 1) } : i
          )
        : [...state.items, line];
      // `openDrawer: false` → agregar sin abrir el carrito (upsell del checkout:
      // taparle el formulario con el drawer lo sacaría de la compra).
      return { ...state, items, drawerOpen: action.openDrawer === false ? state.drawerOpen : true };
    }
    case 'REMOVE':
      return { ...state, items: state.items.filter((i) => i.id !== action.id) };
    case 'PATCH': {
      // Actualiza una línea ya agregada (ej. el configurador de personalizados
      // parchea la URL de Cloudinary cuando termina de subir el diseño, o las
      // notas del pedido). `meta` se mergea; el resto se pisa.
      const { id, changes } = action;
      return {
        ...state,
        items: state.items.map((i) =>
          i.id === id
            ? { ...i, ...changes, ...(changes.meta ? { meta: { ...i.meta, ...changes.meta } } : {}) }
            : i
        )
      };
    }
    case 'SET_QTY': {
      const qty = Math.max(1, Number(action.quantity) || 1);
      return {
        ...state,
        items: state.items.map((i) => (i.id === action.id ? { ...i, quantity: qty } : i))
      };
    }
    case 'CLEAR':
      return { ...state, items: [] };
    case 'OPEN_DRAWER':
      return { ...state, drawerOpen: true };
    case 'CLOSE_DRAWER':
      return { ...state, drawerOpen: false };
    default:
      return state;
  }
}

export function CartProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, initState);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
    } catch {
      /* ignore */
    }
  }, [state.items]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const notify = useCallback((msg) => setToast(msg), []);

  // Aviso único de lo que se sacó del carrito guardado al cargar (spec 047).
  useEffect(() => {
    if (state.avisoInicial) setToast(state.avisoInicial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Con el carrito abierto no hay toast: la línea nueva ya aparece en la lista,
  // que es la confirmación. El toast va `fixed` abajo al centro con z-index 100
  // y, al agregar desde la ficha (que abre el drawer), tapaba "Ir al checkout"
  // ~2 s justo después del click de compra (auditoría del 20/11/2026). Se
  // descarta en vez de esconderse: si no, reaparecía al cerrar el carrito.
  // El order bump ya lo evitaba con `silent` (ver OrderBump.jsx).
  useEffect(() => {
    if (state.drawerOpen && toast) setToast(null);
  }, [state.drawerOpen, toast]);

  /**
   * Agregar un calco del catálogo con tamaño elegido.
   * `opts.openDrawer === false` agrega sin abrir el carrito (ver reducer ADD).
   * `opts.silent` omite el toast: el armador de packs agrega una línea POR
   * DISEÑO, y con 20 diseños serían 20 toasts encima del mismo click (mismo
   * motivo por el que ya lo tiene `addCustom`).
   * `opts.listName` atribuye el `add_to_cart` a la superficie que lo produjo
   * (hoy: el order bump del drawer). Ver `trackAddToCart` en lib/analytics.js.
   */
  const addSticker = useCallback((sticker, size, quantity = 1, opts = {}) => {
    const line = {
      id: `sticker:${sticker.id}:${size}`,
      type: 'sticker',
      name: `${sticker.name} · ${sizeLabel(size)}`,
      categoryLabel: sticker.categoryLabel,
      category: sticker.category,
      image: sticker.image,
      catalogSku: sticker.sku, // SKU del diseño en el catálogo de Meta
      size,
      basePrice: priceForSize(size),
      quantity
    };
    dispatch({ type: 'ADD', line, openDrawer: opts.openDrawer });
    if (!opts.silent) notify(`${line.name} agregado`);
    trackAddToCart({ ...line, price: precioVidrieraLinea(line) }, quantity, opts.listName);
  }, [notify]);

  /**
   * Agregar una línea de pack ya armada (mayorista).
   *
   * Un pack NO trae el envío incluido: paga lo mismo que cualquier pedido, según
   * zona y subtotal. Acá vivía un flag `envioGratis` que lo regalaba — los
   * carritos guardados en localStorage todavía lo traen y se ignora a propósito.
   */
  const addPack = useCallback((line) => {
    const enriched = {
      ...line,
      type: 'pack',
      catalogSku: line.catalogSku || META_LINE_SKU.mayorista
    };
    dispatch({ type: 'ADD', line: enriched });
    notify(`${enriched.name} agregado`);
    trackAddToCart({ ...enriched, price: precioVidrieraLinea(enriched) }, enriched.quantity || 1);
  }, [notify]);

  /**
   * Agregar un calco personalizado ya configurado (Configurador).
   * `opts.openDrawer === false` agrega sin abrir el carrito y `opts.silent`
   * omite el toast: el configurador agrega UNA línea por diseño subido, y con
   * 20 archivos serían 20 drawers y 20 toasts encima de la subida.
   */
  const addCustom = useCallback((line, opts = {}) => {
    const enriched = { ...line, type: 'custom', catalogSku: line.catalogSku || META_LINE_SKU.personalizados };
    dispatch({ type: 'ADD', line: enriched, openDrawer: opts.openDrawer });
    if (!opts.silent) notify(`${enriched.name} agregado`);
    trackAddToCart({ ...enriched, price: precioVidrieraLinea(enriched) }, enriched.quantity || 1);
  }, [notify]);

  /** Agregar la promo Negocio. */
  const addNegocio = useCallback((line) => {
    const enriched = { ...line, type: 'negocio', catalogSku: line.catalogSku || META_LINE_SKU.negocio };
    dispatch({ type: 'ADD', line: enriched });
    notify(`${enriched.name} agregado`);
    trackAddToCart({ ...enriched, price: precioVidrieraLinea(enriched) }, 1);
  }, [notify]);

  /**
   * Agregar un producto de precio fijo (tatuajes / polaroid). Si trae `meta`
   * (ej. fotos adjuntas de Polaroid), la línea lleva un id único para que cada
   * pedido conserve sus propios adjuntos en vez de mergear la cantidad y pisarlos.
   * El backend valida el precio por el prefijo `fixed:{productId}` (ver
   * netlify/functions/lib/pricing.js), así que el sufijo extra no lo afecta.
   */
  const addFixed = useCallback((product, quantity = 1) => {
    const hasMeta = product.meta && Object.keys(product.meta).length > 0;
    const line = {
      id: hasMeta ? `fixed:${product.id}:${Date.now()}` : `fixed:${product.id}`,
      type: 'fixed',
      name: product.name,
      categoryLabel: product.categoryLabel || 'Especial',
      image: product.image,
      catalogSku: FIXED_SKU[product.id], // SKU de catálogo (tatuajes / polaroid)
      basePrice: product.price,
      quantity,
      ...(hasMeta ? { meta: product.meta } : {})
    };
    dispatch({ type: 'ADD', line });
    notify(`${line.name} agregado`);
    trackAddToCart({ ...line, price: precioVidrieraLinea(line) }, quantity);
  }, [notify]);

  /**
   * Agregar un pack de archivos imprimibles (producto DIGITAL, entrega por mail).
   *
   * Cantidad SIEMPRE 1 y sin acumular: comprar dos veces el mismo archivo no le
   * sirve a nadie, y el servidor además rechaza la línea con quantity ≠ 1 (ver
   * `digital:` en netlify/functions/lib/pricing.js). Si ya está en el carrito,
   * abre el drawer y lo avisa en vez de sumar una segunda copia.
   */
  const addDigital = useCallback(
    (product) => {
      const id = `digital:${product.id}`;
      if (state.items.some((i) => i.id === id)) {
        notify('Ese pack ya está en tu carrito');
        dispatch({ type: 'OPEN_DRAWER' });
        return;
      }
      const line = {
        id,
        type: 'digital',
        name: product.name,
        categoryLabel: 'Archivos imprimibles',
        image: product.image,
        catalogSku: DIGITAL_SKU[product.id],
        basePrice: product.price,
        quantity: 1
      };
      dispatch({ type: 'ADD', line });
      notify(`${line.name} agregado`);
      trackAddToCart({ ...line, price: precioVidrieraLinea(line) }, 1);
    },
    [state.items, notify]
  );

  const removeItem = useCallback(
    (id) => {
      const item = state.items.find((i) => i.id === id);
      if (item) trackRemoveFromCart({ ...item, price: precioVidrieraLinea(item) });
      dispatch({ type: 'REMOVE', id });
      // Enmienda 22/9/2026: sacar un diseño en Vinilo Holográfico —hoy, el pack
      // `negocio:vinilo-holografico:…` (enmienda 26/9/2026)—
      // saca también su línea de recargo (`fixed:material-holografico:{id}`) — sin
      // esto quedaría cobrándose sola, sin lo que la originó (RF-MAT7 solo cubre
      // que NO falte; esto cubre que no sobre). En los dos casos el id que liga
      // ambas líneas es el ÚLTIMO segmento del id que se está sacando.
      const s = String(id);
      if (s.startsWith('custom:') || s.startsWith('negocio:')) {
        const idLigado = s.split(':').at(-1);
        const recargoId = `fixed:material-holografico:${idLigado}`;
        const recargo = state.items.find((i) => i.id === recargoId);
        if (recargo) {
          trackRemoveFromCart({ ...recargo, price: precioVidrieraLinea(recargo) });
          dispatch({ type: 'REMOVE', id: recargoId });
        }
      }
    },
    [state.items]
  );
  const setQty = useCallback((id, quantity) => dispatch({ type: 'SET_QTY', id, quantity }), []);
  /** Parche puntual de una línea existente (ver reducer PATCH). */
  const patchLine = useCallback((id, changes) => dispatch({ type: 'PATCH', id, changes }), []);
  const clear = useCallback(() => dispatch({ type: 'CLEAR' }), []);
  const openDrawer = useCallback(() => dispatch({ type: 'OPEN_DRAWER' }), []);
  const closeDrawer = useCallback(() => dispatch({ type: 'CLOSE_DRAWER' }), []);

  /**
   * ¿La promo 3x2 está corriendo? Viene del HOOK y no de `isPromoActive()`
   * suelto, para que el carrito se entere del cambio de ventana SIN recargar.
   *
   * POR QUÉ IMPORTA: `derived` es un useMemo sobre `state.items`. Si la promo
   * se decidiera adentro del memo, una pestaña abierta a las 22:59 seguiría
   * calculando precios de LISTA después de las 23:00 —el banner del Header sí
   * se enciende, porque tiene su propio hook— y el checkout mandaría un precio
   * que el servidor ya no acepta: `price_mismatch` y compra trabada, justo en
   * el minuto de más tráfico de la promo. Con el hook, el flip de la ventana
   * re-renderiza el provider y el memo se recalcula solo.
   */
  const promoActive = usePromoActive();
  const promo2x1Active = use2x1PromoActive();
  // Mismo motivo: a las 23:59:59 del 8/11 una pestaña abierta tiene que pasar sola
  // al precio habitual, o el checkout manda uno que el servidor ya no acepta.
  const cyberActive = useCyberActive();

  /**
   * Precios derivados. Hay que distinguir DOS tipos de descuento, porque se
   * muestran en momentos distintos:
   *
   *  1. Los que dependen del CARRITO ENTERO — el cupón y el % por
   *     transferencia. Estos NO se pueden mostrar acá: dependen del cupón y
   *     del medio de pago, que se eligen en el checkout. Se aplican en
   *     `pricedItems`.
   *
   *  2. Los que dependen SOLO DEL DISEÑO — las promos por categoría (ver
   *     `precioVidrieraLinea`). Estos sí se muestran desde acá: la grilla y la
   *     ficha ya los muestran, y que el carrito no lo hiciera era mostrar el
   *     precio al DOBLE justo antes de pagar.
   *
   * Packs y negocio ya traen su propio descuento en basePrice, así que quedan
   * afuera del descuento por volumen. Para el umbral de envío gratis, en cambio,
   * suman como cualquier cosa que viaje en la caja: es plata del pedido.
   */
  const derived = useMemo(() => {
    // ─── Escalera (spec 047) ───────────────────────────────────────────────
    // El precio de cada línea de calcos sale de cuántas calcos tiene el
    // carrito ENTERO. Se deriva en cada render y no se guarda nunca (mismo
    // criterio que `precioVidrieraLinea`): un carrito guardado se re-cotiza solo.
    const calcos = state.items.reduce((a, i) => a + calcosDeLinea(i), 0);
    const cotizacion = cotizarCalcos(calcos);
    const conEscalera = state.items.map((i) => {
      if (!calcosPorUnidad(i.id)) return { ...i, price: precioVidrieraLinea(i) };
      const base = precioCalcoLinea(i.id, cotizacion.unitario);
      return { ...i, basePrice: base, price: base };
    });
    // Las calcos sorpresa que completan el pack cuando el tope cobra el
    // siguiente (P-1 = B). Línea DERIVADA: nunca entra al estado ni al
    // localStorage, así que no se puede editar ni quedar vieja. El servidor
    // exige exactamente esta cantidad en este tamaño (`relleno_invalido`).
    const tamRelleno = tamanoRelleno(state.items);
    // Sin imagen, el drawer y /carrito dibujarían un <img> roto (pasó con el
    // recargo holográfico hasta la spec 033).
    const lineaRelleno =
      cotizacion.relleno > 0
        ? {
            id: `relleno:${tamRelleno}`,
            type: 'relleno',
            name: `Calcos sorpresa para completar tu ${cotizacion.escalon.nombre} · ${sizeLabel(tamRelleno)}`,
            categoryLabel: 'Las elige EPICALCOS',
            image: IMAGEN_RELLENO,
            size: tamRelleno,
            basePrice: cotizacion.unitario,
            price: cotizacion.unitario,
            quantity: cotizacion.relleno
          }
        : null;
    const items = lineaRelleno ? [...conEscalera, lineaRelleno] : conEscalera;

    const subtotal = items.reduce((a, i) => a + i.price * i.quantity, 0);
    // Sin el relleno: es lo que la persona agregó (el badge del header).
    const totalItems = state.items.reduce((a, i) => a + i.quantity, 0);
    // `transferSavings` (cuánto se ahorra pagando por transferencia) NO se
    // calcula acá: ver el comentario junto a `pricedItems`, más abajo.

    // Bolsa común de calcos elegibles (catálogo + personalizados) para las
    // promos N x M. La usan la promo 3x2 por fecha (acá abajo, para mostrarla
    // en el carrito) y el cupón de bundle (recién en el checkout, en
    // pricedItems, porque el cupón se escribe ahí).
    //
    // ⚠️ Va con `basePrice` (precio de LISTA) y NO con el de vidriera: el
    // servidor arma esta misma bolsa con SIZE_PRICES (ver `unitBasePrices` en
    // netlify/functions/lib/pricing.js). Usar acá el precio con la promo por
    // categoría desincronizaría el N x M y el checkout se rechazaría.
    // Dos bolsas, porque hay dos promos N x M corriendo a la vez (spec 017):
    // las unidades de las categorías del 2x1 y el resto. `repartoPromos` decide
    // cuáles conviene mandar a cada una — no es "las de categoría al 2x1 y
    // listo", ver su comentario.
    //
    // Un personalizado (`custom`) nunca tiene categoría de catálogo, así que
    // cae siempre en el resto: participa del 3x2 y nunca del 2x1.
    const eligibleUnitBasePrices = [];
    const unidadesCategoria = [];
    const unidadesResto = [];
    // Con `items` (base de escalera y relleno incluidos) y no con `state.items`:
    // el servidor arma estas bolsas con la base que le puso la escalera.
    for (const i of items) {
      if (!PROMO_ELIGIBLE_TYPES.has(i.type)) continue;
      const bolsa = esPromo2x1(i.id) ? unidadesCategoria : unidadesResto;
      for (let k = 0; k < i.quantity; k++) {
        eligibleUnitBasePrices.push(i.basePrice);
        bolsa.push(i.basePrice);
      }
    }

    // Promo 3x2 (por tiempo limitado): independiente del medio de pago y del
    // cupón, así ya se puede mostrar en el carrito. El % por transferencia se
    // suma recién en el checkout, en pricedItems. `promoActive` viene del hook
    // de arriba — ver el comentario de por qué no se decide acá adentro.
    // El reparto corre si está viva CUALQUIERA de las dos promos N x M. Con el
    // 2x1 apagado, `unidadesCategoria` va vacía y el reparto degrada exactamente
    // al 3x2 de siempre; con el 3x2 apagado, pasa al revés.
    const algunaPromoNxM = promoActive || promo2x1Active;
    const promo = repartoPromos({
      unidadesCategoria,
      unidadesResto,
      g2x1: promo2x1Active ? PROMO_2X1 : null,
      g3x2: promoActive ? PROMO_3X2 : null
    });
    const promoUnits = algunaPromoNxM ? eligibleUnitBasePrices.length : 0;

    // Cuánto falta para la próxima gratis. Con las dos promos vivas, el que
    // manda es el 2x1 SI la persona ya tiene calcos de esas categorías: le
    // faltan menos. Sin ninguno, el nudge es el del 3x2.
    const faltaPara = (bolsa, buy) => (buy - (bolsa.length % buy)) % buy;
    const promoToNextFree = !algunaPromoNxM
      ? 0
      : promo2x1Active && unidadesCategoria.length > 0
        ? faltaPara(unidadesCategoria, PROMO_2X1.buy)
        : promoActive
          ? faltaPara(unidadesResto.length ? unidadesResto : eligibleUnitBasePrices, PROMO_3X2.buy)
          : faltaPara(unidadesCategoria, PROMO_2X1.buy);

    // Archivos imprimibles: no se producen ni se despachan. `physicalSubtotal`
    // es lo único que cuenta para el envío gratis y `digitalOnly` apaga toda la
    // sección de entrega del checkout (espejado en el servidor: ver
    // `isDigitalOnly` en netlify/functions/lib/pricing.js).
    const digitalSubtotal = items.reduce(
      (a, i) => (i.type === 'digital' ? a + i.price * i.quantity : a),
      0
    );
    const hasDigital = items.some((i) => i.type === 'digital');
    const digitalOnly = items.length > 0 && items.every((i) => i.type === 'digital');

    return {
      items,
      subtotal,
      // Vidriera física: decide el envío gratis (P-4 = B, espejo de
      // `fisicoVidriera` en el servidor). No cambia con el medio de pago.
      physicalSubtotal: subtotal - digitalSubtotal,
      calcos,
      cotizacion,
      lineaRelleno,
      faltanMinimo: cotizacion.faltanMinimo,
      bloqueadoPorMinimo: cotizacion.faltanMinimo > 0,
      proximo: calcos > 0 ? proximoEscalon(calcos) : null,
      hasDigital,
      digitalOnly,
      totalItems,
      eligibleUnitBasePrices,
      unidadesCategoria,
      unidadesResto,
      promoActive,
      promo2x1Active,
      algunaPromoNxM,
      promoUnits,
      promoFreeUnits: promo.freeUnits,
      promoSavings: promo.discount,
      promoKeepFraction: promo.keepFraction,
      promoToNextFree,
      /**
       * Qué promo es la que le está por dar la próxima gratis. Lo usa el copy
       * del carrito para no decir "3x2" cuando lo que falta es un par de 2x1.
       */
      promoProxima:
        promo2x1Active && unidadesCategoria.length > 0 ? '2x1' : promoActive ? '3x2' : null
    };
  }, [state.items, promoActive, promo2x1Active, cyberActive]);

  /**
   * Recalcula los items con el precio real según el medio de pago y el cupón
   * aplicado en el checkout.
   *
   * TRANSFERENCIA: `TRANSFER_DISCOUNT` (10 % desde el 5/10/2026; 20 % con la
   * spec 029, 15 % con la 027) a TODO producto, desde 1 unidad — packs,
   * negocio, fijos y digitales incluidos, que no tienen ningún otro %. Hasta el
   * 26/9 era 10 % y solo en calcos de catálogo desde 10.
   *
   * FUERA de la promo: a los calcos sueltos se les SUMA la transferencia MÁS el
   * cupón (acumulables, tope 90 %); a un personalizado suelto, solo la
   * transferencia (salvo cupón `incluyeCustom`).
   *
   * DURANTE las promos N x M (3x2 general y 2x1 por categoría): a los calcos
   * elegibles se les aplica primero el reparto (uniforme vía keepFraction) y
   * después los %, topeados en PROMO_3X2.percentCap.
   *
   * ⚠️ DESDE LA SPEC 017 (7/9/2026) LOS CUPONES DE % SÍ SE ACUMULAN con la
   * promo. Hasta entonces `couponRate` quedaba en 0 mientras la promo corría
   * (decisión del 20/8/2026). Cambió porque el popup ahora entrega EPICA10 con
   * un contador de 10 minutos, y un contador sobre un cupón que descuenta $0 es
   * una promesa rota. Por eso `percentCap` pasó de 0.10 a 0.20, a 0.25 con la
   * spec 027 y a 0.30 con la 029: tenía que entrar el 20 % de transferencia MÁS
   * el 10 % del cupón (desde el 5/10/2026 son 10 % + 10 % y el tope sobra).
   * Espejado en netlify/functions/lib/pricing.js.
   *
   * Con un CUPÓN DE BUNDLE (N x M): manda el bundle del cupón — cada N,
   * la más barata gratis y NINGÚN % (ni transferencia, en ninguna línea, ni
   * otro cupón), y reemplaza a la promo 3x2 si estuviera vigente.
   *
   * Con un CUPÓN EXCLUSIVO (EPI50): corre SOLO el % del cupón. No se le suma el
   * % por transferencia (en ninguna línea), no corre el % de la promo por
   * categoría y no se aplica la agrupación N x M por fecha. Si además trae
   * `incluyeCustom`, el % alcanza a los personalizados sueltos.
   *
   * ⚠️ Espejo de validateAndPriceOrder() en netlify/functions/lib/pricing.js:
   * si tocás una de estas reglas acá y no allá, el checkout se rechaza con
   * `price_mismatch`. La paridad la verifica src/lib/promoPricing.test.js.
   */
  /**
   * Desbloqueo de las promos N x M (spec 017).
   *
   * ⚠️ VA ACÁ Y NO EN EL CARRITO NI EN EL DRAWER: los dos pueden estar montados
   * a la vez (estando en /carrito con el drawer abierto) y contarían el mismo
   * desbloqueo dos veces. El provider se monta UNA sola vez, así que no depende
   * del registro anti-duplicados de `promoUnlock`.
   *
   * Se reusa `promo_unlock` en vez de inventar un evento nuevo: el informe ya
   * cruza ese evento con la regla que lo produce. Los nombres siguen la misma
   * convención que `transferencia_10` / `envio_gratis` — el beneficio real, no
   * un texto de marketing.
   */
  useAvisoDesbloqueo(
    'nxm_2x1',
    PROMO_2X1.buy,
    derived.promo2x1Active && derived.unidadesCategoria.length >= PROMO_2X1.buy
  );
  useAvisoDesbloqueo(
    'nxm_3x2',
    PROMO_3X2.buy,
    derived.promoActive && derived.unidadesResto.length >= PROMO_3X2.buy
  );
  // Escalones de la escalera (spec 047). Por lo cobrado y no por lo agregado:
  // con el tope, 18 calcos ya desbloquean el Pack x25.
  const cobradas = derived.cotizacion.cobradas;
  useAvisoDesbloqueo('escalon_25', ESCALERA[1].desde, cobradas >= ESCALERA[1].desde);
  useAvisoDesbloqueo('escalon_50', ESCALERA[2].desde, cobradas >= ESCALERA[2].desde);
  useAvisoDesbloqueo('escalon_100', ESCALERA[3].desde, cobradas >= ESCALERA[3].desde);
  useAvisoDesbloqueo('escalon_250', ESCALERA[4].desde, cobradas >= ESCALERA[4].desde);

  // Aparecen las calcos sorpresa (spec 047, `relleno_pack`). Acá y no en el
  // aviso por la misma razón que los desbloqueos: el aviso puede estar montado
  // dos veces (drawer + /carrito). El evento se limita a uno por pack y sesión.
  const { relleno, calcos: calcosCotizadas, escalon } = derived.cotizacion;
  useEffect(() => {
    if (relleno <= 0) return;
    try {
      trackRelleno({ calcos: calcosCotizadas, pack: escalon.id, relleno });
    } catch {
      /* el tracking nunca rompe el carrito */
    }
    // Solo cuando cambia el pack que se completa, no con cada calco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escalon.id, relleno > 0]);

  const pricedItems = useCallback(
    (paymentMethod, couponCode, couponIssuedAt) => {
      // Ventana del cupón de bienvenida (spec 017): pasados los 10 minutos desde
      // que el popup lo entregó, el código deja de descontar. Se chequea ACÁ y
      // no en `findCoupon` porque la ventana no es del cupón, es de la ENTREGA:
      // el mismo código tipeado a mano no tiene ventana (`emitidoEn` ausente).
      //
      // Sin tolerancia de este lado: el que decide con manga ancha es el
      // servidor, para no rechazarle la compra a un reloj corrido. Acá conviene
      // lo estricto, así la pantalla nunca promete un descuento que el server
      // después no va a dar.
      const ventanaOk =
        !cuponTieneVentana(couponCode) || ventanaCuponAbierta(couponIssuedAt);
      const codigo = ventanaOk ? couponCode : null;

      const bundle = couponBundle(codigo); // 2x1 del cupón oculto, si aplica
      // ¿El cupón es el único descuento que corre? (bundle o `exclusivo`).
      const anulaTodo = couponAnulaTodo(codigo);
      const incluyeCustom = couponIncluyeCustom(codigo);
      // Transferencia: a todo producto, desde TRANSFER_MIN_SUBTOTAL a precio de
      // vidriera (spec 047; desde la 027 corría sin umbral). Un cupón que anula
      // todo también la anula: ese cupón es el único descuento.
      const transferRate =
        !anulaTodo &&
        paymentMethod === TRANSFER_PAYMENT_METHOD &&
        derived.subtotal >= TRANSFER_MIN_SUBTOTAL
          ? TRANSFER_DISCOUNT
          : 0;
      const conTransferencia = (i) =>
        transferRate ? { ...i, price: round(i.price * (1 - transferRate)) } : i;
      // El cupón de % ahora SÍ suma con la promo (ver el aviso del bloque de
      // arriba). Solo lo anula un cupón de bundle, que no es de %.
      // EPI50 no cae acá — es `exclusivo`, así que ya anuló la promo entera
      // (anulaTodo) y corre solo su 50 %.
      const couponRate = bundle ? 0 : findCoupon(codigo)?.discount || 0;
      // El tope sigue a la promo REAL, no a la fecha: un cupón que la anula deja
      // al pedido sin agrupación, así que tampoco corre su tope.
      const cap =
        derived.algunaPromoNxM && !anulaTodo ? PROMO_3X2.percentCap : MAX_STICKER_DISCOUNT;
      const percentRate = Math.min(transferRate + couponRate, cap);

      // Agrupación N x M vigente: el cupón de bundle pisa a las promos por
      // fecha, y un cupón exclusivo las anula (su % es el descuento final).
      const grouping = bundle || (!anulaTodo && derived.algunaPromoNxM ? PROMO_3X2 : null);
      // Con bundle, el cupón reemplaza AL REPARTO ENTERO: una sola bolsa con
      // todas las elegibles, que es como se comportaba antes de la spec 017.
      const keep = bundle
        ? promo3x2({ unitBasePrices: derived.eligibleUnitBasePrices, buy: bundle.buy, pay: bundle.pay }).keepFraction
        : derived.promoKeepFraction;

      // El 50 % de Argentina es POR LÍNEA (solo esa categoría), así que no puede
      // ir en `percentRate`, que es uno solo para todo el carrito. Se suma
      // encima y se vuelve a topear. Espejado en el servidor.
      //
      // Con un cupón que anula todo (bundle o `exclusivo`) no corre: esos cupones
      // anulan TODOS los % por definición, y el 50 % de Argentina es uno más.
      const rateDe = (i) =>
        !anulaTodo && esPromoArgentina(i.id)
          ? Math.min(percentRate + PROMO_ARGENTINA.discount, MAX_STICKER_DISCOUNT)
          : percentRate;

      // Fuera de una agrupación N x M, el % solo toca calcos de catálogo — salvo
      // que el cupón traiga `incluyeCustom`, que suma los personalizados sueltos.
      const alcanza = (i) =>
        i.type === 'sticker' || i.type === 'relleno' || (incluyeCustom && i.type === 'custom');

      // Lo que el % de arriba no alcanza (packs, negocio, fijos, digitales y el
      // personalizado suelto sin `incluyeCustom`) igual tiene la transferencia
      // (spec 027), sobre su precio de vidriera — que para esas líneas es el
      // mismo `base` que usa el servidor (Polaroid: con el descuento por volumen).
      if (!grouping) {
        return derived.items.map((i) => {
          if (!alcanza(i)) return conTransferencia(i);
          const rate = rateDe(i);
          return rate === 0 ? i : { ...i, price: round(i.basePrice * (1 - rate)) };
        });
      }

      // N x M + % (con tope) a los elegibles; el resto, solo la transferencia.
      return derived.items.map((i) =>
        PROMO_ELIGIBLE_TYPES.has(i.type)
          ? { ...i, price: round(i.basePrice * keep * (1 - rateDe(i))) }
          : conTransferencia(i)
      );
    },
    [derived]
  );

  /**
   * Cuánto se ahorra pagando por transferencia (sin cupón): la diferencia entre
   * lo que cobra el checkout con cada medio, sacada de `pricedItems`. Desde la
   * spec 027 corre con cualquier carrito (antes, solo desde 10 calcos).
   *
   * ⚠️ BUG QUE ARREGLA (25/9/2026). Se calculaba en `derived` como el 10 % del
   * precio de LISTA de cada calco. Eso solo es cierto sin promo N x M: con el
   * 3x2 el checkout aplica el 10 % DESPUÉS de la agrupación (`basePrice × keep ×
   * 0,9`), así que el ahorro real es menor. Con 10 calcos de 6 cm, /carrito
   * decía "Con transferencia $ 9.600 · ahorrás $ 1.600" y el checkout cobraba
   * $ 10.080: el carrito prometía un precio que la tienda no cobra. Como el 3x2
   * no tiene fecha de fin, pasaba con todo carrito de 10+ calcos.
   *
   * Sale de la misma función que usa el checkout para que no pueda volver a
   * separarse: si cambia una regla de precios, cambia sola acá también.
   */
  const transferSavings = useMemo(() => {
    if (!derived.items.length) return 0;
    const total = (lineas) => lineas.reduce((a, i) => a + i.price * i.quantity, 0);
    return (
      total(pricedItems('mercadopago', '', null)) -
      total(pricedItems(TRANSFER_PAYMENT_METHOD, '', null))
    );
  }, [derived.items.length, pricedItems]);

  const value = {
    ...derived,
    transferSavings,
    pricedItems,
    drawerOpen: state.drawerOpen,
    addSticker,
    addPack,
    addCustom,
    addNegocio,
    addFixed,
    addDigital,
    removeItem,
    setQty,
    patchLine,
    clear,
    openDrawer,
    closeDrawer
  };

  return (
    <CartContext.Provider value={value}>
      {children}
      {/* `!drawerOpen` además del efecto de arriba: el efecto corre después de
          pintar y, sin esto, el toast alcanzaba a verse un cuadro. */}
      {toast && !state.drawerOpen && <div className="toast">{toast}</div>}
    </CartContext.Provider>
  );
}

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart debe usarse dentro de <CartProvider>');
  return ctx;
};

/**
 * El precio por calco que cobra el carrito AHORA (spec 047): el del escalón
 * alcanzado, o el del Pack Inicial con menos de 10.
 */
export const usePrecioCalco = () => useCart().cotizacion.unitario;

// El formateador vive en lib/formato.js para que `config/` también pueda usarlo
// sin importar React. Se re-exporta acá: todo el sitio ya lo importa de este módulo.
export { formatPrice } from '../lib/formato.js';
