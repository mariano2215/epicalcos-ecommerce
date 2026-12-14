/**
 * Reglas comerciales de EPICALCOS — un solo lugar para editar precios y descuentos.
 */
import { formatPrice } from '../lib/formato.js';

/**
 * ─── ESCALERA DE PACKS (spec 047, 14/12/2026) ─────────────────────────────────
 *
 * El precio de CADA calco lo decide cuántas calcos lleva el carrito ENTERO,
 * combinando catálogo y diseños propios. No hay calcos sueltas: el mínimo es
 * el primer escalón (10). Los "packs" del Home son metas, no productos: abren el
 * armador con una cantidad, pero lo que se cobra lo decide esta tabla.
 *
 * Unitarios ENTEROS a propósito: 25 × $1.196 = $29.900 exactos. Con un % sobre
 * un precio por tamaño el total del pack daba centavos (mismo motivo por el que
 * existieron `pack:cyber` y `pack:mayorista100`).
 *
 * TOPE (P-1 = B, el "pedís 240, te llevás 250" de la spec 032): si el pack
 * siguiente cuesta lo mismo o menos que lo que suma el carrito, se cobra ESE
 * pack y se completa con calcos sorpresa (línea derivada `relleno:{tamano}`).
 * Sin tope, 24 calcos ($40.560) costaban más que 25 ($29.900) y 46 viajaban
 * gratis al país mientras que 50 no. Con el tope, agregar una calco NUNCA baja
 * el total: `escalera.test.js` lo verifica de 1 a 1.000.
 *
 * 4 y 6 cm valen lo mismo; el 9 cm salió de la web (P-2: se pide por WhatsApp).
 *
 * ⚠️ ESPEJO OBLIGATORIO: `ESCALERA` (desde/unitario), `MINIMO_CALCOS`,
 * `TRANSFER_MIN_SUBTOTAL`, `RECARGO_TORNASOLADO_POR_CALCO`, `calcosPorUnidad`,
 * `recargoPorCalco`, `tamanoDeLinea`, `cotizarCalcos` y `tamanoRelleno` están
 * escritos otra vez en netlify/functions/lib/pricing.js. Un escalón distinto de
 * un lado rechaza el checkout con `price_mismatch`. Lo verifica
 * `src/lib/escalera.test.js` para cada cantidad de 1 a 1.000.
 */
export const ESCALERA = [
  { desde: 10, unitario: 1690, id: 'inicial', nombre: 'Pack Inicial', enTarjetas: true,
    para: 'Para probar y regalar' },
  { desde: 25, unitario: 1196, id: 'termo', nombre: 'Pack Termo / Regalo', enTarjetas: true,
    para: 'Para llenar el termo y la notebook' },
  { desde: 50, unitario: 858, id: 'epico', nombre: 'Pack Épico', enTarjetas: true, destacado: true,
    para: 'Para fanáticos y para compartir' },
  { desde: 100, unitario: 559, id: 'mayorista', nombre: 'Pack Mayorista / Marca', enTarjetas: true,
    para: 'Para tu marca, tu local o reventa' },
  { desde: 250, unitario: 450, id: 'negocio-pro', nombre: 'Pack Negocio Pro', enTarjetas: true,
    para: 'Para eventos y negocios' },
  // P-7 = B: sin estos dos, 1.000 calcos subían de $370.999 (spec 032) a $450.000.
  { desde: 500, unitario: 424, id: 'x500', nombre: 'Pack x500' },
  { desde: 1000, unitario: 371, id: 'x1000', nombre: 'Pack x1.000' }
];

/** El pedido mínimo, en calcos (catálogo + propias). Sale de la escalera, no se escribe aparte. */
export const MINIMO_CALCOS = ESCALERA[0].desde;

/** Los packs que se muestran como tarjetas (Home, armador). */
export const PACKS_TARJETAS = ESCALERA.filter((e) => e.enTarjetas);

/**
 * El 10 % por transferencia corre desde este monto en productos, a precio de
 * vidriera (P-3 = A). Es el total del Pack Termo: el Pack Inicial no lo tiene.
 * ⚠️ ESPEJO: TRANSFER_MIN_SUBTOTAL en netlify/functions/lib/pricing.js.
 */
export const TRANSFER_MIN_SUBTOTAL = 29900;

/**
 * Tornasolado (Vinilo Holográfico): + $200 por calco, y solo con 100 calcos o
 * más en el pedido (P-8). Reemplaza al recargo fijo de $20.000 por pack, que
 * viajaba en su propia línea `fixed:material-holografico`.
 * ⚠️ ESPEJO en netlify/functions/lib/pricing.js.
 */
export const RECARGO_TORNASOLADO_POR_CALCO = 200;
export const TORNASOLADO_MINIMO_CALCOS = 100;

/** Tamaños que se venden en la web (P-2). El 9 cm se cotiza por WhatsApp. */
export const TAMANOS_ESCALERA = ['4cm', '6cm'];

const MATERIAL_TORNASOLADO = 'vinilo-holografico';
// Calcos de las líneas de pack de 100 que pueden seguir en un carrito guardado
// (Promo Negocio y promo x100, retiradas por esta spec).
const CALCOS_PACK_100 = 100;

/**
 * Cuántas calcos trae UNA unidad de esa línea. 0 = no es una línea de calcos
 * (Polaroid, tatuajes, digitales) y no la toca la escalera.
 *
 * Las líneas viejas (`pack:`, `negocio:`, `volumen:`) ya no las crea ninguna
 * pantalla, pero pueden estar en un carrito guardado: se cobran por escalera
 * en vez de borrarlas, porque su detalle de diseños viaja en `comments` y
 * borrarlas le vaciaría el carrito a alguien que ya eligió 100 diseños.
 */
export function calcosPorUnidad(lineId) {
  const parts = String(lineId || '').split(':');
  switch (parts[0]) {
    case 'sticker':
    case 'custom':
    case 'relleno':
      return 1;
    case 'pack':
      if (parts[1] === 'cyber') return Number(parts[3]) || 0;
      if (parts[1] === 'mayorista100') return CALCOS_PACK_100;
      return parts[1] === 'mayorista' || parts[1] === 'personalizados' ? 1 : 0;
    case 'negocio':
      return CALCOS_PACK_100;
    case 'volumen':
      return Number(parts[3]) || 0;
    default:
      return 0;
  }
}

/** Cuántas calcos trae la línea entera (`{ id, quantity }`). */
export function calcosDeLinea(linea) {
  const q = Math.max(0, Number(linea?.quantity) || 0);
  return calcosPorUnidad(linea?.id) * q;
}

/** Recargo por calco de la línea: el tornasolado, o 0. */
export function recargoPorCalco(lineId) {
  const parts = String(lineId || '').split(':');
  const esTornasolado =
    (parts[0] === 'custom' && parts.length >= 5 && parts[3] === MATERIAL_TORNASOLADO) ||
    (parts[0] === 'negocio' && parts[1] === MATERIAL_TORNASOLADO) ||
    (parts[0] === 'volumen' && parts[2] === MATERIAL_TORNASOLADO);
  return esTornasolado ? RECARGO_TORNASOLADO_POR_CALCO : 0;
}

/** El tamaño de las calcos de la línea, o null si no es una línea de calcos. */
export function tamanoDeLinea(lineId) {
  const parts = String(lineId || '').split(':');
  switch (parts[0]) {
    case 'sticker':
    case 'pack':
      return parts[2] || null;
    case 'custom':
    case 'relleno':
    case 'volumen':
      return parts[1] || null;
    case 'negocio':
      // `negocio:vinilo-holografico:{tamano}:{ts}` lleva el tamaño; las otras
      // dos formas eran siempre de 6 cm.
      return parts.length >= 4 ? parts[2] : '6cm';
    default:
      return null;
  }
}

/**
 * Cotiza un carrito de `calcos` calcos (sin contar el relleno).
 *
 * Con 1 a 9 devuelve el unitario del Pack Inicial y `faltanMinimo > 0`: la
 * pantalla puede mostrar un precio, pero el pedido no se puede pagar.
 *
 * @returns {{ calcos: number, cobradas: number, relleno: number,
 *   escalon: object, unitario: number, total: number, faltanMinimo: number }}
 */
export function cotizarCalcos(calcos) {
  const n = Math.max(0, Math.floor(Number(calcos) || 0));
  let i = 0;
  while (i + 1 < ESCALERA.length && ESCALERA[i + 1].desde <= n) i++;
  let escalon = ESCALERA[i];
  let cobradas = n;
  let total = n * escalon.unitario;
  const siguiente = ESCALERA[i + 1];
  if (n >= MINIMO_CALCOS && siguiente && siguiente.desde * siguiente.unitario <= total) {
    escalon = siguiente;
    cobradas = siguiente.desde;
    total = siguiente.desde * siguiente.unitario;
  }
  return {
    calcos: n,
    cobradas,
    relleno: cobradas - n,
    escalon,
    unitario: escalon.unitario,
    total,
    faltanMinimo: n > 0 && n < MINIMO_CALCOS ? MINIMO_CALCOS - n : 0
  };
}

/**
 * El tamaño de las calcos sorpresa: el que más calcos tiene en el carrito;
 * empate (o ninguno reconocible) → 6 cm. Se ignora la propia línea de relleno.
 */
export function tamanoRelleno(items = []) {
  const cuenta = {};
  for (const linea of items || []) {
    const id = String(linea?.id || '');
    if (id.startsWith('relleno:')) continue;
    const tam = tamanoDeLinea(id);
    if (!TAMANOS_ESCALERA.includes(tam)) continue;
    cuenta[tam] = (cuenta[tam] || 0) + calcosDeLinea(linea);
  }
  const c4 = cuenta['4cm'] || 0;
  const c6 = cuenta['6cm'] || 0;
  return c4 > c6 ? '4cm' : '6cm';
}

