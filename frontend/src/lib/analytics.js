/**
 * Analytics scaffold para EPICALCOS.
 *
 * Soporta GA4 (vía gtag o GTM dataLayer) y Meta Pixel.
 *
 * GA4 se carga con el snippet de gtag.js inline en index.html (ID hardcodeado,
 * es público). El Píxel sale de VITE_META_PIXEL_ID y GTM de VITE_GTM_ID; si esa
 * env var está vacía no hay contenedor, que es el caso hoy.
 *
 * ⚠️ gtag.js NO entiende los objetos `{ event, ecommerce }` del dataLayer: ese
 * formato lo lee un contenedor de GTM, no el tag suelto. Sin el reenvío de
 * `ga4()` de acá abajo, todos los eventos se escriben en un array que nadie
 * consume — que es exactamente lo que pasaba antes de instalar el tag.
 */
import { CYBER, WHOLESALE_QTY, packCyberDeLinea } from '../config/pricing.js';

const GTM_ID = import.meta.env.VITE_GTM_ID || '';
const GA4_ID = 'G-04CJ1WQRSJ'; // espejado en el snippet de index.html
const PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID || '';
const DEV = import.meta.env.DEV;

/**
 * ¿Hay que hablarle a gtag directo?
 *
 * Solo si el tag está cargado Y no hay contenedor de GTM. Con GTM presente el
 * contenedor ya lee el dataLayer y dispara sus propias etiquetas de GA4:
 * reenviar además por gtag contaría cada compra dos veces.
 */
function usaGtagDirecto() {
  return !GTM_ID && typeof window !== 'undefined' && typeof window.gtag === 'function';
}

/**
 * Traduce un evento con forma de dataLayer al formato de gtag.
 *
 * En GA4 los parámetros de ecommerce (currency, value, items, transaction_id…)
 * van al mismo nivel que el resto, así que `ecommerce` se aplana. Las
 * `user_properties` no son parámetros de evento: se setean aparte.
 */
function ga4({ event, ecommerce, user_properties: userProps, ...rest }) {
  if (!event || !usaGtagDirecto()) return;
  try {
    if (userProps) window.gtag('set', 'user_properties', userProps);
    // gtag.js procesa el push del dataLayer en el acto y le estampa sus propias
    // claves `gtm.*` al MISMO objeto que estamos por reenviar. Sin este filtro
    // viajan como parámetros del evento y ensucian el informe.
    const propios = Object.fromEntries(
      Object.entries(rest).filter(([k]) => !k.startsWith('gtm.'))
    );
    window.gtag('event', event, { ...propios, ...(ecommerce || {}) });
  } catch (err) {
    // El tracking NUNCA puede romper el flujo de compra (ver pixel()).
    debug('gtag falló', err);
  }
}

/**
 * Único punto de salida hacia Google: escribe en el dataLayer (para GTM, si
 * algún día se prende) y reenvía a gtag. Todos los `track*` de este archivo
 * pasan por acá, así que el reenvío cubre el funnel completo sin tocar
 * ninguno de los llamadores.
 */
function pushDataLayer(event) {
  if (typeof window === 'undefined') return;
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(event);
  } catch (err) {
    // El tracking NUNCA puede romper el flujo de compra (ver pixel()).
    debug('dataLayer falló', err);
  }
  // El `{ ecommerce: null }` que precede a cada evento de ecommerce es un reset
  // de GTM: no lleva `event` y para gtag no significa nada.
  ga4(event);
}

/**
 * Meta Pixel. El try/catch es obligatorio: dentro del navegador embebido de
 * Instagram/Facebook, `fbevents.js` corre en un entorno con storage y cookies
 * restringidos y puede tirar una excepción sincrónica. Sin esta guarda, un
 * fallo de tracking aborta el checkout (era el bug de "No pudimos registrar tu
 * pedido" al entrar desde una publicidad de Instagram).
 */
function pixel(eventName, data = {}, options) {
  if (typeof window === 'undefined') return;
  if (typeof window.fbq !== 'function') return;
  try {
    if (options) {
      window.fbq('track', eventName, data, options);
    } else {
      window.fbq('track', eventName, data);
    }
  } catch (err) {
    debug('fbq track falló', err);
  }
}

/** Eventos NO estándar de Meta (los del configurador) → trackCustom. */
function pixelCustom(eventName, data = {}) {
  if (typeof window === 'undefined') return;
  if (typeof window.fbq !== 'function') return;
  try {
    window.fbq('trackCustom', eventName, data);
  } catch (err) {
    debug('fbq trackCustom falló', err);
  }
}

function debug(...args) {
  if (DEV) console.log('[analytics]', ...args);
}

/**
 * Nombre del producto tal como sale hacia Google y Meta.
 *
 * El nombre de una línea de personalizados lleva el nombre del ARCHIVO del
 * cliente ("Personalizado · 6 cm · Silueta · foto-de-mi-hijo-juan.jpg"): le sirve
 * a él en el carrito y a Mariano en la nota del pedido, pero es contenido del
 * cliente y puede ser PII. Hasta la spec 023 viajaba así en `add_to_cart`,
 * `begin_checkout` y `purchase`. Se corta ACÁ —el único punto de salida— y no en
 * la línea, que tiene que seguir diciendo qué archivo es cuál.
 *
 * Se decide por el prefijo del id y no por `type`: los ítems que se guardan para
 * el `purchase` al volver de Mercado Pago no siempre traen el tipo.
 */
export function nombreParaAnalytics(item) {
  const id = String(item?.id || '');
  if (!id.startsWith('custom:')) return item?.name;
  const [, tamano = '', corte = ''] = id.split(':');
  const cm = parseFloat(tamano);
  const tam = Number.isFinite(cm) ? `${cm} cm` : tamano;
  const cor = corte ? corte[0].toUpperCase() + corte.slice(1) : '';
  return ['Personalizado', tam, cor].filter(Boolean).join(' · ');
}

/**
 * Campos de una línea de EPICYBER (spec 036). Van en el ÍTEM y no en un evento
 * aparte: `add_to_cart`, `begin_checkout` y `purchase` siguen siendo uno solo, y
 * cada compra queda atribuida a su pack sin armar embudos a mano.
 *
 * `discount` es por unidad, como pide GA4: habitual menos lo que se cobró (en el
 * `purchase`, con la transferencia adentro).
 */
function camposCyber(i) {
  const pack = packCyberDeLinea(i.id);
  if (!pack) return {};
  return {
    promotion_id: CYBER.id,
    promotion_name: CYBER.nombre,
    item_variant: `x${pack.qty}`,
    item_category2: pack.qty < WHOLESALE_QTY ? 'pack_chico' : 'pack_mayorista',
    pack_units: pack.qty,
    discount: Math.max(0, (i.basePrice ?? i.price) - i.price)
  };
}

const toItems = (items) =>
  items.map((i) => ({
    item_id: i.id,
    item_name: nombreParaAnalytics(i),
    item_category: i.categoryLabel || i.category,
    price: i.price,
    quantity: i.quantity || 1,
    ...camposCyber(i)
  }));

const sum = (items) => items.reduce((acc, i) => acc + i.price * (i.quantity || 1), 0);

/**
 * `content_id` que Meta debe matchear con el catálogo: el SKU del catálogo si el
 * ítem lo tiene (`catalogSku`), si no el id interno. Ver src/config/metaCatalog.js.
 */
const contentId = (p) => p.catalogSku || p.id;

// ─── GA4 e-commerce events ────────────────────────────────────────────────────

export function trackViewItem(product) {
  const data = {
    event: 'view_item',
    ecommerce: {
      currency: 'ARS',
      value: product.price,
      items: toItems([{ ...product, quantity: 1 }])
    }
  };
  pushDataLayer({ ecommerce: null });
  pushDataLayer(data);
  pixel('ViewContent', {
    content_ids: [contentId(product)],
    content_name: nombreParaAnalytics(product),
    content_type: 'product',
    currency: 'ARS',
    value: product.price
  });
  debug('view_item', product.id);
}

export function trackSelectItem(product, listName = 'catalog') {
  pushDataLayer({ ecommerce: null });
  pushDataLayer({
    event: 'select_item',
    ecommerce: {
      item_list_name: listName,
      items: toItems([{ ...product, quantity: 1 }])
    }
  });
  debug('select_item', product.id);
}

/**
 * Impresión de una lista de productos (grilla de categoría, sugeridos, etc.).
 * Sin esto no se puede calcular la tasa vista-de-lista → click → carrito, que
 * es el primer escalón real del funnel.
 *
 * Se mandan hasta MAX_LIST_ITEMS: una categoría puede tener cientos de diseños
 * y GA4 rechaza los payloads grandes.
 */
const MAX_LIST_ITEMS = 30;

export function trackViewItemList(items, listName, listId) {
  if (!items?.length) return;
  const shown = items.slice(0, MAX_LIST_ITEMS);
  pushDataLayer({ ecommerce: null });
  pushDataLayer({
    event: 'view_item_list',
    ecommerce: {
      item_list_name: listName,
      item_list_id: listId || listName,
      items: toItems(shown.map((i) => ({ ...i, quantity: 1 })))
    }
  });
  debug('view_item_list', listName, shown.length, 'de', items.length);
}

/** Medio de pago elegido en el checkout (Mercado Pago o transferencia). */
export function trackAddPaymentInfo(items, paymentMethod, coupon) {
  pushDataLayer({ ecommerce: null });
  pushDataLayer({
    event: 'add_payment_info',
    ecommerce: {
      currency: 'ARS',
      value: sum(items),
      payment_type: paymentMethod,
      ...(coupon ? { coupon } : {}),
      items: toItems(items)
    }
  });
  debug('add_payment_info', paymentMethod);
}

// ─── EPICYBER WEEK (spec 036) ─────────────────────────────────────────────────

/** Un pack de la campaña como ítem de GA4, antes de que exista una línea de carrito. */
const itemDePack = (pack) => ({
  item_id: `epicyber-x${pack.qty}`,
  item_name: `Pack Cyber x${pack.qty}`,
  item_variant: `x${pack.qty}`,
  item_category2: pack.qty < WHOLESALE_QTY ? 'pack_chico' : 'pack_mayorista',
  pack_units: pack.qty,
  price: pack.price
});

/**
 * Se vieron ofertas de la campaña. Son los eventos recomendados de GA4 para esto:
 * los informes de promociones internas ya saben leerlos. `ubicacion` es la
 * superficie (`home_chicos`, `epicyber_mayoristas`…).
 */