/** Precio de UNA unidad de una línea de calcos con ese unitario de escalón. */
export function precioCalcoLinea(lineId, unitario) {
  return calcosPorUnidad(lineId) * (unitario + recargoPorCalco(lineId));
}

/**
 * Solo frontend (no es espejo): el próximo escalón que se desbloquea sumando
 * calcos, y cuántas faltan. Con el tope el desbloqueo llega ANTES del `desde`
 * del pack (con 36 calcos ya se cobra el x50), así que se busca el primer
 * carrito que cambia de escalón en vez de restar contra `desde`.
 * @returns {null | { escalon: object, faltan: number }}
 */
export function proximoEscalon(calcos) {
  const n = Math.max(0, Math.floor(Number(calcos) || 0));
  if (n < MINIMO_CALCOS) return { escalon: ESCALERA[0], faltan: MINIMO_CALCOS - n };
  const actual = cotizarCalcos(n).escalon;
  const idx = ESCALERA.indexOf(actual);
  if (idx === ESCALERA.length - 1) return null;
  for (let k = n + 1; k <= ESCALERA[idx + 1].desde; k++) {
    const e = cotizarCalcos(k).escalon;
    if (e !== actual) return { escalon: e, faltan: k - n };
  }
  return null;
}

/** % de ahorro por calco contra el Pack Inicial (P-5 = B: nunca contra un precio que no se cobra). */
export function ahorroVsInicial(unitario) {
  return Math.round((1 - unitario / ESCALERA[0].unitario) * 100);
}

/** El ahorro más alto entre los packs de las tarjetas: el "hasta X %" del título. */
export const AHORRO_MAXIMO_TARJETAS = Math.max(...PACKS_TARJETAS.map((p) => ahorroVsInicial(p.unitario)));

/**
 * Tamaños disponibles por calco. `price` es el unitario del Pack Inicial en los
 * dos: es lo que se ve con el carrito vacío. El precio real lo decide el
 * carrito (`cotizarCalcos`). Antes: 4 cm $1.600 · 6 cm $2.100 · 9 cm $2.650.
 */
export const SIZES = [
  { id: '4cm', label: '4 cm', price: ESCALERA[0].unitario },
  { id: '6cm', label: '6 cm', price: ESCALERA[0].unitario }
];

export const DEFAULT_SIZE = '6cm';

/**
 * Descuento por transferencia bancaria: 10 % a TODO producto del pedido
 * —calcos, Polaroid, tatuajes, imprimibles—, cuando los productos suman
 * `TRANSFER_MIN_SUBTOTAL` ($29.900) o más a precio de vidriera (spec 047: antes
 * corría desde 1 unidad). No toca el envío. Pagando con Mercado Pago el precio
 * es siempre el de vidriera.
 *
 * Historia: hasta el 26/9/2026 era un 10 % "por volumen" (solo calcos de
 * catálogo y desde 10, BULK_THRESHOLD); la spec 027 lo llevó a 15 % a todo
 * producto, la 029 a 20 % (1/10/2026) y el 5/10/2026 Mariano lo bajó a 10 %
 * ("pagando con transferencia tenés un 10 % de descuento en todos los
 * pedidos"), el mismo día que aprobó la escala por volumen de la spec 032.
 * Sigue alcanzando a todo producto y desde 1 unidad: lo único que cambió es el
 * número. Todo texto del sitio sale de acá (`TRANSFER_PCT`, `TRANSFER_OFF`): no
 * se escribe el % a mano en ningún lado, para que no vuelva a pasar lo del 10 %
 * desparramado en 16 archivos — gracias a eso, cada cambio fue este número.
 *
 * ⚠️ ESPEJO OBLIGATORIO: TRANSFER_DISCOUNT en netlify/functions/lib/pricing.js.
 */
export const TRANSFER_DISCOUNT = 0.1;
export const TRANSFER_PAYMENT_METHOD = 'transferencia';
/** El % para mostrar: `10`. */
export const TRANSFER_PCT = Math.round(TRANSFER_DISCOUNT * 100);
/** La condición del 10 % en palabras: "desde $ 29.900". Se lee de acá, nunca se escribe a mano. */
export const TRANSFER_DESDE = `desde ${formatPrice(TRANSFER_MIN_SUBTOTAL)}`;
/**
 * El beneficio en una frase corta, con TODA la condición adentro: el medio de
 * pago y, desde la spec 047, el monto mínimo (nunca "10% off" a secas).
 */
export const TRANSFER_OFF = `${TRANSFER_PCT}% OFF pagando por transferencia ${TRANSFER_DESDE}`;

/**
 * Cupones de descuento sobre calcos sueltos (type === 'sticker'). Un cupón de %
 * es ACUMULABLE con el descuento por transferencia: los descuentos se SUMAN (ej.
 * transferencia 10 % + EPICA10 10 % = 20 % off), con un tope de seguridad
 * (MAX_STICKER_DISCOUNT).
 *
 * Un cupón con `bundle` NO es de %: aplica un "N x M" (cada `buy` unidades
 * elegibles, las `buy - pay` más baratas gratis) sobre calcos de catálogo +
 * personalizados, y NO es acumulable con NINGÚN %: mientras esté aplicado no
 * corren ni el % por transferencia ni otro cupón.
 *
 * `exclusivo: true` = un cupón de % que NO se acumula con nada, igual que un
 * bundle: mientras esté aplicado no corren el % por transferencia (en ninguna
 * línea), el % de una promo por categoría ni la agrupación N x M de una
 * promo por fecha. Su % es el descuento final y no depende del medio de pago
 * ni de la cantidad.
 *
 * POR QUÉ ES UN FLAG Y NO UN TOPE MÁS BAJO: el tope (MAX_STICKER_DISCOUNT) es
 * una red de seguridad, no una regla de negocio. Usarlo para "que no pase de
 * 50" haría que el descuento real cambie según cómo pague el cliente — y lo
 * que se prometió por privado es 50 %, siempre.
 *
 * `incluyeCustom: true` = el % también alcanza a los personalizados sueltos
 * (líneas `custom`), que fuera de una promo N x M no participan de ningún
 * cupón. Es opt-in por cupón para no cambiarle el precio a EPICA10.
 *
 * `hidden: true` = el código NO se nombra en ninguna pantalla del sitio (ni
 * banners, ni carrito, ni checkout). LOS DOS CUPONES VIVOS SON OCULTOS:
 * EPICA10 se entrega a quien deja su mail en el popup de bienvenida (se lo
 * muestra el popup y se autocompleta en el checkout), y EPI50 lo manda Mariano
 * a mano por privado. El sitio los acepta igual si el cliente los escribe:
 * "oculto" es no publicitarlo, no un secreto criptográfico (viaja en el bundle
 * JS). De ahí que EPI50 tenga interruptor: ver `activa`.
 *
 * `endsAt` = fecha de vencimiento (hora Argentina, inclusive). Pasado ese
 * instante el cupón deja de existir para todo el sitio: no se aplica en el
 * carrito ni en el checkout (que responde "no existe o venció") y el servidor
 * tampoco lo acepta. Sin `endsAt`, no vence nunca.
 *
 * `activa: false` = interruptor manual, aparte del vencimiento. Existe para los
 * cupones SIN fecha: un 50 % reutilizable que se filtra no se apaga solo. Vive
 * dentro de `isCouponActive()` —el único filtro por el que pasan `findCoupon` y
 * `couponBundle`— justo para que apagarlo sea UNA línea de cada lado y el cupón
 * desaparezca a la vez del carrito, del checkout y del servidor.
 *
 * EMOJI50 (2x1 por mensaje privado) venció el 4/8/2026 y se sacó de acá: era
 * una entrada muerta. El MOTOR de bundles sigue intacto — para prender otro
 * alcanza con agregar `bundle: { buy, pay }` acá y en COUPON_BUNDLES del server.
 *
 * ⚠️ ESPEJO OBLIGATORIO en netlify/functions/lib/pricing.js (COUPONS,
 * COUPON_BUNDLES y COUPON_ENDS_MS). Si agregás, vencés o cambiás un cupón acá
 * —incluidos `discount`, `exclusivo`, `incluyeCustom` y `activa`— cambialo
 * TAMBIÉN allá o el checkout se rechaza con `price_mismatch`. El test
 * `promoPricing.test.js` compara las dos tablas campo por campo.
 */
export const COUPONS = {
  EPICA10: { discount: 0.10, label: 'Bienvenida 10% OFF', hidden: true },
  /**
   * 50 % off por menor, para mandar POR PRIVADO (spec 009). Alcanza calcos de
   * catálogo y personalizados sueltos; los packs, negocio, fijos y digitales
   * quedan afuera solos, porque no participan de ningún % (ver `lineBase` del
   * servidor).
   *
   * ⚠️ Baja el subtotal, así que ALEJA del envío gratis: con 50 % off hace
   * falta el DOBLE de precio de lista para cruzar el umbral de la zona
   * ($70.000 en Rosario, $100.000 en el resto del país). Es correcto según la
   * regla de envíos y está aceptado en specs/009-cupon-epi50 §9.1 — no se
   * arregla regalando el envío (hay precedente de lo que costó ese atajo, más
   * abajo en este mismo archivo).
   */
  EPI50: {
    discount: 0.50,
    label: '50% OFF',
    hidden: true,
    exclusivo: true,
    incluyeCustom: true,
    activa: true
  }
};
export const MAX_STICKER_DISCOUNT = 0.9;