export function trackViewPromotion({ ubicacion, packs = [] }) {
  pushDataLayer({ ecommerce: null });
  pushDataLayer({
    event: 'view_promotion',
    ecommerce: {
      promotion_id: CYBER.id,
      promotion_name: CYBER.nombre,
      creative_slot: ubicacion,
      items: packs.map(itemDePack)
    }
  });
  debug('view_promotion', ubicacion);
}

/** Eligió un pack de la campaña: en una card, en el selector o en un upsell. */
export function trackSelectPromotion({ ubicacion, pack }) {
  pushDataLayer({ ecommerce: null });
  pushDataLayer({
    event: 'select_promotion',
    ecommerce: {
      promotion_id: CYBER.id,
      promotion_name: CYBER.nombre,
      creative_slot: ubicacion,
      items: [itemDePack(pack)]
    }
  });
  debug('select_promotion', ubicacion, pack.qty);
}

// ─── Armador de packs ─────────────────────────────────────────────────────────

/** Entró al armador con un tamaño de pack elegido. */
export function trackPackBuilderStart(packSize) {
  pushDataLayer({ event: 'pack_builder_start', pack_size: packSize });
  pixelCustom('PackBuilderStart', { pack_size: packSize });
  debug('pack_builder_start', packSize);
}

/**
 * Pack completo y mandado al carrito. `units` son las calcos y `designs` los
 * diseños distintos: juntos dicen si el armador se usa para variedad o para
 * repetir el mismo diseño.
 */
export function trackPackCompleted({ packSize, units, designs, value }) {
  pushDataLayer({
    event: 'pack_completed',
    pack_size: packSize,
    pack_units: units,
    pack_designs: designs,
    value,
    currency: 'ARS'
  });
  pixelCustom('PackCompleted', { pack_size: packSize, units, value });
  debug('pack_completed', packSize, units, 'calcos /', designs, 'diseños');
}

/**
 * Cuánto avanzó el pack (spec 050): 25, 50 y 75 %, una vez cada uno. El 0 y el
 * 100 ya existen (`pack_builder_start` y `pack_completed`): repetirlos partiría
 * la serie en dos.
 */
export function trackPackProgress({ packSize, progress }) {
  pushDataLayer({ event: 'pack_progress', pack_size: packSize, progress });
  debug('pack_progress', packSize, progress);
}

// ─── Simulador y calco que se despega (spec 050) ──────────────────────────────
// Salen de una ELECCIÓN (una superficie, un material, un tamaño) o del primer
// gesto, nunca de cada movimiento. Sin nombre de archivo ni datos de la persona.

/** `accion`: 'superficie' o 'mover' (la primera vez en cada superficie). */
export function trackProductPreview({ accion, superficie, origen }) {
  pushDataLayer({ event: 'product_preview_interaction', preview_action: accion, surface: superficie, preview_origin: origen });
  debug('product_preview_interaction', accion, superficie, origen);
}

/** Miró un material en el comparador. Elegirlo para comprar es `personalized_material_selected`. */
export function trackMaterialPreview({ material, origen }) {
  pushDataLayer({ event: 'material_preview', material, preview_origin: origen });
  debug('material_preview', material, origen);
}

/** Cambió el tamaño DENTRO del simulador. */
export function trackProductSizeChange({ size, origen }) {
  pushDataLayer({ event: 'product_size_change', size, preview_origin: origen });
  debug('product_size_change', size, origen);
}

/** Despegó la punta en una ficha. `como`: 'arrastre' o 'toque'. Una vez por ficha. */
export function trackStickerPeel({ id, como }) {
  pushDataLayer({ event: 'sticker_peel_interaction', item_id: id, peel_mode: como });
  debug('sticker_peel_interaction', id, como);
}

// ─── A/B testing ──────────────────────────────────────────────────────────────

/**
 * Exposición a una variante de experimento (ver lib/experiments.js).
 *
 * Va por partida doble a propósito:
 *  - `experiment_view` como EVENTO, para contar exposiciones reales.
 *  - `user_properties.exp_{id}`, para poder segmentar CUALQUIER informe de GA4
 *    por variante (incluido `purchase`, que ocurre páginas después). Sin la
 *    propiedad de usuario habría que armar embudos a mano para cada test.
 *
 * Nunca lleva PII: el id de visitante de experiments.js es un random propio.
 */
export function trackExperimentView({ id, variant }) {
  pushDataLayer({
    event: 'experiment_view',
    experiment_id: id,
    experiment_variant: variant,
    user_properties: { [`exp_${id}`]: variant }
  });
  debug('experiment_view', id, '→', variant);
}

/** Click al botón de WhatsApp, con el contexto de dónde salió. */
export function trackWhatsappClick(context = 'floating') {
  pushDataLayer({ event: 'whatsapp_click', whatsapp_context: context });
  pixelCustom('WhatsappClick', { context });
  debug('whatsapp_click', context);
}

/** Envío calculado antes del checkout (ver components/ShippingInfo.jsx). */
export function trackShippingCalculated({ zone, cost }) {
  pushDataLayer({ event: 'shipping_calculated', shipping_zone: zone, shipping_cost: cost });
  debug('shipping_calculated', zone, cost);
}

/**
 * `listName` (opcional) atribuye el agregado a la superficie que lo produjo.
 *
 * Sin él, en GA4 un calco sumado desde el order bump del carrito lateral es
 * indistinguible de uno sumado desde la grilla: los dos son un `add_to_cart` de
 * la misma línea `sticker:{id}:{size}`. O sea, no habría forma de saber si el
 * bump sirve o si sólo está ocupando lugar en el drawer.
 *
 * Es el 3.er parámetro y tiene default a propósito: los seis llamadores que ya
 * existen en CartContext siguen andando sin tocarlos.
 */
export function trackAddToCart(product, quantity = 1, listName) {
  pushDataLayer({ ecommerce: null });
  pushDataLayer({
    event: 'add_to_cart',
    ecommerce: {
      currency: 'ARS',
      value: product.price * quantity,
      items: toItems([{ ...product, quantity }]).map((i) =>
        listName ? { ...i, item_list_name: listName } : i
      )
    }
  });
  pixel('AddToCart', {
    content_ids: [contentId(product)],
    content_name: nombreParaAnalytics(product),
    content_type: 'product',
    currency: 'ARS',
    value: product.price * quantity
  });
  debug('add_to_cart', product.id, 'x', quantity);
}

export function trackRemoveFromCart(item) {
  pushDataLayer({ ecommerce: null });
  pushDataLayer({
    event: 'remove_from_cart',
    ecommerce: {
      currency: 'ARS',
      value: item.price * item.quantity,
      items: toItems([item])
    }
  });
  debug('remove_from_cart', item.id);
}

export function trackViewCart(items) {
  pushDataLayer({ ecommerce: null });
  pushDataLayer({
    event: 'view_cart',
    ecommerce: { currency: 'ARS', value: sum(items), items: toItems(items) }
  });
  debug('view_cart', items.length, 'items');
}

export function trackBeginCheckout(items) {
  pushDataLayer({ ecommerce: null });
  pushDataLayer({
    event: 'begin_checkout',
    ecommerce: { currency: 'ARS', value: sum(items), items: toItems(items) }
  });
  pixel('InitiateCheckout', {
    contents: items.map((i) => ({ id: contentId(i), quantity: i.quantity })),
    content_type: 'product',
    currency: 'ARS',
    value: sum(items),
    num_items: items.reduce((a, i) => a + i.quantity, 0)
  });
  debug('begin_checkout', items.length, 'items');
}

export function trackAddShippingInfo(items, shippingTier) {
  pushDataLayer({ ecommerce: null });
  pushDataLayer({
    event: 'add_shipping_info',
    ecommerce: {
      currency: 'ARS',
      value: sum(items),
      shipping_tier: shippingTier,
      items: toItems(items)
    }
  });
  debug('add_shipping_info', shippingTier);
}

/**
 * @param {{ orderId: string, items: Array, total: number, shipping?: number,
 *           coupon?: string|null, paymentMethod?: string }} order
 *        `total` es lo que REALMENTE paga el cliente (ítems con descuento +
 *        envío), no el precio de lista. `paymentMethod` viaja como parámetro
 *        propio para poder separar en GA4 las ventas por transferencia —que se
 *        registran antes de recibir el comprobante— de las de Mercado Pago.
 */
export function trackPurchase({ orderId, items, total, shipping, coupon, paymentMethod }) {
  pushDataLayer({ ecommerce: null });
  pushDataLayer({
    event: 'purchase',
    payment_method: paymentMethod,
    ecommerce: {
      transaction_id: orderId,
      currency: 'ARS',
      value: total,
      shipping,
      ...(coupon ? { coupon } : {}),
      items: toItems(items)
    }
  });
  // eventID = mismo event_id que manda el webhook de MP por la API de
  // conversiones (netlify/functions/lib/metaCapi.js) → Meta deduplica y el
  // Purchase cuenta una sola vez aunque lleguen los dos.
  pixel(
    'Purchase',
    {
      contents: items.map((i) => ({ id: contentId(i), quantity: i.quantity })),
      content_type: 'product',
      currency: 'ARS',
      value: total,
      num_items: items.reduce((a, i) => a + i.quantity, 0)
    },
    { eventID: `purchase-${orderId}` }
  );
  debug('purchase', orderId, total);
}

export function trackSearch(query) {
  pushDataLayer({ event: 'search', search_term: query });
  pixel('Search', { search_string: query });
  debug('search', query);
}

/** Búsqueda que devolvió 0 resultados → mide la fuga de tráfico del estado vacío. */
export function trackSearchNoResults(term) {
  pushDataLayer({ event: 'search_no_results', search_term: term });
  pixel('Search', { search_string: term });
  debug('search_no_results', term);
}

/**
 * Cambio de orden en la grilla de categorías. Sirve para saber si al que llega
 * al catálogo le alcanza el orden por defecto o anda buscando otra cosa.
 */
export function trackOrdenCatalogo(orden) {
  pushDataLayer({ event: 'catalogo_orden', orden });
  debug('catalogo_orden', orden);
}

/**
 * `extra` (spec 026) lleva los parámetros del popup —`popup_variant`,
 * `popup_trigger`, `device_type`— y la propiedad de usuario `popup_converted`.
 * Es opcional a propósito: el formulario de contacto no lo pasa y su evento
 * sale exactamente igual que antes. `generate_lead` ES la conversión del popup:
 * no hay un `popup_conversion` aparte, que contaría dos veces la misma.
 */