/**
 * ¿El cupón sigue vigente en este instante? Sin `endsAt`, no vence nunca —
 * pero `activa: false` lo apaga igual, sin tocar ninguna fecha.
 */
export function isCouponActive(coupon, now = Date.now()) {
  if (coupon?.activa === false) return false;
  if (!coupon?.endsAt) return true;
  const end = Date.parse(coupon.endsAt);
  return !Number.isFinite(end) || now <= end;
}

/** El cupón, si existe Y no venció. Null en cualquier otro caso. */
export function findCoupon(code, now = Date.now()) {
  const coupon = COUPONS[String(code || '').trim().toUpperCase()] || null;
  return coupon && isCouponActive(coupon, now) ? coupon : null;
}

/** Bundle (N x M) del cupón, si es de ese tipo y sigue vigente. Null si no. */
export function couponBundle(code, now = Date.now()) {
  return findCoupon(code, now)?.bundle || null;
}

/**
 * ¿Este cupón anula TODOS los demás descuentos?
 *
 * Es el predicado que decide, en un solo lugar, los tres puntos donde el
 * carrito y el servidor se preguntan lo mismo: si corre el % por
 * transferencia, si corre la agrupación N x M de una promo por fecha y
 * si corre el % de una promo por categoría. Antes el código preguntaba
 * `!bundle` en los tres; ahora un cupón `exclusivo` entra por la misma puerta.
 */
export function couponAnulaTodo(code, now = Date.now()) {
  const coupon = findCoupon(code, now);
  return Boolean(coupon?.bundle || coupon?.exclusivo);
}

/** ¿El % de este cupón alcanza también a los personalizados sueltos (`custom`)? */
export function couponIncluyeCustom(code, now = Date.now()) {
  return Boolean(findCoupon(code, now)?.incluyeCustom);
}

/**
 * ─── PROMO 3x2 — APAGADA desde el 1/10/2026, "hasta nuevo aviso" ────────────
 *
 * Mariano la sacó del sitio el 1/10/2026 sin fecha de vuelta. Se apagó con
 * `activa: false` y NADA MÁS: la maquinaria (promo3x2, repartoPromos, el tope
 * `percentCap`) queda entera porque la usan el 2x1 por categoría y los cupones
 * de bundle. Para prenderla de nuevo: `activa: true` acá y `PROMO_ACTIVA` en el
 * server, en el mismo commit.
 *
 * "3x2 en TODAS las calcos": cada 3 calcos elegibles, la MÁS BARATA gratis.
 * Alcance: calcos de catálogo (type 'sticker') + personalizados (type 'custom')
 * — o sea, todo lo minorista. NO incluye packs, mayorista, Negocio, productos
 * de precio fijo ni digitales: esas líneas ya traen su precio final.
 *
 * ⚠️ YA NO TIENE FECHA DE FIN (decisión de Mariano, 7/9/2026). Corre desde que
 * se deploya y se apaga con `activa: false`, que es un cambio de una línea de
 * cada lado del espejo. Dos consecuencias que hay que tener presentes:
 *
 *   1. SIN `endsAt` NO HAY CUENTA REGRESIVA. El banner del header y el de
 *      /mayorista mostraban un countdown que salía de esta fecha; sin fecha, no
 *      hay nada que contar y el banner va sin contador. La única urgencia que
 *      le queda al sitio es la ventana de 10 minutos del cupón (ver
 *      CUPON_VENTANA_MS más abajo).
 *   2. UNA PROMO SIN FIN SE OLVIDA PRENDIDA. Ya pasó con EPICA10, que no vence
 *      desde que existe. El interruptor es `activa` y está documentado en
 *      docs/business-rules.md.
 *
 * `startsAt: null` = arranca al deployar. Se mantiene el campo (en vez de
 * borrarlo) porque el predicado sigue soportando fecha de inicio: la próxima
 * promo programada solo tiene que llenarlo.
 *
 * ACUMULA con el % por transferencia Y con los cupones de %.
 *
 * ⚠️ ESTO CAMBIÓ EL 7/9/2026 y revierte la decisión del 20/8/2026, que era la
 * contraria: hasta esta spec, mientras la promo corría un cupón como EPICA10
 * NO sumaba nada (`couponRate` quedaba en 0). El motivo del cambio: el popup de
 * bienvenida ahora entrega EPICA10 con un contador de 10 minutos, y un contador
 * sobre un cupón que descuenta $0 es una promesa rota a la vista del cliente.
 * Por eso `percentCap` pasó de 0.10 a 0.20 — el techo tiene que dar lugar al
 * % por transferencia MÁS el 10 % del cupón (0.25 desde la spec 027: 15 + 10).
 *
 * EPI50 es la excepción, y no por un caso especial: es `exclusivo`, así que
 * anula la agrupación N x M entera y corre solo su 50 %. Quien tiene ese código
 * no ve 3x2; ve mitad de precio.
 *
 * ⚠️ ESPEJO OBLIGATORIO: `PROMO_START_MS`, `activa`, `percentCap` y las
 * funciones `promo3x2` y `repartoPromos` están espejados en
 * `netlify/functions/lib/pricing.js`. Si cambiás algo acá, cambialo TAMBIÉN
 * allá o el checkout se rechaza con `price_mismatch`. El test
 * `src/lib/promoPricing.test.js` verifica que ambos lados coincidan.
 */
export const PROMO_3X2 = {
  /** Interruptor manual. Con `false`, la promo desaparece del sitio y del server. */
  activa: false,
  /**
   * Fecha del deploy de la spec 017. NO es `null` a propósito: dejarlo abierto
   * de las dos puntas hace que la promo esté "viva" también en el pasado, y con
   * eso deja de existir un instante sin promo — que es contra lo que testean
   * media docena de casos de promoPricing.test.js, y contra lo que se compara
   * cualquier análisis histórico. Con la fecha de inicio la promo arranca al
   * deployar igual, pero el antes sigue siendo el antes.
   */
  startsAt: '2026-09-07T00:00:00-03:00',
  /** `null` = no vence. Ver el aviso de arriba antes de dejarlo así. */
  endsAt: null,
  buy: 3,
  pay: 2,
  /**
   * Tope del descuento en % que corre ENCIMA de la agrupación N x M.
   * 0.30 = lo que daban el 20 % por transferencia + el 10 % de EPICA10 con la
   * spec 029 (1/10/2026). Era 0.10 hasta el 7/9/2026, 0.20 hasta el 26/9/2026 y
   * 0.25 hasta el 1/10/2026. Desde el 5/10/2026 la transferencia es 10 %, así
   * que lo acumulable es 20 % y el tope no muerde: se dejó en 0.30 a propósito,
   * porque bajarlo sería cambiar una promo que nadie pidió cambiar. Si sube el % por
   * transferencia y este tope no, el cupón deja de sumar mientras corre una
   * N x M — sin que ningún precio de lista haya cambiado.
   */
  percentCap: 0.3
  // Ojo: NO agregar acá el código de un cupón para mostrarlo en el banner —
  // los cupones son ocultos (ver COUPONS arriba).
};

export const PROMO_START_MS = Date.parse(PROMO_3X2.startsAt);
export const PROMO_END_MS = Date.parse(PROMO_3X2.endsAt);

/**
 * ¿Una promo con ventana abierta de los dos lados está vigente?
 *
 * Genérica para las tres promos de la spec 017, que arrancan al deployar y no
 * vencen. La trampa que resuelve: `Date.parse(null)` devuelve NaN, y el
 * predicado viejo exigía `Number.isFinite()` en las dos puntas — con `endsAt:
 * null` la promo NUNCA se hubiera encendido. Ahora una punta ausente significa
 * "sin límite de ese lado", que es lo que se quiso decir al sacar la fecha.
 *
 * @param {{ activa?: boolean, startMs?: number, endMs?: number }} args
 */
export function promoVigente({ activa = true, startMs, endMs }, now = Date.now()) {
  if (!activa) return false;
  if (Number.isFinite(startMs) && now < startMs) return false;
  if (Number.isFinite(endMs) && now > endMs) return false;
  return true;
}

/** ¿La promo 3x2 está vigente en este instante? */
export function isPromoActive(now = Date.now()) {
  return promoVigente(
    { activa: PROMO_3X2.activa, startMs: PROMO_START_MS, endMs: PROMO_END_MS },
    now
  );
}

/**
 * N x M sobre una "bolsa" de unidades elegibles (cada `buy`, se regalan las
 * `buy - pay` más baratas). Genérica: la usa la promo 3x2 por fecha y también
 * un cupón de bundle, si hay alguno vivo.
 * Devuelve el ahorro y `keepFraction` = fracción del
 * subtotal elegible que efectivamente SE PAGA. Se aplica uniforme a cada línea
 * (así el precio por unidad queda POSITIVO y verificable idéntico en el server;
 * Mercado Pago no admite líneas con precio ≤ 0, por eso no se manda un ítem de
 * descuento negativo).
 *
 * @param {{ unitBasePrices: number[], buy?: number, pay?: number }} args
 * @returns {{ freeUnits: number, discount: number, keepFraction: number }}
 */