export function trackLeadCapture(source = 'welcome_popup', extra = {}) {
  pushDataLayer({ event: 'generate_lead', lead_source: source, ...extra });
  pixel('Lead', { content_name: source });
  debug('generate_lead', source);
}

/**
 * El formulario de contacto falló (spec 012). `motivo` es 'validacion',
 * 'red' o 'servidor'.
 *
 * Va sin un solo dato del formulario: nombre, mail, teléfono y ciudad son PII
 * y el dataLayer es público — cualquier extensión del navegador lo lee.
 */
export function trackContactoFormError(motivo) {
  pushDataLayer({ event: 'contacto_form_error', motivo });
  debug('contacto_form_error', motivo);
}

/** Click a Instagram, con el contexto de dónde salió (espeja trackWhatsappClick). */
export function trackInstagramClick(contexto = 'contacto') {
  pushDataLayer({ event: 'instagram_click', instagram_context: contexto });
  debug('instagram_click', contexto);
}

// ─── Personalizados — funnel de la spec 023 ───────────────────────────────────
//
//   personalized_view → personalized_upload_start → personalized_upload_complete
//     → personalized_configuration_complete → add_to_cart → begin_checkout → purchase
//
// Reemplazan a `personalizado_inicio` / `_paso` / `_archivo_cargado` /
// `_precio_calculado` (hasta el 14/9/2026): el de archivo mandaba el NOMBRE del
// archivo a GA4 y a Meta, y el de precio leía un `material` que ya no existía y
// perdía el tamaño.
//
// ⚠️ NUNCA viaja el nombre, el link ni las instrucciones del cliente: solo la
// extensión y un rango de peso. Lo verifica `analyticsPersonalizados.test.js`.
//
// En Meta se conservan los nombres custom de antes (`PersonalizadoInicio`,
// `PersonalizadoArchivo`, `PersonalizadoPaso`, `PersonalizadoPrecio`), ahora sin
// PII: puede haber audiencias armadas sobre ellos (P-12). GA4 no tiene ese costo.

/** Peso del archivo en rangos: el número exacto no aporta y huella al archivo. */
export function rangoPeso(mb) {
  const n = Number(mb);
  if (!Number.isFinite(n) || n < 0) return 'desconocido';
  if (n < 1) return '<1MB';
  if (n < 5) return '1-5MB';
  return '5-10MB';
}

/** Entró a /personalizados (una vez por visita a la página). */
export function trackPersonalizedView() {
  pushDataLayer({ event: 'personalized_view' });
  pixelCustom('PersonalizadoInicio');
  debug('personalized_view');
}

/** Abrió el selector de archivos o soltó archivos. `origen`: hero / sticky / editorial / cta_final. */
export function trackPersonalizedUploadStart(origen = 'hero') {
  pushDataLayer({ event: 'personalized_upload_start', origen });
  debug('personalized_upload_start', origen);
}

/** Un archivo subido (o aceptado para mandar por WhatsApp si no hay subida configurada). */
export function trackPersonalizedUploadComplete({ ext, pesoMB } = {}) {
  const datos = { file_type: String(ext || 'desconocido'), file_size_range: rangoPeso(pesoMB) };
  pushDataLayer({ event: 'personalized_upload_complete', ...datos });
  pixelCustom('PersonalizadoArchivo', datos);
  debug('personalized_upload_complete', datos);
}

/** Un archivo que no entró o no subió. `reason`: formato / peso / lectura / red / duplicado / tope. */
export function trackPersonalizedUploadError(reason) {
  pushDataLayer({ event: 'personalized_upload_error', reason });
  debug('personalized_upload_error', reason);
}

/** Cambió de vista: original / calco / termo. */
export function trackPersonalizedPreview(view) {
  pushDataLayer({ event: 'personalized_preview', view });
  debug('personalized_preview', view);
}

export function trackPersonalizedSizeSelected(size) {
  pushDataLayer({ event: 'personalized_size_selected', size });
  pixelCustom('PersonalizadoPaso', { paso: 'tamano', valor: size });
  debug('personalized_size_selected', size);
}

export function trackPersonalizedQuantitySelected(quantity) {
  pushDataLayer({ event: 'personalized_quantity_selected', quantity });
  debug('personalized_quantity_selected', quantity);
}

/** Eligió material (enmienda 22/9/2026): vinilo-blanco / dtf-uv / vinilo-holografico. */
export function trackPersonalizedMaterialSelected(material) {
  pushDataLayer({ event: 'personalized_material_selected', material });
  debug('personalized_material_selected', material);
}

/** Primera vez que la tanda tiene diseño subido + tamaño (una vez por tanda). */
export function trackPersonalizedConfigurationComplete({ size, quantity, designs, value, material }) {
  pushDataLayer({ event: 'personalized_configuration_complete', size, quantity, designs, value, material });
  pixelCustom('PersonalizadoPrecio', { valor: value, tamano: size, cantidad: quantity });
  debug('personalized_configuration_complete', size, quantity, designs, value, material);
}

/**
 * Tocó "Agregar al carrito". Además de este, cada línea dispara su `add_to_cart`
 * estándar desde el CartContext (Meta necesita el `AddToCart` por producto).
 */
export function trackPersonalizedAddToCart({ size, designs, units, value, material, items = [] }) {
  pushDataLayer({ ecommerce: null });
  pushDataLayer({
    event: 'personalized_add_to_cart',
    size,
    designs,
    units,
    material,
    ecommerce: { currency: 'ARS', value, items: toItems(items) }
  });
  debug('personalized_add_to_cart', size, designs, units, value, material);
}

// ─── Fotos Polaroid (spec 019) ────────────────────────────────────────────────

/**
 * El cliente eligió el material de las Polaroid en la ficha.
 *
 * Contesta la única pregunta comercial que hoy no se puede contestar: qué
 * proporción elige imantadas, y si cambia por tamaño. El descuento por volumen
 * no necesita evento propio — se lee de la cantidad de los `add_to_cart` y los
 * `purchase` que ya existen.
 *
 * `material` es SIEMPRE el id interno ('comunes' / 'imantadas'), nunca el texto
 * que se ve en pantalla: el que lee el informe tiene que poder cruzarlo con la
 * regla de config/pricing.js que lo produce (mismo criterio que trackPromoUnlock).
 */
export function trackPolaroidMaterial(material, tamano) {
  pushDataLayer({ event: 'polaroid_material', material, tamano });
  debug('polaroid_material', material, tamano);
}

// ─── Home rediseñada (spec 014) ───────────────────────────────────────────────

/**
 * El autocomplete devolvió resultados mientras la persona tipeaba.
 *
 * Es distinto de `search`, que es el submit: acá se mide la búsqueda que
 * NUNCA se envía porque la sugerencia ya resolvió la intención. Sin este
 * evento, todo el tráfico que entra por el autocomplete aparece en GA4 como si
 * hubiera llegado a la categoría por navegación.
 */
export function trackSearchResultsView(term, resultsCount, origen = 'home', resultsDesigns = 0) {
  pushDataLayer({
    event: 'search_results_view',
    search_term: term,
    // `results_count` sigue contando CATEGORÍAS, para poder comparar con lo de
    // antes de la spec 048; los diseños sugeridos van aparte.
    results_count: resultsCount,
    results_designs: resultsDesigns,
    origen
  });
  debug('search_results_view', term, resultsCount, resultsDesigns, origen);
}

/**
 * Click en una card de categoría. `position` es 1-based y sirve para saber si
 * la grilla se mira entera o sólo las dos primeras filas.
 */
export function trackCategoryClick(categoryName, position) {
  pushDataLayer({ event: 'category_click', category_name: categoryName, position });
  debug('category_click', categoryName, position);
}

/** Entrada al camino de personalizados, con el lugar de la página de donde salió. */
export function trackCustomStickerClick(origen = 'home') {
  pushDataLayer({ event: 'custom_sticker_click', origen });
  pixelCustom('CustomStickerClick', { origen });
  debug('custom_sticker_click', origen);
}

/**
 * Una calco del hero quedó pegada en el termo (spec 028, ampliación A).
 * `metodo`: 'arrastre' | 'clic' | 'toque'. `pegadas`: cuántas hay en el termo
 * después de esta (el juego de la ampliación C premia al llegar a 4).
 * `diseno`: el producto ('argentina-30'), para saber qué diseños pega la gente
 * (ampliación D). Solo GA4: no es un paso del embudo y en el Píxel ensuciaría
 * las audiencias.
 * Moverla dentro del termo NO cuenta: el que llama solo lo manda cuando la
 * calco pasa de suelta a pegada.
 */
export function trackHeroStickerStick({ slot, metodo, pegadas, diseno }) {
  pushDataLayer({ event: 'hero_sticker_stick', slot, metodo, pegadas, diseno });
  debug('hero_sticker_stick', slot, metodo, pegadas, diseno);
}

/** Entrada al camino mayorista / negocio (el de mayor ticket). */
export function trackWholesaleClick(origen = 'home') {
  pushDataLayer({ event: 'wholesale_click', origen });
  pixelCustom('WholesaleClick', { origen });
  debug('wholesale_click', origen);
}

/**
 * Click en un CTA de un hero de negocio (spec 031). `pagina` dice qué hero
 * ('negocio' hoy; 'home_b2b' con la Fase 3) y `cta` cuál de los botones
 * ('cotizar' / 'whatsapp'). Sirve para leer si el hero empuja a comprar o a
 * preguntar. El de WhatsApp manda ADEMÁS su `whatsapp_click` de siempre:
 * son preguntas distintas (qué hero funciona vs. de dónde vienen las consultas).
 */
export function trackHeroCta({ pagina, cta }) {
  pushDataLayer({ event: 'hero_cta_click', pagina, cta });
  debug('hero_cta_click', pagina, cta);
}

/**
 * El selector del hero del Home (spec 031, enmienda E-1). `paso` 'tipo' es la
 * primera elección (`opcion`: 'menor' / 'mayor'); `paso` 'destino', el botón
 * que se tocó después ('tienda', 'personalizados', 'negocio', 'mayorista').
 * Con los dos se lee qué parte del tráfico del Home viene a comprar por mayor.
 */
export function trackSelectorCompra({ paso, opcion }) {
  pushDataLayer({ event: 'selector_compra', paso, opcion });
  debug('selector_compra', paso, opcion);
}

/**
 * El botón Cotizar (spec 031, enmienda E-1): `via` 'abrir' al desplegarlo y
 * 'whatsapp' / 'formulario' al elegir salida. `origen` dice qué botón
 * ('header', 'menu', 'negocio_hero', 'negocio_cta_final'). El lead en sí lo
 * cuenta `generate_lead` cuando el formulario se envía, con `motivo: 'cotizar'`.
 */