export function promo3x2({ unitBasePrices, buy = PROMO_3X2.buy, pay = PROMO_3X2.pay }) {
  const n = unitBasePrices.length;
  const eligibleBase = unitBasePrices.reduce((a, b) => a + b, 0);
  const freeUnits = Math.floor(n / buy) * (buy - pay);
  if (eligibleBase <= 0 || freeUnits <= 0) {
    return { freeUnits: 0, discount: 0, keepFraction: 1 };
  }
  // Se regalan las MÁS BARATAS: ordenar asc y sumar las primeras `freeUnits`.
  const sorted = [...unitBasePrices].sort((a, b) => a - b);
  let discount = 0;
  for (let k = 0; k < freeUnits; k++) discount += sorted[k];
  return { freeUnits, discount, keepFraction: (eligibleBase - discount) / eligibleBase };
}

/**
 * ─── PROMO 2x1 POR CATEGORÍA — APAGADA desde el 1/10/2026, "hasta nuevo aviso" ─
 *
 * Mariano la sacó del sitio el 1/10/2026, el mismo día que el 3x2. Se apagó con
 * `activa: false` de los dos lados y nada más: con las DOS promos N x M
 * apagadas `repartoPromos` no corre, y el tope del % vuelve a
 * MAX_STICKER_DISCOUNT (el de 30 % solo existe mientras corre alguna N x M).
 * `CATEGORIAS_2X1` sigue en uso: es la lista de "Los más elegidos" del Home.
 *
 * Cada 2 calcos de estas categorías, la más barata gratis. Convive con el 3x2
 * general: un calco de Disney es elegible para las DOS promos, y `repartoPromos`
 * decide en cuál conviene ponerlo.
 *
 * ⚠️ ESTA LISTA ES LA MISMA que usa `FeaturedStickers` para la sección "Los más
 * elegidos" del Home, y vive acá —en el config de PRECIOS— justo por eso: si
 * hubiera dos listas, cambiar la del Home cambiaría silenciosamente qué está en
 * promo y el servidor no se enteraría. El componente la importa de este archivo.
 *
 * ⚠️ HALLAZGO HEREDADO (ya declarado en FeaturedStickers.jsx): "los más
 * elegidos" NO sale de un dato de ventas, son cuatro categorías elegidas a
 * mano. Con esta promo esa promesa pasa a tener plata atrás. No se arregla acá
 * (regla 8), está anotado en specs/017 tasks.md.
 *
 * ⚠️ ESPEJO OBLIGATORIO en netlify/functions/lib/pricing.js (CATEGORIAS_2X1 /
 * PROMO_2X1). Si agregás o sacás una categoría acá y no allá, TODO checkout con
 * un calco de esa categoría se rechaza con `price_mismatch`.
 */
export const CATEGORIAS_2X1 = ['anime', 'argentina', 'disney', 'frases'];

export const PROMO_2X1 = {
  id: 'cat2x1',
  /** Interruptor manual, mismo criterio que las otras dos. */
  activa: false,
  /** Mismo criterio que PROMO_3X2.startsAt — ver el comentario de allá. */
  startsAt: '2026-09-07T00:00:00-03:00',
  endsAt: null,
  buy: 2,
  pay: 1,
  titulo: '2x1 EN LAS MÁS ELEGIDAS',
  subtitulo: 'Cada 2 calcos de anime, Argentina, Disney o frases, una gratis'
};

export const PROMO_2X1_START_MS = Date.parse(PROMO_2X1.startsAt);
export const PROMO_2X1_END_MS = Date.parse(PROMO_2X1.endsAt);

/** ¿La promo 2x1 por categoría está vigente en este instante? */
export function is2x1PromoActive(now = Date.now()) {
  return promoVigente(
    { activa: PROMO_2X1.activa, startMs: PROMO_2X1_START_MS, endMs: PROMO_2X1_END_MS },
    now
  );
}

/** ¿Esta CATEGORÍA entra en el 2x1? (`disney` → sí). */
export function esCategoriaEn2x1(slug, now = Date.now()) {
  return is2x1PromoActive(now) && CATEGORIAS_2X1.includes(slug);
}

/**
 * ¿Esta LÍNEA del carrito entra en el 2x1 ahora mismo?
 *
 * Se decide por el ID de la línea y no por el campo `category` que guarda el
 * carrito: el servidor solo recibe el id, así que mirando lo mismo de los dos
 * lados el espejo no se puede desincronizar. Mismo criterio que
 * `esPromoArgentina` — ver su comentario.
 *
 * Los personalizados (`custom:`) NO tienen categoría de catálogo, así que
 * participan del 3x2 general pero nunca del 2x1.
 */
export function esPromo2x1(lineId, now = Date.now()) {
  const parts = String(lineId || '').split(':');
  if (parts[0] !== 'sticker') return false;
  return esCategoriaEn2x1(categoriaDeStickerId(parts[1]), now);
}

/**
 * Reparte las unidades elegibles entre el 2x1 por categoría y el 3x2 general,
 * quedándose con el reparto que MÁS le conviene al cliente.
 *
 * Devuelve un `keepFraction` ÚNICO y uniforme sobre todas las elegibles, igual
 * que hacía `promo3x2` sola: eso es lo que mantiene el precio por unidad
 * positivo (Mercado Pago no admite líneas ≤ 0) y verificable idéntico en el
 * servidor. Lo único que cambió es cómo se calcula el descuento, no cómo se
 * aplica.
 *
 * ⚠️ POR QUÉ NO ES "2x1 primero y el sobrante al 3x2", que es lo obvio y fue lo
 * primero que se aprobó: esa regla deja que AGREGAR un calco BAJE el total
 * hasta $800 (pasa en el 1,2 % de los carritos). El motivo es que el sobrante,
 * al irse de la bolsa del 3x2, le saca su unidad más barata: esa bolsa pasa a
 * regalar una más cara, y encima el 2x1 suma la suya. El descuento total sube
 * más de lo que sube el carrito. Caso real:
 *
 *     1 Disney 4cm + 3 calcos 9cm  → $6.000
 *     + 1 Disney 4cm más           → $5.200   ← un calco MÁS, $800 MENOS
 *
 * Se barrieron las cinco reglas candidatas sobre 18.816 carritos; ésta es la
 * única con 0 anomalías (verificado en 60.480 transiciones) Y el óptimo real.
 *
 * ⚠️ POR QUÉ ALCANZA CON DOS CANDIDATOS POR `k` Y NO TODOS LOS SUBCONJUNTOS:
 * comparado contra la enumeración completa de 2^n en 6.720 carritos, quedarse
 * con las `k` más baratas o las `k` más caras da el óptimo en TODOS. Enumerar
 * los subconjuntos sería exponencial sobre un carrito de 100 calcos.
 *
 * ⚠️ EL DESEMPATE ES `>` Y NO `>=`: con dos repartos que dan el mismo descuento
 * gana el primero que se encontró. Tiene que ser el mismo criterio de los dos
 * lados del espejo — si un lado usara `>=` elegiría el último y, aunque el
 * descuento sea idéntico, `freeUnits` podría diferir y el copy del carrito
 * diría una cosa distinta de la del checkout.
 *
 * ⚠️ `g2x1` Y `g3x2` SON LAS AGRUPACIONES VIGENTES, o `null` si esa promo no
 * corre. No se leen los interruptores acá adentro a propósito: el servidor tiene
 * que poder pasar exactamente lo mismo que el carrito, y una función que decide
 * sola qué promo está viva es una función que los dos lados pueden responder
 * distinto. Con `g2x1: null` las unidades de categoría caen al 3x2 como
 * cualquier otra —siguen siendo "todas las calcos"—; con `g3x2: null` solo
 * cuentan los pares completos del 2x1 y los sobrantes no reciben nada.
 *
 * @param {{ unidadesCategoria?: number[], unidadesResto?: number[],
 *           g2x1?: {buy:number,pay:number}|null, g3x2?: {buy:number,pay:number}|null }} args
 * @returns {{ freeUnits: number, discount: number, keepFraction: number }}
 */
export function repartoPromos({
  unidadesCategoria = [],
  unidadesResto = [],
  g2x1 = PROMO_2X1,
  g3x2 = PROMO_3X2
}) {
  const base = [...unidadesCategoria, ...unidadesResto].reduce((a, c) => a + c, 0);
  const vacio = { freeUnits: 0, discount: 0, keepFraction: 1 };

  // Sin 2x1, no hay nada que repartir: todo va a la bolsa del 3x2.
  if (!g2x1) {
    if (!g3x2) return vacio;
    const r = promo3x2({
      unitBasePrices: [...unidadesCategoria, ...unidadesResto],
      buy: g3x2.buy,
      pay: g3x2.pay
    });
    return { ...r, keepFraction: base > 0 ? (base - r.discount) / base : 1 };
  }

  const b = unidadesCategoria.slice().sort((x, y) => x - y);
  let mejor = { freeUnits: 0, discount: 0 };

  for (let k = 0; k <= b.length; k++) {
    for (const pick of [b.slice(0, k), b.slice(b.length - k)]) {
      const rest = [...b];
      for (const v of pick) {
        const i = rest.indexOf(v);
        if (i >= 0) rest.splice(i, 1);
      }
      // Las dos bolsas usan la primitiva que YA existe y ya está espejada.
      const r1 = promo3x2({ unitBasePrices: pick, buy: g2x1.buy, pay: g2x1.pay });
      // Sin 3x2 vivo, los sobrantes y el resto del carrito no reciben nada.
      const r2 = g3x2
        ? promo3x2({ unitBasePrices: [...unidadesResto, ...rest], buy: g3x2.buy, pay: g3x2.pay })
        : { freeUnits: 0, discount: 0 };
      const discount = r1.discount + r2.discount;
      if (discount > mejor.discount) {
        mejor = { freeUnits: r1.freeUnits + r2.freeUnits, discount };
      }
    }
  }

  return { ...mejor, keepFraction: base > 0 ? (base - mejor.discount) / base : 1 };
}