export function trackCotizar({ origen, via }) {
  pushDataLayer({ event: 'cotizar_click', origen, via });
  debug('cotizar_click', origen, via);
}

/**
 * El menú principal (spec 033): `accion` 'abrir' al desplegar un grupo y
 * 'click' al elegir cualquier opción (`destino` = la ruta; vacío al abrir).
 * `grupo`: 'mayorista' / 'minorista' / 'otros', o 'raiz' para Home y
 * Contacto. `vista`: 'desktop' / 'mobile'. Abrir sin un click después dice
 * que el grupo no tiene lo que se buscaba.
 * Solo GA4: no es una señal de compra y en Meta ensuciaría las audiencias.
 */
export function trackMenu({ accion, grupo, destino = '', vista }) {
  pushDataLayer({ event: 'menu_nav', accion, grupo, destino, vista });
  debug('menu_nav', accion, grupo, destino, vista);
}

/**
 * El carrito cruzó un umbral y desbloqueó un beneficio.
 *
 * ⚠️ `promo` es SIEMPRE el nombre del beneficio real ('envio_gratis' /
 * 'nxm_3x2' / 'nxm_2x1'), nunca un texto de marketing: el que lee el informe
 * tiene que poder cruzarlo con la regla de `config/pricing.js` que lo produce.
 * 'transferencia_10' (10 % desde 10 calcos) dejó de dispararse el 26/9/2026:
 * con la spec 027 el % por transferencia no tiene umbral que desbloquear.
 */
export function trackPromoUnlock(promo, umbral) {
  pushDataLayer({ event: 'promo_unlock', promo, umbral });
  debug('promo_unlock', promo, umbral);
}

/**
 * ─── Ventana del cupón de bienvenida (spec 017) ───────────────────────────────
 *
 * Los tres eventos son de la MISMA ventana de 10 minutos y hay que leerlos
 * juntos: `cupon_emitido` es el denominador, `cupon_vencido` mide cuánta gente
 * la pierde, y `cupon_aplicado_en_promo` mide lo que cuesta la acumulación que
 * se habilitó en la spec 017 (el cupón corriendo ENCIMA del 3x2 / 2x1).
 *
 * ⚠️ Sin `email` ni ningún dato del lead: el dataLayer es público y cualquier
 * extensión del navegador lo lee (mismo criterio que trackContactoFormError).
 */
export function trackCuponEmitido(code, ventanaMs) {
  pushDataLayer({ event: 'cupon_emitido', cupon: code, ventana_ms: ventanaMs });
  debug('cupon_emitido', code, ventanaMs);
}

/**
 * La ventana se cerró con el cupón sin usar. `donde` dice en qué pantalla lo
 * perdió: 'popup' es alguien que nunca avanzó, 'checkout' es alguien que estaba
 * comprando y se le venció encima — que es el caso caro y el que hay que mirar.
 */
export function trackCuponVencido(code, donde = 'checkout') {
  pushDataLayer({ event: 'cupon_vencido', cupon: code, donde });
  debug('cupon_vencido', code, donde);
}

/** Se usó el cupón con una promo N x M corriendo: es el costo de acumular. */
export function trackCuponAplicadoEnPromo(code, promo) {
  pushDataLayer({ event: 'cupon_aplicado_en_promo', cupon: code, promo });
  debug('cupon_aplicado_en_promo', code, promo);
}

/**
 * ─── Popup de bienvenida — funnel de la spec 026 ──────────────────────────────
 *
 *   popup_view → popup_email_submit → generate_lead → popup_interest_selected /
 *   popup_cta_click → add_to_cart → begin_checkout → purchase
 *
 * `popup_email_submit` es el INTENTO (mail con formato válido, antes de que
 * responda el servidor) y `generate_lead` el éxito: la resta son los envíos que
 * fallaron. `popup_close` solo cuenta cierres de verdad; navegar desde el paso 2
 * no es cerrar, es el CTA funcionando.
 *
 * Las propiedades de usuario `popup_exposed` / `popup_converted` dejan
 * segmentar `add_to_cart`, `begin_checkout` y `purchase` —que pasan páginas
 * después— sin armar embudos a mano. Hay que registrarlas en GA4 como
 * dimensiones de usuario para poder usarlas en informes.
 *
 * ⚠️ Sin PII: ni el mail ni nada del lead. `page_path` es solo la ruta, sin
 * query (un `?email=` de algún link externo terminaría en GA4).
 */
export function trackPopupView({ variante, disparador, dispositivo, visitante, pagina }) {
  pushDataLayer({
    event: 'popup_view',
    popup_variant: variante,
    popup_trigger: disparador,
    page_path: pagina,
    device_type: dispositivo,
    new_vs_returning: visitante,
    user_properties: { popup_exposed: 'true' }
  });
  debug('popup_view', disparador, variante);
}

/** `paso`: 'capture' · 'success'. `metodo`: 'x' · 'esc' · 'overlay' · 'navigation' (atrás del navegador). */
export function trackPopupClose({ variante, paso, metodo }) {
  pushDataLayer({ event: 'popup_close', popup_variant: variante, popup_step: paso, close_method: metodo });
  debug('popup_close', paso, metodo);
}