/**
 * ─── VENTANA DEL CUPÓN DE BIENVENIDA (spec 017) ───────────────────────────────
 *
 * EPICA10 vence 10 minutos después de que la persona deja el mail en el popup.
 * Es un vencimiento POR USUARIO, no global: dos personas que lo piden con una
 * hora de diferencia tienen ventanas distintas. Por eso no puede ser un `endsAt`
 * en COUPONS, que es una fecha para todo el mundo.
 *
 * ⚠️ EL INSTANTE DE EMISIÓN LO GUARDA EL NAVEGADOR Y VIAJA EN EL PAYLOAD.
 * Es FALSIFICABLE: cualquiera edita localStorage y se queda con el 10 %. Está
 * aceptado explícitamente (decisión de Mariano, 7/9/2026) porque hoy EPICA10 no
 * vence NUNCA — el que sabe abrir devtools ya tiene el 10 % para siempre, así
 * que la ventana no empeora nada y mejora el caso de todo el mundo.
 *
 * NO LEER LA VALIDACIÓN DEL SERVIDOR COMO UN CONTROL DE SEGURIDAD: ataja el
 * caso honesto (el cupón venció de verdad) y nada más.
 *
 * La tolerancia existe para no rechazarle la compra a alguien con el reloj
 * corrido un minuto, que es común en celulares.
 */
export const CUPON_VENTANA_MS = 10 * 60 * 1000;
export const CUPON_TOLERANCIA_MS = 60 * 1000;

/** Códigos cuyo descuento depende de una ventana por usuario. */
export const CUPONES_CON_VENTANA = ['EPICA10'];

/** ¿Este código vence por ventana en vez de por fecha global? */
export function cuponTieneVentana(code) {
  return CUPONES_CON_VENTANA.includes(String(code || '').trim().toUpperCase());
}

/**
 * ¿La ventana de este cupón sigue abierta?
 *
 * `emitidoEn` ausente = el cupón no se entregó por el popup (lo tipeó a mano, o
 * viene de una URL). En ese caso NO hay ventana que controlar y el cupón vale:
 * la ventana es una promesa del popup, no una restricción del código.
 */
export function ventanaCuponAbierta(emitidoEn, now = Date.now(), tolerancia = 0) {
  if (!Number.isFinite(emitidoEn)) return true;
  if (emitidoEn > now + tolerancia) return false; // emisión en el futuro: no se cree
  return now - emitidoEn <= CUPON_VENTANA_MS + tolerancia;
}

/** Clave de localStorage donde el popup de bienvenida guarda el código para prellenarlo en el checkout. */
export const WELCOME_COUPON_STORAGE_KEY = 'epicalcos.welcomeCoupon';

/** Clave de sessionStorage donde el checkout guarda la spec de los personalizados para el CTA de WhatsApp en /pago-exitoso. */
export const CUSTOM_SPEC_STORAGE_KEY = 'epicalcos.customSpec';

/** Pack mayorista: DESDE 100 calcos (mínimo, sin tope), 50 % off en todos los tamaños. */
export const WHOLESALE_QTY = 100;
export const WHOLESALE_DISCOUNT = 0.5;

/**
 * ─── PROMO MAYORISTA: 100 CALCOS A PRECIO FIJO (por tiempo limitado) ──────────
 * En /mayorista, un pack de EXACTAMENTE 100 calcos a precio fijo ($47.999 desde
 * la spec 027, 26/9/2026; antes $39.999). Los
 * 100 pueden ser 100 diseños DISTINTOS (catálogo) y/o diseños propios subidos
 * en el mismo armador.
 *
 * SOLO en 4 y 6 cm: si el cliente elige 9 cm, el armador vuelve solo al pack
 * mayorista de siempre (desde 100 calcos, 50 % off, sin tope).
 *
 * ⚠️ NO confundir con la Promo Negocio (`NEGOCIO`, más abajo): esa es 100
 * calcos de UN SOLO diseño (el logo del cliente) en 6 cm, y sigue viva aparte.
 *
 * La línea que viaja al carrito es `pack:mayorista100:{size}:{ts}` con
 * quantity = 1 (1 línea = 1 pack de 100) y basePrice = `price`. No participa de
 * cupones ni de promos N x M (como todo pack); sí del % por transferencia,
 * que desde la spec 027 corre sobre todo producto.
 *
 * Se auto-desactiva por fecha (sin cron): pasado `endsAt` el armador vuelve al
 * pack normal, el banner y el contador desaparecen y el servidor deja de
 * aceptar la línea.
 *
 * ⚠️ ESPEJO OBLIGATORIO en netlify/functions/lib/pricing.js (MAYORISTA100_*).
 * El test `src/lib/promoPricing.test.js` verifica que ambos lados coincidan.
 */
const MAYORISTA100_QTY = 100;
const MAYORISTA100_PRICE = 52999;

/**
 * EL objeto de la promo: economía (qty/price/sizes/endsAt), interruptor
 * (`activa`) y copy (`titulo`/`subtitulo`) en un solo lugar. La barra del
 * header, la card del hero, el cartel de /mayorista, el blurb de /categorias y
 * el filtro de packs de /armar-pack leen TODOS de acá. Antes cada uno tenía su
 * propio texto y su propia fecha escrita a mano.
 *
 * La FECHA de cierre nunca se escribe: se deriva de `endsAt` con `endLabel()`.
 */
export const PROMO_MAYORISTA_100 = {
  id: 'mayorista100',
  /**
   * Interruptor manual, aparte del vencimiento. Sirve para bajar la promo antes
   * de tiempo sin tocar la fecha (y para volver a subirla sin recordar cuál era).
   * ⚠️ ESPEJADO en netlify/functions/lib/pricing.js (MAYORISTA100_ACTIVA): si acá
   * queda en false y allá no, el servidor sigue aceptando la línea del pack.
   *
   * APAGADA el 14/12/2026 por la spec 047: 100 calcos ahora son el Pack
   * Mayorista / Marca de la escalera. Una línea `pack:mayorista100` guardada
   * se cobra por escalera (ver `calcosPorUnidad`).
   */
  activa: false,
  /**
   * `null` = sin fecha de fin (spec 017, 7/9/2026). Antes cerraba el 14/8/2026.
   * Se apaga con `activa: false`. Sin `endsAt` el banner de /mayorista va SIN
   * cuenta regresiva — ver el aviso en PROMO_3X2.
   */
  endsAt: null,
  /** Mismo criterio que PROMO_3X2.startsAt — ver el comentario de allá. */
  startsAt: '2026-09-07T00:00:00-03:00',
  qty: MAYORISTA100_QTY,
  price: MAYORISTA100_PRICE,
  /** Tamaños habilitados. El 9 cm queda afuera a propósito. */
  sizes: ['4cm', '6cm'],
  /** Copy. El precio sale del config, no escrito a mano. */
  titulo: `${MAYORISTA100_QTY} CALCOS A ${formatPrice(MAYORISTA100_PRICE)}`,
  subtitulo: `Elegís los ${MAYORISTA100_QTY} diseños · 4 y 6 cm`
};

export const PROMO_MAYORISTA_START_MS = Date.parse(PROMO_MAYORISTA_100.startsAt);
export const PROMO_MAYORISTA_END_MS = Date.parse(PROMO_MAYORISTA_100.endsAt);

/** ¿La promo de 100 calcos a precio fijo está vigente en este instante? */
export function isMayoristaPromoActive(now = Date.now()) {
  return promoVigente(
    {
      activa: PROMO_MAYORISTA_100.activa,
      startMs: PROMO_MAYORISTA_START_MS,
      endMs: PROMO_MAYORISTA_END_MS
    },
    now
  );
}

/** ¿Ese tamaño entra en la promo? (4 y 6 cm sí, 9 cm no). */
export function isMayoristaPromoSize(sizeId) {
  return PROMO_MAYORISTA_100.sizes.includes(sizeId);
}

/** Precio de lista de las 100 calcos en ese tamaño (para el tachado). */
export function mayoristaPromoListPrice(sizeId) {
  return priceForSize(sizeId) * PROMO_MAYORISTA_100.qty;
}

/** % de descuento real de la promo contra el precio de lista de ese tamaño. */
export function mayoristaPromoOff(sizeId) {
  return Math.round((1 - PROMO_MAYORISTA_100.price / mayoristaPromoListPrice(sizeId)) * 100);
}

/**
 * El % más alto que alcanza la promo entre sus tamaños — el "HASTA 75% OFF" de
 * la card del hero. Derivado: escrito a mano, un cambio de precio dejaba el
 * cartel prometiendo un descuento que ya no existía.
 */
export function mayoristaPromoOffMax() {
  return Math.max(...PROMO_MAYORISTA_100.sizes.map(mayoristaPromoOff));
}

/**
 * ─── PROMO POR CATEGORÍA — ARGENTINA 50 % OFF ─────────────────────────────────
 *
 * Lunes 17, martes 18 y miércoles 19 de agosto de 2026: todos los calcos de
 * catálogo de la categoría `argentina` a mitad de precio.
 *
 * Es la primera promo con FECHA DE INICIO además de vencimiento — las otras
 * arrancan al deployarse. Por eso `isArgentinaPromoActive()` mira las dos
 * puntas: antes del lunes el precio tiene que seguir siendo el de lista.
 *
 * ACUMULA con el resto de los %: se SUMA al % por transferencia y al cupón,
 * con el tope de seguridad MAX_STICKER_DISCOUNT (decisión de Mariano, 11/8/2026
 * — un calco de Argentina puede terminar 75 % off pagando por transferencia con
 * EPICA10). Los packs, negocio y fijos quedan afuera: ya traen su precio final.
 *
 * ⚠️ ESPEJO OBLIGATORIO en netlify/functions/lib/pricing.js
 * (PROMO_ARGENTINA / esPromoArgentina). Si cambiás el %, la categoría o las
 * fechas acá y no allá, TODO checkout con un calco de Argentina se rechaza con
 * `price_mismatch`. El test `src/lib/promoPricing.test.js` verifica la paridad.
 */