export function trackPopupEmailSubmit({ variante, tipoDescuento, dispositivo, pagina }) {
  pushDataLayer({
    event: 'popup_email_submit',
    popup_variant: variante,
    discount_type: tipoDescuento,
    page_path: pagina,
    device_type: dispositivo
  });
  debug('popup_email_submit', variante);
}

export function trackPopupInterestSelected({ variante, interes, destino }) {
  pushDataLayer({
    event: 'popup_interest_selected',
    popup_variant: variante,
    interest: interes,
    destination: destino
  });
  debug('popup_interest_selected', interes, destino);
}

/** `destino`: 'catalog' ("Elegir mis calcos") · 'checkout' ("ir a pagar"). */
export function trackPopupCtaClick({ variante, destino }) {
  pushDataLayer({ event: 'popup_cta_click', popup_variant: variante, destination: destino });
  debug('popup_cta_click', destino);
}

/**
 * Re-setea las propiedades de usuario del popup en cada carga, sin evento.
 * `ga4()` solo las manda pegadas a un evento; esta es la excepción, para que
 * TODOS los hits de la sesión (también el `purchase`) salgan marcados.
 */
export function setPopupUserProperties({ exposed, converted }) {
  const props = {};
  if (exposed) props.popup_exposed = 'true';
  if (converted) props.popup_converted = 'true';
  if (!Object.keys(props).length || typeof window === 'undefined') return;
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ user_properties: props });
  } catch (err) {
    debug('dataLayer falló', err);
  }
  if (!usaGtagDirecto()) return;
  try {
    window.gtag('set', 'user_properties', props);
  } catch (err) {
    debug('gtag falló', err);
  }
}

/**
 * Se abrió "Ver condiciones" de la garantía, arriba del botón de pagar (spec
 * 021). `tipo` es la garantía que le tocaba a ese carrito: `devolucion` ·
 * `mixto` · `falla` (ver lib/garantia.js). Leído contra `begin_checkout`, dice
 * si "¿y si no me gusta?" es una duda real en el momento de pagar.
 * Solo el tipo: nada del carrito ni del comprador.
 */
export function trackGarantiaCondiciones(tipo) {
  pushDataLayer({ event: 'garantia_condiciones_ver', tipo });
  debug('garantia_condiciones_ver', tipo);
}

/** Interacción con prueba social (testimonio o foto de UGC). */
export function trackTestimonialInteraction(nombre, accion = 'click') {
  pushDataLayer({ event: 'testimonial_interaction', testimonial: nombre, accion });
  debug('testimonial_interaction', nombre, accion);
}

// ─── Escalera de packs (spec 047) ─────────────────────────────────────────────

/**
 * Se tocó el CTA de una tarjeta de pack (Home o hero). GA4 `select_promotion`:
 * `promotion_id` es `pack_x{desde}`, `creative_slot` dice dónde estaba la
 * tarjeta (`home_packs` / `hero`).
 */
export function trackPackElegido({ id, nombre, origen }) {
  pushDataLayer({ ecommerce: null });
  pushDataLayer({
    event: 'select_promotion',
    ecommerce: { promotion_id: id, promotion_name: nombre, creative_slot: origen }
  });
  debug('select_promotion', id, origen);
}

/**
 * Una vez por sesión y origen: si cada render del drawer contara, la serie
 * diría cuántas veces se abrió el carrito y no cuántas personas se toparon
 * con el mínimo. Sin storage (Instagram), en memoria.
 */
const minimoReportado = new Set();
function primeraVezEnSesion(clave) {
  try {
    const k = `epicalcos.evento.${clave}`;
    if (sessionStorage.getItem(k)) return false;
    sessionStorage.setItem(k, '1');
    return true;
  } catch {
    if (minimoReportado.has(clave)) return false;
    minimoReportado.add(clave);
    return true;
  }
}

/** El botón de pagar quedó deshabilitado por el mínimo (`drawer` / `carrito` / `checkout`). */
export function trackMinimoBloqueado({ calcos, faltan, origen }) {
  if (!primeraVezEnSesion(`minimo_bloqueado.${origen}`)) return;
  pushDataLayer({ event: 'minimo_bloqueado', calcos, faltan, origen });
  debug('minimo_bloqueado', calcos, faltan, origen);
}

/** El carrito se completó solo con calcos sorpresa (el tope del pack). */
export function trackRelleno({ calcos, pack, relleno }) {
  // Una vez por sesión y pack: el carrito re-cotiza en cada render y cada
  // cambio de cantidad, y sin esto un mismo relleno se contaría decenas de veces.
  if (!primeraVezEnSesion(`relleno_pack.${pack}`)) return;
  pushDataLayer({ event: 'relleno_pack', calcos, pack, relleno });
  debug('relleno_pack', calcos, pack, relleno);
}

/** Tocó "¿Preferís elegirlas?" en el aviso de las calcos sorpresa. */
export function trackRellenoElegido({ pack, relleno }) {
  pushDataLayer({ event: 'relleno_elegido', pack, relleno });
  debug('relleno_elegido', pack, relleno);
}

/** Tocó "Ver todas las preguntas" en la FAQ. */
export function trackFaqVerTodas() {
  pushDataLayer({ event: 'faq_ver_todas' });
  debug('faq_ver_todas');
}

export const analyticsConfig = { GTM_ID, GA4_ID, PIXEL_ID };