export const PROMO_ARGENTINA = {
  id: 'argentina50',
  /** Interruptor manual, aparte de las fechas (mismo criterio que la mayorista). */
  activa: true,
  /** Slug de la categoría en oferta, tal como viene en catalog.json. */
  categoria: 'argentina',
  discount: 0.5,
  /** Arranca el lunes 17 a las 00:00, hora Argentina (UTC−03:00). */
  startsAt: '2026-08-17T00:00:00-03:00',
  /** Termina al cerrar el miércoles 19, inclusive. */
  endsAt: '2026-08-19T23:59:59-03:00',
  /** Copy del cartel. El % sale del config, no escrito a mano. */
  titulo: 'ARGENTINA 50% OFF',
  subtitulo: 'Toda la categoría Argentina a mitad de precio'
};

export const PROMO_ARGENTINA_START_MS = Date.parse(PROMO_ARGENTINA.startsAt);
export const PROMO_ARGENTINA_END_MS = Date.parse(PROMO_ARGENTINA.endsAt);

/** ¿La promo de Argentina está vigente en este instante? */
export function isArgentinaPromoActive(now = Date.now()) {
  return (
    PROMO_ARGENTINA.activa &&
    Number.isFinite(PROMO_ARGENTINA_START_MS) &&
    Number.isFinite(PROMO_ARGENTINA_END_MS) &&
    now >= PROMO_ARGENTINA_START_MS &&
    now <= PROMO_ARGENTINA_END_MS
  );
}

/**
 * La categoría de un id de calco del catálogo: `argentina-72` → `argentina`.
 *
 * Se saca el ÚLTIMO tramo `-{número}` y no el primero: hay 61 categorías y
 * varias tienen guiones propios (`rosario-central-77`, `coca-cola-pepsi-5`), así
 * que partir por el primer guión daría `rosario` y rompería la comparación.
 */
export function categoriaDeStickerId(stickerId) {
  return String(stickerId || '').replace(/-\d+$/, '');
}

/** ¿Esta CATEGORÍA está en promo ahora mismo? (`argentina` → sí durante la ventana). */
export function esCategoriaEnPromoArgentina(slug, now = Date.now()) {
  return isArgentinaPromoActive(now) && slug === PROMO_ARGENTINA.categoria;
}

/** ¿Este DISEÑO del catálogo está en promo ahora mismo? (`argentina-72` → sí). */
export function esStickerEnPromoArgentina(stickerId, now = Date.now()) {
  return esCategoriaEnPromoArgentina(categoriaDeStickerId(stickerId), now);
}

/**
 * ¿Esta LÍNEA del carrito entra en la promo de Argentina ahora mismo?
 *
 * Se decide por el ID de la línea y no por el campo `category` que guarda el
 * carrito: el servidor solo recibe el id, así que mirando lo mismo de los dos
 * lados el espejo no se puede desincronizar.
 */
export function esPromoArgentina(lineId, now = Date.now()) {
  const parts = String(lineId || '').split(':');
  if (parts[0] !== 'sticker') return false;
  return esStickerEnPromoArgentina(parts[1], now);
}

/**
 * Precio de VIDRIERA de un calco del catálogo: el de lista, o la mitad si está
 * en la promo de Argentina.
 *
 * "Vidriera" = lo que se muestra en la grilla y en la ficha. NO incluye el %
 * por transferencia ni el cupón: esos dependen del carrito entero (medio de
 * pago, cupón) y se resuelven en `pricedItems`. Mostrarlos acá daría un precio
 * que después no se sostiene pagando con Mercado Pago.
 *
 * Devuelve también el precio tachado, para poder mostrar el antes/después sin
 * que cada pantalla lo calcule por su cuenta.
 *
 * @returns {{ price: number, listPrice: number, enPromo: boolean }}
 */
export function precioVidriera(stickerId, sizeId, now = Date.now()) {
  const listPrice = priceForSize(sizeId);
  const enPromo = esStickerEnPromoArgentina(stickerId, now);
  return {
    price: enPromo ? round(listPrice * (1 - PROMO_ARGENTINA.discount)) : listPrice,
    listPrice,
    enPromo
  };
}

/**
 * Precio de VIDRIERA de una LÍNEA del carrito: el de lista, o el de la promo por
 * categoría si esa línea entra.
 *
 * Es el hermano de `precioVidriera()` —que recibe stickerId + tamaño, para la
 * grilla y la ficha— pero para lo que tiene el carrito: la línea ya armada.
 * Decide por el ID de la línea, igual que `esPromoArgentina` y que el servidor,
 * así que los dos lados miran el mismo dato y el espejo no se desincroniza.
 *
 * POR QUÉ EXISTE: sin esto, el carrito mostraba `basePrice` (el precio de
 * LISTA) mientras la grilla, la ficha y el total del checkout ya mostraban el
 * descuento. Con la promo de Argentina, el mismo calco valía $800 en la grilla,
 * $1.600 en el carrito y $800 en el checkout — el precio "subía al doble" justo
 * en la pantalla donde se decide seguir o abandonar. De regalo, la barra de
 * envío gratis prometía un umbral que el checkout no reconocía y `add_to_cart`
 * le reportaba el doble a GA4 y a Meta.
 *
 * ⚠️ NO incluye el cupón ni el % por transferencia: esos dependen del carrito
 * ENTERO (medio de pago, cupón) y se resuelven en
 * `pricedItems`. Mismo criterio que `precioVidriera` — ver su comentario. La
 * promo por categoría es distinta: depende SOLO del diseño, así que se puede
 * mostrar desde que el calco entra al carrito.
 *
 * ⚠️ EL RESULTADO NO SE PERSISTE NUNCA. Se deriva en cada render desde
 * `Date.now()`. Guardarlo en `basePrice` al agregar parece lo obvio y es una
 * trampa: un carrito guardado durante la promo y retomado después mandaría $800
 * cuando el servidor ya espera $1.600, y el `price_mismatch` no le trabaría esa
 * línea sino TODO el checkout. Hay precedente de ese daño en `esCustomViejo()`
 * del CartContext.
 */
export function precioVidrieraLinea(line, now = Date.now()) {
  const base = Number(line?.basePrice) || 0;
  // Pack de EPICYBER (spec 036): el precio sale del id y de la fecha, igual que
  // en el servidor. Fuera de ventana vuelve solo al habitual.
  const packCyber = packCyberDeLinea(line?.id);
  if (packCyber) return precioPackCyber(packCyber, now) ?? base;
  // Fotos Polaroid (spec 019): el precio depende de la CANTIDAD —desde 20 fotos
  // baja $200 por foto—, así que no puede salir de `basePrice` a secas. Se
  // reconstruye desde el ID y la cantidad, que son exactamente los dos datos
  // que tiene el servidor: si acá saliera de otro lado, el espejo se rompería.
  // De yapa, un carrito guardado se re-precia solo en vez de mandar un número
  // viejo — ver el ⚠️ de arriba sobre no persistir nunca este resultado.
  const polaroid = polaroidProductIdDeLinea(line?.id);
  if (polaroid) {
    const lista = precioPolaroidLista(polaroid) ?? base;
    return Math.max(0, lista - descuentoPolaroidVolumen(line?.quantity));
  }
  return esPromoArgentina(line?.id, now)
    ? round(base * (1 - PROMO_ARGENTINA.discount))
    : base;
}

/**
 * ─── NO HAY PACKS CON EL ENVÍO INCLUIDO ───────────────────────────────────────
 * El envío gratis se gana de UNA sola forma: cruzando el umbral de la zona
 * (`freeShippingThresholdRosario` / `freeShippingThresholdNational` en
 * config/site.js). Ninguna promo, pack ni cupón lo regala por su cuenta.
 *
 * POR QUÉ ESTÁ ESCRITO ACÁ EN NEGATIVO: existió un `FREE_SHIPPING_PACK_TYPES`
 * (`['mayorista', 'mayorista100']`) que ponía el envío en 0 con solo tener una
 * línea de pack en el carrito, sin mirar zona ni monto. Con eso, un pedido de la
 * promo de 100 calcos a $39.999 viajó GRATIS a Buenos Aires: $8.500 de Correo
 * Argentino salidos del margen de una venta de $39.999.
 *
 * ⚠️ El umbral nacional bajó a $50.000 el 21/8/2026 (decisión de Mariano). Antes
 * eran $75.000, elegidos justamente porque abajo de eso el correo se come la
 * ganancia: con $50.000, un pedido al interior viaja gratis resignando los
 * $8.500 de Correo Argentino, o sea el 17 % de esa venta. Es una decisión
 * comercial tomada a la vista de ese número, no un descuido.
 *
 * El 1/10/2026 subió a $55.000 (spec 029, enmienda): la suba de precios dejó a
 * la promo de 100 calcos y a Negocio ($52.999) arriba de $50.000, y viajaban
 * gratis a todo el país sin que nadie lo hubiera decidido. Un umbral que cruza
 * sola una promo es este mismo atajo por otra puerta: `envio.test.js` frena el
 * deploy si una próxima suba vuelve a dejar la promo de 100 o Negocio arriba
 * del umbral nacional.
 *
 * Si mañana hace falta una promo con el envío puesto, NO se hace reponiendo este
 * atajo: se sube el precio del pack por encima del umbral, o se declara como
 * una regla de negocio propia con su spec — y se piensa antes qué pasa cuando
 * ese pack viaja a Ushuaia.
 */

/**
 * ─── ESCALERA DE PACKS DE CATÁLOGO (/armar-pack) ──────────────────────────────
 * Los escalones x10 / x20 / x50. El x100 NO está acá: tiene regla propia en el
 * servidor (mayorista 50 % off, o la promo de precio fijo) y su card se arma
 * aparte en la página, porque el copy y el precio dependen de la promo.
 *
 * `ocultarDurantePromo` = mientras la promo de 100 calcos a precio fijo esté
 * viva, ese escalón NO se muestra. Con 100 calcos a $39.999, un pack de 20 o de
 * 50 al precio de lista sale MÁS y trae MENOS producto (el x50 son $72.000 por
 * la mitad de calcos): deja la escalera dada vuelta y destruye el ancla del
 * calco suelto. Se OCULTAN, no se borran — cuando la promo vence vuelven solos.
 */
export const CATALOG_PACKS = [
  {
    qty: 10,
    label: 'Para empezar',
    tagline: 'Para probar varios diseños de una.'
  },
  {
    qty: 20,
    label: 'Más variedad',
    tagline: 'Alcanza para llenar la notebook y el termo, y regalar algunas.',
    destacado: true,
    ocultarDurantePromo: true
  },
  {
    qty: 50,
    label: 'Para fanáticos',
    tagline: 'Cincuenta diseños distintos, o los que más te gustan repetidos.',
    ocultarDurantePromo: true
  }
];

/** Cantidades que tienen armador propio en /armar-pack?n=… (todas, aunque su card esté oculta). */
export const CATALOG_PACK_QTYS = CATALOG_PACKS.map((p) => p.qty);

/**
 * Los escalones que se muestran ahora mismo. Con la promo activa queda solo el
 * x10; al vencer vuelven los tres. El armador `?n=20` / `?n=50` sigue andando
 * siempre: ocultar la card no es romperle el link a quien ya lo tenía guardado.
 */
export function visibleCatalogPacks(promoMayoristaActiva) {
  return CATALOG_PACKS.filter((p) => !(promoMayoristaActiva && p.ocultarDurantePromo));
}

/** Personalizados: mínimo 10 calcos, 10 % off ya incluido. */
export const PERSONALIZADOS_MIN = 10;
export const PERSONALIZADOS_DISCOUNT = 0.10;

/**
 * Calcos con tu logo para negocios: 100 de un solo diseño en 6 cm.
 *
 * Desde la spec 047 NO tiene precio propio: `price` es lo que cobra la escalera
 * por 100 calcos (Pack Mayorista / Marca), derivado para que ninguna pantalla
 * lo escriba a mano. Antes era una promo de precio fijo ($52.999) con un
 * tachado de $127.999; el tachado se fue con ella (P-5: nunca contra un precio
 * que no se cobra). La línea `negocio:` se cobra por escalera en el carrito,
 * así que si el pedido suma más calcos, baja sola.
 */
export const NEGOCIO = { qty: 100, size: '6cm', price: 100 * cotizarCalcos(100).unitario };

/*
 * La escala por volumen de la spec 032 (`volumen:{tamano}:{material}:{cantidad}:{ts}`,
 * 100/250/500/1.000 a precio cerrado) se retiró con la spec 047: la escalera
 * de packs cubre esas cantidades. Una línea `volumen:` guardada se cobra por
 * escalera según su cantidad (ver `calcosPorUnidad`).
 */

/**
 * ─── EPICYBER WEEK 2026 (spec 036) ────────────────────────────────────────────
 * Packs a precio cerrado del 2 al 8 de noviembre. Se prende y se apaga sola por
 * fecha (`useVentanaActiva` re-renderiza en el borde), sin deploy ni cron.
 *
 * La línea es `pack:cyber:{tamano}:{cantidad}:{ts}` con `quantity: 1`.
 *
 * POR QUÉ UN PACK Y NO UN PRECIO POR CANTIDAD SOBRE CALCOS SUELTAS: $10.990 / 15
 * da $732,67. Redondeado por unidad, el carrito cobraría $10.995 con el cartel
 * diciendo $10.990. Una línea única cobra el número exacto (mismo motivo por el
 * que existe `pack:mayorista100`).
 *
 * POR QUÉ NO TRABA UN CARRITO VENCIDO: el precio se deriva del id y de la fecha,
 * nunca se guarda. Fuera de ventana, o sin aprobar, la línea vale el HABITUAL:
 * la persona conserva sus diseños y el servidor la acepta. Mismo criterio que
 * `precioVidrieraLinea` — ver su aviso sobre no persistir el resultado.
 *
 * `aprobado` es por pack: un precio candidato no se vende aunque la campaña esté
 * prendida. Sin ningún pack aprobado no hay campaña.
 *
 * ⚠️ Los COSTOS no van acá: este archivo se publica en el bundle. Viven solo en
 * `src/lib/epicyber.test.js`, que frena el deploy si un pack queda a pérdida o
 * más caro que su habitual (un tachado falso).
 *
 * ⚠️ ESPEJO OBLIGATORIO en netlify/functions/lib/pricing.js (CYBER,
 * isCyberActive, precioHabitualPack y precioPackCyber). Prender solo un lado
 * rechaza con `price_mismatch` todo checkout con un pack de campaña.
 */
export const CYBER = {
  id: 'epicyber_2026',
  nombre: 'EPICYBER WEEK',
  /** Interruptor general. Se prende y se apaga en el mismo commit que el del servidor. */
  activa: true,
  startsAt: '2026-11-02T00:00:00-03:00',
  endsAt: '2026-11-08T23:59:59-03:00',
  /** El 9 cm no se vende por mayor desde la spec 032 y su costo no está validado. */
  sizes: ['4cm', '6cm'],
  packs: [
    // Aprobados por Mariano el 30/10/2026: la opción B en los chicos y los
    // candidatos en los mayoristas. Un pack sin `aprobado` no se vende a este precio.
    { qty: 10, price: 9990, aprobado: true, prioritario: true },
    { qty: 15, price: 11990, aprobado: true },
    { qty: 20, price: 12990, aprobado: true, prioritario: true },
    { qty: 25, price: 14990, aprobado: true },
    { qty: 30, price: 15990, aprobado: true, prioritario: true },
    { qty: 40, price: 18990, aprobado: true },
    { qty: 50, price: 21990, aprobado: true, prioritario: true },
    { qty: 100, price: 39900, aprobado: true, prioritario: true },
    { qty: 200, price: 74900, aprobado: true, prioritario: true },
    { qty: 300, price: 104900, aprobado: true },
    { qty: 500, price: 164900, aprobado: true }
  ]
};

export const CYBER_START_MS = Date.parse(CYBER.startsAt);
export const CYBER_END_MS = Date.parse(CYBER.endsAt);

/**
 * Vista previa (`?epicyber=preview`, ver lib/cyberPreview.js). Fuerza la campaña
 * SOLO EN ESTE NAVEGADOR, y por eso es segura en producción: el servidor no sabe
 * de vista previa y rechaza cualquier precio Cyber fuera de ventana.
 */
let cyberPreview = false;
export function setCyberPreview(valor) {
  cyberPreview = Boolean(valor);
}
export function isCyberPreview() {
  return cyberPreview;
}

/** ¿Hay campaña ahora mismo? Sin un pack aprobado no hay nada que anunciar. */
export function isCyberActive(now = Date.now()) {
  if (cyberPreview) return true;
  return (
    CYBER.packs.some((p) => p.aprobado) &&
    promoVigente({ activa: CYBER.activa, startMs: CYBER_START_MS, endMs: CYBER_END_MS }, now)
  );
}

/** Los packs que se pueden vender ahora. En vista previa, también los sin aprobar. */
export function packsCyberVigentes(now = Date.now()) {
  if (!isCyberActive(now)) return [];
  return cyberPreview ? CYBER.packs : CYBER.packs.filter((p) => p.aprobado);
}

/** El pack de esa cantidad si se vende ahora, o null. */
export function packCyberVigente(qty, now = Date.now()) {
  return packsCyberVigentes(now).find((p) => p.qty === qty) || null;
}

/** `{ size, qty }` de una línea de campaña, o null si es otra cosa. */
export function packCyberDeLinea(lineId) {
  const parts = String(lineId || '').split(':');
  if (parts[0] !== 'pack' || parts[1] !== 'cyber') return null;
  return { size: parts[2], qty: Number(parts[3]) };
}

/**
 * Lo que esa cantidad cuesta sin campaña: el ancla del tachado y del %.
 *
 * Desde la spec 047, lo que cobra la escalera por esas calcos (con el tope, si
 * corresponde). Antes era lista × cantidad abajo de 100 y la escala de la 032
 * arriba: tachar un precio que nadie paga sería un descuento inventado, y hoy
 * el precio que se paga es el de la escalera.
 *
 * @returns {number|null} `null` si no es un pack de la campaña
 */
export function precioHabitualPack({ qty, size }) {
  if (!CYBER.sizes.includes(size) || !CYBER.packs.some((p) => p.qty === qty)) return null;
  return cotizarCalcos(qty).total;
}

/** Precio vigente del pack: el de campaña si corre y está aprobado; si no, el habitual. */
export function precioPackCyber({ qty, size }, now = Date.now()) {
  const habitual = precioHabitualPack({ qty, size });
  if (habitual === null) return null;
  return packCyberVigente(qty, now)?.price ?? habitual;
}

/** Productos de precio fijo. */
export const TATUAJES = { id: 'tatuajes-hoja', name: 'Tatuajes temporales · x hoja', price: 16000 };
/**
 * ─── FOTOS POLAROID (spec 019) ────────────────────────────────────────────────
 * Pack de 10 fotos, en 3 tamaños × 2 materiales. El id que viaja al carrito es
 * `polaroid-x10-{size.id}` (comunes) o `polaroid-x10-{size.id}-iman`
 * (imantadas). `POLAROID.price` queda como precio de referencia para el feed de
 * Meta (mediana de las comunes).
 *
 * `priceIman` es el MISMO pack imantado: $750 por foto, o sea $7.500 por pack
 * (spec 029; $700 desde la 027, antes $600), igual en los tres tamaños — el imán
 * cuesta lo mismo atrás de una foto chica que de una grande. Por eso la 5×8
 * imantada es $19.500 y no los $20.000 que daba el redondeo: con $20.000 el
 * recargo de ese tamaño sería $8.000 y el "por foto" de la página mentiría.
 *
 * ⚠️ ESPEJO OBLIGATORIO: los SEIS precios están escritos otra vez en
 * `FIXED_PRICES` de netlify/functions/lib/pricing.js. Si agregás un tamaño o
 * cambiás un precio de un solo lado, TODO checkout de Polaroid se rechaza con
 * `price_mismatch`. `src/lib/promoPricing.test.js` lo verifica en los DOS
 * sentidos: ningún id de un lado que le falte al otro.
 */
export const POLAROID_SIZES = [
  { id: '5x8',  label: '5 × 8 cm',  tag: 'Mini',                        price: 12000, priceIman: 19500 },
  { id: '7x10', label: '7 × 10 cm', tag: 'Medianas',                    price: 16000, priceIman: 23500 },
  { id: '9x13', label: '9 × 13 cm', tag: 'Grandes · Polaroid original', price: 20000, priceIman: 27500 }
];
export const POLAROID = { id: 'polaroid-x10', name: 'Fotos Polaroid · x10', price: 16000 };

/** Fotos por pack. El precio se cobra POR PACK; el "por foto" es solo para contarlo. */
export const POLAROID_FOTOS_POR_PACK = 10;
/** Recargo del imantado por foto. Es display: el precio que se cobra sale de `priceIman`. */
export const POLAROID_IMAN_POR_FOTO = 750;
/** Desde 2 packs (20 fotos) corre el descuento por volumen. */
export const POLAROID_VOLUMEN_MIN_PACKS = 2;
/** Cuánto baja el precio de cada foto a partir de ese mínimo. */
export const POLAROID_VOLUMEN_OFF_POR_FOTO = 300;
/**
 * Lo mismo, por pack — que es la unidad que se cobra. Escrito como producto y no
 * como 2000 a mano para que cambiar el "por foto" no deje los dos números
 * peleados. ⚠️ Este es el número que el servidor resta: está espejado.
 */
export const POLAROID_VOLUMEN_OFF_PACK = POLAROID_VOLUMEN_OFF_POR_FOTO * POLAROID_FOTOS_POR_PACK;

/** El id de producto de una variante: `polaroid-x10-7x10` | `polaroid-x10-7x10-iman`. */
export function polaroidProductId(sizeId, imantada = false) {
  return `${POLAROID.id}-${sizeId}${imantada ? '-iman' : ''}`;
}

/**
 * El id de PRODUCTO de una línea del carrito, o null si no es una Polaroid.
 *
 * Contempla las dos formas que arma `addFixed`: `fixed:{productId}` y
 * `fixed:{productId}:{ts}` (esta última cuando la línea lleva archivos
 * adjuntos, que en Polaroid es el caso normal). Decide por el ID, igual que
 * `esPromoArgentina` y que el servidor, así los dos lados miran el mismo dato.
 */
function polaroidProductIdDeLinea(lineId) {
  const parts = String(lineId || '').split(':');
  const productId = parts[0] === 'fixed' ? parts[1] : parts[0];
  return String(productId || '').startsWith(`${POLAROID.id}-`) ? productId : null;
}

/** ¿Esta línea (o este id de producto) es de fotos Polaroid? */
export function esPolaroid(lineId) {
  return polaroidProductIdDeLinea(lineId) !== null;
}

/** Precio de LISTA de un id de producto de Polaroid, sin volumen. null si no existe. */
export function precioPolaroidLista(productId) {
  for (const s of POLAROID_SIZES) {
    if (productId === polaroidProductId(s.id, false)) return s.price;
    if (productId === polaroidProductId(s.id, true)) return s.priceIman;
  }
  return null;
}

/**
 * Descuento POR PACK según cuántos packs lleva la línea: $0 abajo de 20 fotos,
 * $2.500 desde ahí (POLAROID_VOLUMEN_OFF_PACK).
 *
 * NO es un escalón único de 20: 3 packs también lo cobran, y así hacia arriba
 * (decisión de Mariano, 13/09/2026). Corre igual en comunes y en imantadas.
 */
export function descuentoPolaroidVolumen(packs) {
  return Number(packs) >= POLAROID_VOLUMEN_MIN_PACKS ? POLAROID_VOLUMEN_OFF_PACK : 0;
}

/**
 * Precio FINAL de UN pack: el de lista del tamaño y material, menos el volumen.
 * Es el número que muestra la ficha y el que termina viajando como `unit_price`.
 */
export function precioPolaroidPack(sizeId, imantada = false, packs = 1) {
  const lista = precioPolaroidLista(polaroidProductId(sizeId, imantada));
  if (lista === null) return 0;
  return lista - descuentoPolaroidVolumen(packs);
}

/**
 * ─── ARCHIVOS IMPRIMIBLES (producto DIGITAL) ─────────────────────────────────
 * Packs de archivos listos para imprimir. NO se produce, NO se envía y NO se
 * entrega en mano: llega POR MAIL a la casilla que el cliente deja en el checkout.
 *
 * Precio FIJO: la línea `digital:{id}` no participa de cupones ni de las promos
 * N x M (3x2 / 2x1) ni suma para el envío gratis. Sí del % por transferencia
 * (spec 027: corre sobre todo producto). Un archivo no tiene
 * costo marginal ni logística, así que regalarlo dentro de un 3x2 o usarlo para
 * cruzar el umbral de envío gratis sería plata perdida.
 *
 * Cantidad SIEMPRE 1: comprar el mismo archivo dos veces no tiene sentido, así
 * que `addDigital` (CartContext) no acumula la línea si ya está en el carrito.
 *
 * ⚠️ ESPEJO OBLIGATORIO en netlify/functions/lib/pricing.js (DIGITAL_PRICES) y,
 * para el link de descarga que va en el mail, en netlify/functions/lib/digital.js.
 * El test `src/lib/promoPricing.test.js` verifica que los precios coincidan.
 */
export const IMPRIMIBLES = [
  {
    id: 'pack-stickers',
    /** Nombre que ve el cliente (carrito, checkout, mail y CRM). */
    name: 'Pack de stickers imprimibles',
    price: 12999,
    /**
     * Precio de lista TACHADO — solo display, no se cobra ni se manda al
     * servidor: el checkout cobra `price` y nada más. Mismo criterio que
     * `NEGOCIO.listPrice`, y por eso no necesita espejo (el servidor no lo
     * conoce ni tiene por qué).
     * ⚠️ Si lo cambiás, el % del cartel se recalcula solo — sale de
     * `imprimibleOff()`, no está escrito a mano en ninguna pantalla.
     */
    listPrice: 52999,
    /**
     * Cantidad de diseños del pack — es EL argumento de venta de la card.
     * ⚠️ Poné acá el número real: se muestra en la página, en el Home y en el
     * catálogo de Meta. Si lo dejás en null, la card no promete ninguna cantidad.
     */
    disenos: 5000,
    emoji: '🖨️',
    /** Formato de los archivos que recibe (se listan en la ficha del producto). */
    formatos: 'PNG y PDF listos para imprimir',
    /** Qué recibe, en una línea, para el carrito y el mail. */
    resumen: 'Archivos digitales — te llegan por mail'
  }
];

/** El pack principal: el que se muestra como card grande en /archivos-imprimibles. */
export const IMPRIMIBLE_PRINCIPAL = IMPRIMIBLES[0];

/**
 * % de descuento del pack contra su precio de lista. 0 si no tiene `listPrice`.
 * Derivado a propósito: escrito a mano, un cambio de precio dejaba el cartel
 * prometiendo un descuento que ya no existía (mismo problema que resolvió
 * `mayoristaPromoOff`).
 */
export function imprimibleOff(pack) {
  if (!pack?.listPrice || pack.listPrice <= pack.price) return 0;
  return Math.round((1 - pack.price / pack.listPrice) * 100);
}

/** Un pack digital por id (null si no existe). */
export function findImprimible(id) {
  return IMPRIMIBLES.find((p) => p.id === id) || null;
}

export function priceForSize(sizeId) {
  return SIZES.find((s) => s.id === sizeId)?.price ?? SIZES[0].price;
}

export function sizeLabel(sizeId) {
  return SIZES.find((s) => s.id === sizeId)?.label ?? sizeId;
}

/** Redondeo a entero (los precios base son redondos, así MP recibe enteros limpios). */
export const round = (n) => Math.round(n);
