/**
 * Reglas de precio y envío del lado del SERVIDOR.
 *
 * Espejo de frontend/src/config/pricing.js y frontend/src/config/site.js.
 * Existe porque los precios que llegan a create-preference vienen del navegador
 * y cualquiera puede manipularlos (DevTools/curl): acá se recalcula el precio
 * de cada item a partir de su id y se rechaza el pedido si no coincide.
 *
 * ⚠️ Si cambiás un precio o regla en el frontend, cambialo TAMBIÉN acá.
 */

// --- Espejo de frontend/src/config/pricing.js ---

// --- ESCALERA DE PACKS (spec 047, 14/12/2026) ---
// El precio de cada calco lo decide cuántas calcos lleva el pedido ENTERO.
// Mínimo 10. Si el pack siguiente cuesta lo mismo o menos que lo que suma el
// pedido, se cobra ese pack y la diferencia viaja como línea `relleno:{tamano}`
// (calcos sorpresa). Ver el comentario largo en frontend/src/config/pricing.js.
// ⚠️ ESPEJO campo por campo (desde / unitario) y función por función: lo
// verifica frontend/src/lib/escalera.test.js para cada cantidad de 1 a 1.000.
export const ESCALERA = [
  { desde: 10, unitario: 1690 },
  { desde: 25, unitario: 1196 },
  { desde: 50, unitario: 858 },
  { desde: 100, unitario: 559 },
  { desde: 250, unitario: 450 },
  { desde: 500, unitario: 424 },
  { desde: 1000, unitario: 371 }
];
export const MINIMO_CALCOS = ESCALERA[0].desde;
// El 10 % por transferencia corre desde este monto en productos, a vidriera.
export const TRANSFER_MIN_SUBTOTAL = 29900;
// Tornasolado: + $200 por calco y solo con 100 calcos o más en el pedido.
export const RECARGO_TORNASOLADO_POR_CALCO = 200;
export const TORNASOLADO_MINIMO_CALCOS = 100;
// El 9 cm salió de la web (P-2): se cotiza por WhatsApp.
export const TAMANOS_ESCALERA = ['4cm', '6cm'];
const MATERIAL_TORNASOLADO = 'vinilo-holografico';
const CALCOS_PACK_100 = 100;

// Precio de un calco con el carrito vacío (Pack Inicial). Solo lo usa el
// habitual de los packs de EPICYBER guardados; el precio real sale de la escalera.
export const SIZE_PRICES = { '4cm': ESCALERA[0].unitario, '6cm': ESCALERA[0].unitario };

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

export function calcosDeLinea(linea) {
  const q = Math.max(0, Number(linea?.quantity) || 0);
  return calcosPorUnidad(linea?.id) * q;
}

export function recargoPorCalco(lineId) {
  const parts = String(lineId || '').split(':');
  const esTornasolado =
    (parts[0] === 'custom' && parts.length >= 5 && parts[3] === MATERIAL_TORNASOLADO) ||
    (parts[0] === 'negocio' && parts[1] === MATERIAL_TORNASOLADO) ||
    (parts[0] === 'volumen' && parts[2] === MATERIAL_TORNASOLADO);
  return esTornasolado ? RECARGO_TORNASOLADO_POR_CALCO : 0;
}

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
      return parts.length >= 4 ? parts[2] : '6cm';
    default:
      return null;
  }
}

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

// Descuento por transferencia: 10 % a TODO producto del pedido —calcos,
// Polaroid, tatuajes, imprimibles— cuando los productos suman
// TRANSFER_MIN_SUBTOTAL o más a precio de vidriera (spec 047; desde el
// 5/10/2026 corría desde 1 unidad). No toca el envío. Fue 20 % del 1/10 al
// 5/10 (spec 029), 15 % del 26/9 al 1/10 (spec 027) y, antes, 10 % solo en
// calcos de catálogo y desde 10.
// ⚠️ Espejo de TRANSFER_DISCOUNT en frontend/src/config/pricing.js.
export const TRANSFER_DISCOUNT = 0.1;
const TRANSFER_PAYMENT_METHOD = 'transferencia';

// Cupones de descuento (solo calcos sueltos). El cupón de % es ACUMULABLE con
// el 20 % por transferencia: los descuentos se SUMAN (ej. transferencia 20 % +
// EPICA10 10 % = 30 % off), con un tope de seguridad para no llegar a precio
// negativo.
//
// ...salvo que el cupón sea `exclusivo` (EPI50): ese NO se acumula con nada —
// ni transferencia, ni volumen, ni promo por categoría, ni N x M por fecha— y
// `incluyeCustom` le extiende el % a los personalizados sueltos, que fuera de
// una promo N x M no participan de ningún cupón.
//
// ⚠️ Espejo de COUPONS en frontend/src/config/pricing.js, campo por campo
// (`discount`, `exclusivo`, `incluyeCustom`, `activa`). Se exporta para que
// promoPricing.test.js pueda comparar las dos tablas: si cambiás un cupón en un
// solo lado, el test falla antes de que lo haga un checkout real.
export const COUPONS = {
  EPICA10: { discount: 0.1 },
  EPI50: { discount: 0.5, exclusivo: true, incluyeCustom: true, activa: true }
};
const MAX_STICKER_DISCOUNT = 0.9;

// Cupones de BUNDLE (N x M sobre calcos de catálogo + personalizados: cada
// `buy` unidades, las `buy - pay` más baratas gratis). Un bundle NO es
// acumulable con ningún %: con uno aplicado no corren el % por transferencia
// ni otro cupón, y pisa a la promo 3x2 por fecha si estuviera vigente.
//
// HOY NO HAY NINGUNO VIVO: EMOJI50 (2x1 por mensaje privado) venció el
// 4/8/2026 y se sacó. El motor queda: agregar `{ CODIGO: { buy, pay } }` acá y
// en COUPONS del frontend alcanza para prender otro.
// ⚠️ Espejo de los cupones con `bundle` en frontend/src/config/pricing.js.
export const COUPON_BUNDLES = {};

// Vencimiento de cada cupón (hora Argentina, inclusive). Pasado ese instante el
// cupón se trata como inexistente: no descuenta nada acá y el frontend tampoco
// lo aplica. Sin entrada, el cupón no vence nunca (es el caso de EPICA10 y EPI50).
// ⚠️ Espejo de `endsAt` en COUPONS del frontend (lo verifica promoPricing.test.js).
export const COUPON_ENDS_MS = {};

/**
 * ¿El cupón está vigente? Además del vencimiento mira el interruptor manual
 * `activa`, que es lo único que apaga un cupón sin fecha (EPI50).
 * ⚠️ Apagarlo SOLO en el frontend deja al servidor aceptando el precio con
 * descuento: hay que ponerlo en false en los DOS lados.
 */
export function isCouponActive(code, now = Date.now()) {
  const normalized = String(code || '').trim().toUpperCase();
  if (COUPONS[normalized]?.activa === false) return false;
  const end = COUPON_ENDS_MS[normalized];
  return !Number.isFinite(end) || now <= end;
}

// --- Espejo de la PROMO 3x2 de frontend/src/config/pricing.js ---
// "3x2 en TODAS las calcos": cada 3 calcos elegibles (sticker + custom), la más
// barata gratis.
//
// ⚠️ SIN FECHA DE FIN desde la spec 017 (7/9/2026). `null` en las dos puntas =
// arranca al deployar y no vence; se apaga con PROMO_ACTIVA. `Date.parse(null)`
// da NaN, y por eso el predicado pasó a `promoVigente()`: el viejo exigía
// Number.isFinite en las dos puntas y habría dejado la promo apagada para
// siempre.
//
// ⚠️ ACUMULA con el % por transferencia Y con los cupones de %. Esto CAMBIÓ
// el 7/9/2026: hasta la spec 017 un cupón no sumaba nada mientras la promo
// corría. Por eso PROMO_PERCENT_CAP pasó de 0.1 a 0.2, a 0.25 con la spec 027
// (26/9/2026) y a 0.3 con la 029 (1/10/2026): tiene que entrar el 20 % de
// transferencia más el 10 % de EPICA10.
// ⚠️ Si cambiás algo acá, cambialo TAMBIÉN en el frontend. El test
// src/lib/promoPricing.test.js verifica la paridad.
//
// APAGADA desde el 1/10/2026, "hasta nuevo aviso" (Mariano). Espejo de
// PROMO_3X2.activa: un lado prendido y el otro no rechaza todo checkout con
// 3 calcos o más (`price_mismatch`).
export const PROMO_ACTIVA = false;
export const PROMO_START_MS = Date.parse('2026-09-07T00:00:00-03:00');
export const PROMO_END_MS = Date.parse(null);
const PROMO_BUY = 3;
const PROMO_PAY = 2;
export const PROMO_PERCENT_CAP = 0.3;

// Espejo de promoVigente() del frontend: una punta ausente (NaN) significa "sin
// límite de ese lado".
export function promoVigente({ activa = true, startMs, endMs }, now = Date.now()) {
  if (!activa) return false;
  if (Number.isFinite(startMs) && now < startMs) return false;
  if (Number.isFinite(endMs) && now > endMs) return false;
  return true;
}

export function isPromoActive(now = Date.now()) {
  return promoVigente({ activa: PROMO_ACTIVA, startMs: PROMO_START_MS, endMs: PROMO_END_MS }, now);
}

// 3x2 sobre una bolsa de unidades elegibles: se regalan las (buy-pay) más
// baratas por cada `buy`. Devuelve keepFraction = fracción del subtotal elegible
// que SE PAGA (se aplica uniforme a cada línea → precio por unidad positivo,
// verificable idéntico en el cliente; MP no admite líneas negativas).
export function promo3x2(unitBasePrices, buy = PROMO_BUY, pay = PROMO_PAY) {
  const n = unitBasePrices.length;
  const eligibleBase = unitBasePrices.reduce((a, b) => a + b, 0);
  const freeUnits = Math.floor(n / buy) * (buy - pay);
  if (eligibleBase <= 0 || freeUnits <= 0) {
    return { freeUnits: 0, discount: 0, keepFraction: 1 };
  }
  const sorted = [...unitBasePrices].sort((a, b) => a - b);
  let discount = 0;
  for (let k = 0; k < freeUnits; k++) discount += sorted[k];
  return { freeUnits, discount, keepFraction: (eligibleBase - discount) / eligibleBase };
}
// --- Espejo de la PROMO 2x1 POR CATEGORÍA de frontend/src/config/pricing.js ---
// Cada 2 calcos de estas categorías, la más barata gratis. Convive con el 3x2
// general: `repartoPromos` decide en qué bolsa conviene poner cada unidad.
//
// ⚠️ Si agregás o sacás una categoría acá y no en el frontend, TODO checkout
// con un calco de esa categoría se rechaza con price_mismatch.
export const CATEGORIAS_2X1 = ['anime', 'argentina', 'disney', 'frases'];
// APAGADA desde el 1/10/2026, "hasta nuevo aviso" (Mariano), igual que el 3x2.
// Espejo de PROMO_2X1.activa: un lado solo prendido rechaza todo checkout con
// 2 calcos de estas categorías (`price_mismatch`).
export const PROMO_2X1_ACTIVA = false;
export const PROMO_2X1_START_MS = Date.parse('2026-09-07T00:00:00-03:00');
export const PROMO_2X1_END_MS = Date.parse(null);
const PROMO_2X1_BUY = 2;
const PROMO_2X1_PAY = 1;

export function is2x1Active(now = Date.now()) {
  return promoVigente(
    { activa: PROMO_2X1_ACTIVA, startMs: PROMO_2X1_START_MS, endMs: PROMO_2X1_END_MS },
    now
  );
}

/** ¿Esta línea entra en el 2x1 por categoría? Se decide por el id, como Argentina. */
export function esPromo2x1(lineId, now = Date.now()) {
  if (!is2x1Active(now)) return false;
  const parts = String(lineId || '').split(':');
  if (parts[0] !== 'sticker') return false;
  return CATEGORIAS_2X1.includes(categoriaDeStickerId(parts[1]));
}

/**
 * Reparte las unidades elegibles entre el 2x1 por categoría y el 3x2 general,
 * quedándose con el reparto que MÁS le conviene al cliente.
 *
 * ⚠️ ESPEJO LITERAL de repartoPromos() en frontend/src/config/pricing.js. Mismo
 * orden de recorrido de `k`, mismos dos candidatos por `k`, y el desempate es
 * `>` (gana el primero encontrado) — con `>=` de un lado y `>` del otro, dos
 * repartos empatados podrían devolver `freeUnits` distintos.
 *
 * POR QUÉ NO ES "2x1 primero y el sobrante al 3x2": esa regla deja que agregar
 * un calco BAJE el total hasta $800. Ver el comentario largo del frontend y
 * specs/017-todas-las-ofertas/design.md §11.
 *
 * `g2x1` / `g3x2` en null = esa promo no corre. Se pasan desde afuera para que
 * los dos lados puedan decidir la vigencia con su propio reloj y esta función
 * quede pura.
 */
export function repartoPromos({ unidadesCategoria = [], unidadesResto = [], g2x1, g3x2 }) {
  const base = [...unidadesCategoria, ...unidadesResto].reduce((a, c) => a + c, 0);
  const vacio = { freeUnits: 0, discount: 0, keepFraction: 1 };

  if (!g2x1) {
    if (!g3x2) return vacio;
    const r = promo3x2([...unidadesCategoria, ...unidadesResto], g3x2.buy, g3x2.pay);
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
      const r1 = promo3x2(pick, g2x1.buy, g2x1.pay);
      const r2 = g3x2
        ? promo3x2([...unidadesResto, ...rest], g3x2.buy, g3x2.pay)
        : { freeUnits: 0, discount: 0 };
      const discount = r1.discount + r2.discount;
      if (discount > mejor.discount) {
        mejor = { freeUnits: r1.freeUnits + r2.freeUnits, discount };
      }
    }
  }

  return { ...mejor, keepFraction: base > 0 ? (base - mejor.discount) / base : 1 };
}

// --- Ventana del cupón de bienvenida (espejo de la spec 017) ---
// EPICA10 vence 10 minutos después de que el popup lo entrega. Es POR USUARIO,
// así que el instante de emisión viaja en el payload (`couponIssuedAt`).
//
// ⚠️ ESE DATO LO MANDA EL CLIENTE Y ES FALSIFICABLE. Está aceptado
// explícitamente (decisión de Mariano, 7/9/2026): hoy EPICA10 no vence nunca,
// así que quien edite localStorage no queda mejor de lo que ya está. ESTA
// VALIDACIÓN NO ES UN CONTROL DE SEGURIDAD — ataja el caso honesto y nada más.
//
// La tolerancia es para no rechazarle la compra a alguien con el reloj corrido,
// que en celulares es común. El frontend valida SIN tolerancia, así la pantalla
// nunca promete un descuento que acá se caiga.
export const CUPON_VENTANA_MS = 10 * 60 * 1000;
export const CUPON_TOLERANCIA_MS = 60 * 1000;
export const CUPONES_CON_VENTANA = ['EPICA10'];

export function cuponTieneVentana(code) {
  return CUPONES_CON_VENTANA.includes(String(code || '').trim().toUpperCase());
}

/**
 * ¿La ventana de este cupón sigue abierta?
 * `emitidoEn` ausente = no vino del popup (lo tipearon a mano o vino por URL):
 * no hay ventana que controlar y el cupón vale.
 */
export function ventanaCuponAbierta(emitidoEn, now = Date.now(), tolerancia = CUPON_TOLERANCIA_MS) {
  const ts = Number(emitidoEn);
  if (!Number.isFinite(ts)) return true;
  if (ts > now + tolerancia) return false; // emisión en el futuro: no se cree
  return now - ts <= CUPON_VENTANA_MS + tolerancia;
}

const WHOLESALE_QTY = 100; // pack mayorista: MÍNIMO 100 calcos (sin tope), 50 % off
const WHOLESALE_DISCOUNT = 0.5;

// --- Espejo de la PROMO MAYORISTA 100 × $39.999 de frontend/src/config/pricing.js ---
// Pack de EXACTAMENTE 100 calcos (los diseños que quiera el cliente, catálogo y/o
// propios) a precio fijo, SOLO en 4 y 6 cm y solo hasta MAYORISTA100_END_MS.
// La línea es `pack:mayorista100:{size}:{ts}` con quantity = 1 (1 línea = 1 pack).
// No confundir con la promo NEGOCIO (100u de un solo diseño en 6 cm).
// ⚠️ Si cambiás algo acá, cambialo TAMBIÉN en el frontend (lo verifica promoPricing.test.js).
// ⚠️ Sin fecha de fin desde la spec 017 (antes: 14/8/2026). Se apaga con
// MAYORISTA100_ACTIVA. Espejo de PROMO_MAYORISTA_100 del frontend.
export const MAYORISTA100_START_MS = Date.parse('2026-09-07T00:00:00-03:00');
export const MAYORISTA100_END_MS = Date.parse(null);
export const MAYORISTA100_PRICE = 52999;
export const MAYORISTA100_QTY = 100;
export const MAYORISTA100_SIZES = ['4cm', '6cm'];
// Interruptor manual, espejo de PROMO_MAYORISTA_100.activa del frontend. Apagar
// la promo SOLO en el frontend deja al servidor aceptando la línea del pack.
// APAGADA el 14/12/2026 (spec 047): una línea `pack:mayorista100` guardada se
// cobra por escalera (100 calcos) en `lineBase`.
export const MAYORISTA100_ACTIVA = false;

export function isMayorista100Active(now = Date.now()) {
  return promoVigente(
    { activa: MAYORISTA100_ACTIVA, startMs: MAYORISTA100_START_MS, endMs: MAYORISTA100_END_MS },
    now
  );
}

// --- Espejo de la PROMO ARGENTINA 50 % de frontend/src/config/pricing.js ---
// Lunes 17, martes 18 y miércoles 19 de agosto de 2026: los calcos de catálogo
// de la categoría `argentina` a mitad de precio.
//
// Es la única promo con FECHA DE INICIO: antes del lunes el precio válido sigue
// siendo el de lista, así que se miran las DOS puntas.
//
// ACUMULA con el % por transferencia y con el cupón (los % se suman), con el
// tope MAX_STICKER_DISCOUNT.
// ⚠️ Si cambiás el %, la categoría o las fechas, cambialo TAMBIÉN en el
// frontend (lo verifica promoPricing.test.js).
export const ARGENTINA_CATEGORIA = 'argentina';
export const ARGENTINA_DISCOUNT = 0.5;
export const ARGENTINA_START_MS = Date.parse('2026-08-17T00:00:00-03:00');
export const ARGENTINA_END_MS = Date.parse('2026-08-19T23:59:59-03:00');
// Interruptor manual, espejo de PROMO_ARGENTINA.activa del frontend.
export const ARGENTINA_ACTIVA = true;

export function isArgentinaActive(now = Date.now()) {
  return (
    ARGENTINA_ACTIVA &&
    Number.isFinite(ARGENTINA_START_MS) &&
    Number.isFinite(ARGENTINA_END_MS) &&
    now >= ARGENTINA_START_MS &&
    now <= ARGENTINA_END_MS
  );
}

/**
 * La categoría de un id de calco: `argentina-72` → `argentina`.
 * Se saca el ÚLTIMO tramo `-{número}`: varias categorías tienen guiones propios
 * (`autos-y-motos-127`), así que partir por el primero daría `autos`.
 */
export function categoriaDeStickerId(stickerId) {
  return String(stickerId || '').replace(/-\d+$/, '');
}

/** ¿Esta línea entra en la promo de Argentina ahora mismo? Se decide por el id. */
export function esPromoArgentina(lineId, now = Date.now()) {
  if (!isArgentinaActive(now)) return false;
  const parts = String(lineId || '').split(':');
  if (parts[0] !== 'sticker') return false;
  return categoriaDeStickerId(parts[1]) === ARGENTINA_CATEGORIA;
}

// --- NO hay packs con el envío incluido (espejo del bloque homónimo del front) ---
// El envío gratis se gana SOLO cruzando el umbral de la zona. Existió un
// FREE_SHIPPING_PACK_TYPES que lo ponía en 0 por tener una línea de pack en el
// carrito: con eso, la promo de 100 calcos a $39.999 viajó gratis a Buenos
// Aires. Ver el comentario largo en frontend/src/config/pricing.js antes de
// reponer cualquier atajo parecido.
const PERSONALIZADOS_MIN = 10; // personalizados: mínimo 10 calcos, 10 % off
const PERSONALIZADOS_DISCOUNT = 0.1;
const NEGOCIO_PRICE = 52999; // promo negocio: 100u 6 cm precio fijo, 1 por línea
export const FIXED_PRICES = {
  'tatuajes-hoja': 16000,
  // Recargo del Vinilo Holográfico en /personalizados (spec 023, enmiendas
  // 22/9 y 26/9/2026) — espejo de RECARGO_HOLOGRAFICO.precio en
  // frontend/src/config/personalizados.js. Es un cobro FIJO POR PACK DE 100
  // (desde el 26/9; antes era por diseño): viaja como su propia línea
  // (`fixed:material-holografico:{ts}`, quantity SIEMPRE 1), nunca como parte
  // del precio del pack. Ver el bloque "Espejo de personalizados" más abajo
  // para la validación cruzada que exige esta línea junto al pack.
  'material-holografico': 20000,
  // Fotos Polaroid x10 por tamaño Y material — espejo de POLAROID_SIZES del
  // frontend (`price` y `priceIman`). Imantadas = +$750 por foto = +$7.500 por
  // pack, igual en los tres tamaños (spec 029).
  // ⚠️ Si agregás o cambiás uno, cambialo TAMBIÉN en frontend/src/config/pricing.js:
  // lo verifica frontend/src/lib/promoPricing.test.js en los dos sentidos.
  'polaroid-x10-5x8': 12000,
  'polaroid-x10-7x10': 16000,
  'polaroid-x10-9x13': 20000,
  'polaroid-x10-5x8-iman': 19500,
  'polaroid-x10-7x10-iman': 23500,
  'polaroid-x10-9x13-iman': 27500
};

// --- Descuento por volumen de las Polaroid (spec 019) ---
// Desde 2 packs (20 fotos) el precio POR PACK baja $3.000, o sea $300 por foto (spec 029; $2.500 desde la 027, antes $2.000).
// Corre en comunes e imantadas por igual y ESCALA: 3 packs pagan 3 × el precio
// ya descontado, no vuelven al precio pleno.
// Es el único producto de precio fijo cuyo precio depende de la cantidad, y por
// eso se decide acá adentro y no en la tabla: la tabla guarda precios de lista.
// ⚠️ Espejo de descuentoPolaroidVolumen() en frontend/src/config/pricing.js.
export const POLAROID_VOLUMEN_MIN_PACKS = 2;
export const POLAROID_VOLUMEN_OFF_PACK = 3000;
const POLAROID_PREFIX = 'polaroid-x10-';

// --- Espejo de IMPRIMIBLES en frontend/src/config/pricing.js (producto DIGITAL) ---
// Packs de archivos que se entregan POR MAIL. Precio FIJO siempre: la línea
// `digital:{id}` nunca es `discountable` (ningún cupón, ni el 10 % por
// transferencia, ni las promos N x M la tocan) y NO suma para el envío gratis
// (ver `physicalTotal` en validateAndPriceOrder). Cantidad: exactamente 1.
// ⚠️ Si cambiás un precio acá, cambialo TAMBIÉN en el frontend
// (lo verifica frontend/src/lib/promoPricing.test.js).
export const DIGITAL_PRICES = {
  'pack-stickers': 12999
};

/** true si TODAS las líneas del pedido son archivos digitales (no hay nada que enviar). */
export function isDigitalOnly(items) {
  return (
    Array.isArray(items) &&
    items.length > 0 &&
    items.every((i) => String(i?.id ?? '').startsWith('digital:'))
  );
}

// --- Espejo de frontend/src/config/personalizados.js (calcos personalizados) ---
// Un calco personalizado vale lo MISMO que uno del catálogo, según su tamaño:
//   unitario = SIZE_PRICES[tamaño]
// No hay mínimo de compra (antes eran 10 unidades). El test
// frontend/src/lib/precioPersonalizados.test.js lo verifica.
//
// MATERIAL (enmienda 22/9/2026, spec 023 §7.9): Vinilo Blanco y DTF UV no
// tocan el precio de arriba. Vinilo Holográfico NO existe como calco suelta
// (enmienda 26/9/2026, Mariano: "la compra mínima para HOLOGRÁFICOS es de 100
// calcos"): se vende solo como pack de 100 en 4 o 6 cm, repartidas entre los
// diseños — una línea `negocio:vinilo-holografico:{tamano}:{ts}` a
// NEGOCIO_PRICE + su recargo `fixed:material-holografico:{ts}` (ver la rama
// `negocio` de `lineBase`). Por eso la rama `custom` rechaza el holográfico.
//
// Allowlist de materiales válidos — mismos ids que MATERIALES en el frontend.
const CUSTOM_MATERIALES = ['vinilo-blanco', 'dtf-uv', 'vinilo-holografico'];
const CUSTOM_MATERIAL_POR_DEFECTO = 'vinilo-blanco';
const CUSTOM_MATERIAL_HOLOGRAFICO = 'vinilo-holografico';
// Id del recargo fijo del holográfico de antes de la spec 047: se rechaza.
const CUSTOM_RECARGO_ID = 'material-holografico';

/**
 * Material de una línea `custom:{tamano}:{corte}:{ts}` (4 segmentos, formato
 * de antes de esta enmienda — el default, Vinilo Blanco sin recargo) o
 * `custom:{tamano}:{corte}:{material}:{ts}` (5 segmentos, con material
 * explícito). El id del DISEÑO es siempre el último segmento en los dos casos.
 * @returns {{ material: string, disenoId: string } | null} `null` si el
 *   material del quinto formato no está en la allowlist
 */
function customMaterialYDiseno(parts) {
  if (parts.length >= 5) {
    const material = parts[3];
    if (!CUSTOM_MATERIALES.includes(material)) return null;
    return { material, disenoId: parts[parts.length - 1] };
  }
  return { material: CUSTOM_MATERIAL_POR_DEFECTO, disenoId: parts[parts.length - 1] };
}

// La escala por volumen de la spec 032 se retiró con la spec 047: una línea
// `volumen:` guardada se cobra por escalera según su cantidad.

// --- EPICYBER WEEK 2026 (spec 036) ---
// ⚠️ ESPEJO de CYBER en frontend/src/config/pricing.js, campo por campo: prender
// un solo lado rechaza todo checkout con un pack de campaña. Lo verifica
// frontend/src/lib/epicyber.test.js, que además prende los dos objetos y corre
// el flujo completo: por eso es un objeto y no constantes sueltas.
//
// La línea es `pack:cyber:{tamano}:{cantidad}:{ts}`. Fuera de ventana, o sin
// aprobar, vale el HABITUAL: un carrito guardado no se traba y un precio de
// campaña vencido se rechaza con `price_mismatch`.
//
// No hay vista previa de este lado, a propósito: es lo que hace seguro el
// `?epicyber=preview` del frontend en producción.
export const CYBER = {
  activa: true,
  startMs: Date.parse('2026-11-02T00:00:00-03:00'),
  endMs: Date.parse('2026-11-08T23:59:59-03:00'),
  sizes: ['4cm', '6cm'],
  packs: {
    10: { price: 9990, aprobado: true },
    15: { price: 11990, aprobado: true },
    20: { price: 12990, aprobado: true },
    25: { price: 14990, aprobado: true },
    30: { price: 15990, aprobado: true },
    40: { price: 18990, aprobado: true },
    50: { price: 21990, aprobado: true },
    100: { price: 39900, aprobado: true },
    200: { price: 74900, aprobado: true },
    300: { price: 104900, aprobado: true },
    500: { price: 164900, aprobado: true }
  }
};

export function isCyberActive(now = Date.now()) {
  return (
    Object.values(CYBER.packs).some((p) => p.aprobado) &&
    promoVigente({ activa: CYBER.activa, startMs: CYBER.startMs, endMs: CYBER.endMs }, now)
  );
}

// Lo que cobra la escalera por esas calcos (spec 047). Ver el porqué en
// precioHabitualPack() del frontend.
export function precioHabitualPack({ qty, size }) {
  if (!CYBER.sizes.includes(size) || !CYBER.packs[qty]) return null;
  return cotizarCalcos(qty).total;
}

export function precioPackCyber({ qty, size }, now = Date.now()) {
  const habitual = precioHabitualPack({ qty, size });
  if (habitual === null) return null;
  const pack = CYBER.packs[qty];
  return isCyberActive(now) && pack.aprobado ? pack.price : habitual;
}

// --- Espejo de frontend/src/config/site.js (envío) ---
// ⚠️ El test frontend/src/lib/envio.test.js verifica que estos números sean los
// mismos que los de frontend/src/config/site.js.
export const FREE_SHIPPING_THRESHOLD_ROSARIO = 35000;
// Envío gratis a TODO EL PAÍS (ciudades próximas + interior) desde este monto.
// En Rosario manda el umbral de arriba, que es más bajo. $55.000 desde el
// 1/10/2026 (spec 029, enmienda): ver el porqué en config/site.js.
export const FREE_SHIPPING_THRESHOLD_NATIONAL = 55000;
const SHIPPING_COST = { rosario: 4500, nearby: 6500, interior: 8500 }; // rosario=motomensajería, interior=Correo Argentino
const NEARBY_CITIES = ['funes', 'granadero baigorria', 'villa gobernador galvez'];

// --- Límites anti-abuso del payload ---
// El configurador de /personalizados agrega UNA línea por diseño subido y admite
// hasta ARCHIVO.maxArchivos (100) archivos por pedido, así que el tope tiene que
// dejar pasar esas 100 líneas más los calcos de catálogo del mismo carrito.
// ⚠️ Si sube el tope de archivos del frontend, subí este también.
const MAX_LINES = 130;
const MAX_QTY_PER_LINE = 1000;
const MAX_TITLE_LENGTH = 150;

const round = Math.round;

function normalize(str) {
  return (str || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function shippingZone(city, province) {
  const c = normalize(city);
  const p = normalize(province);
  if (p === 'santa fe') {
    if (c === 'rosario') return 'rosario';
    if (NEARBY_CITIES.includes(c)) return 'nearby';
  }
  return 'interior';
}

export function calculateShipping({ method, subtotal = 0, city, province }) {
  // 'digital' = el pedido es solo archivos: no hay nada que despachar.
  // No hay tercer caso: ningún pack, promo ni cupón saltea los umbrales.
  if (method === 'retiro' || method === 'digital') return 0;
  const zone = shippingZone(city, province);
  if (zone === 'rosario') {
    return subtotal >= FREE_SHIPPING_THRESHOLD_ROSARIO ? 0 : SHIPPING_COST.rosario;
  }
  // Resto del país (ciudades próximas + interior): gratis desde el umbral nacional.
  if (subtotal >= FREE_SHIPPING_THRESHOLD_NATIONAL) return 0;
  return SHIPPING_COST[zone];
}

export function shippingMethodLabel(method, city, province) {
  if (method === 'digital') return 'Entrega por email';
  if (method === 'retiro') return 'Retiro en Rosario';
  const zone = shippingZone(city, province);
  if (zone === 'rosario') return 'Envío a Rosario';
  if (zone === 'nearby') return 'Envío a ciudad próxima';
  return 'Envío al resto del país';
}

/**
 * Forma de una línea según su id, y su precio de LISTA por unidad si no es una
 * línea de calcos. Los ids los genera el frontend con estructura fija:
 *   sticker:{stickerId}:{tamano} · custom:{tamano}:{corte}[:{material}]:{ts}
 *   relleno:{tamano} (spec 047) · fixed:{productId}[:{ts}] · digital:{packId}
 *   y, solo en carritos guardados: pack:{tipo}:{tamano}:… · negocio:… · volumen:…
 *
 * SPEC 047: las líneas de CALCOS no traen precio propio. Devuelven
 * `calcosPorUnidad` y `recargo`, y `validateAndPriceOrder` les pone la `base`
 * cuando ya sabe cuántas calcos lleva el pedido entero (escalera). Las líneas
 * viejas de pack ya no las crea ninguna pantalla: se cobran por escalera.
 *
 * `discountable` marca las líneas que participan del cupón de % y de las
 * promos N x M: catálogo, personalizadas y el relleno. Las demás solo tienen
 * la transferencia.
 *
 * @returns {{ kind: string, discountable: boolean, base?: number,
 *   calcosPorUnidad?: number, recargo?: number, material?: string } | { error: string }}
 */
function lineBase(id, quantity) {
  const parts = String(id).split(':');
  const kind = parts[0];
  const tamano = tamanoDeLinea(id);
  const calcos = calcosPorUnidad(id);
  const tamanoInvalido = () =>
    tamano === '9cm'
      ? { error: 'el 9 cm ahora se pide por WhatsApp — sacalo del carrito y recargá la página' }
      : { error: `tamaño inválido en "${id}"` };
  const deCalcos = (extra) => {
    if (!TAMANOS_ESCALERA.includes(tamano)) return tamanoInvalido();
    if (!Number.isInteger(calcos) || calcos < 1 || calcos > MAX_QTY_PER_LINE)
      return { error: `cantidad inválida en "${id}"` };
    return { kind, calcosPorUnidad: calcos, recargo: recargoPorCalco(id), ...extra };
  };

  if (kind === 'sticker') return deCalcos({ discountable: true });

  // relleno:{tamano} — las calcos sorpresa que completan el pack. Su cantidad
  // exacta se valida en `validateAndPriceOrder`, contra la escalera.
  if (kind === 'relleno') {
    if (parts.length !== 2) return { error: `item desconocido "${id}"` };
    return deCalcos({ discountable: true });
  }

  // custom:{tamano}:{corte}:{ts} (Vinilo Blanco) o custom:{tamano}:{corte}:{material}:{ts}.
  // El tornasolado lleva recargo por calco y solo vale con 100+ calcos en el
  // pedido (se valida con el total, más abajo).
  if (kind === 'custom') {
    const matDiseno = customMaterialYDiseno(parts);
    if (!matDiseno) return { error: `material inválido en "${id}"` };
    return deCalcos({ discountable: true, material: matDiseno.material });
  }

  // Carritos guardados de antes de la spec 047 (promo x100, mayorista 50 %,
  // personalizados 10 %, EPICYBER): se cobran por escalera según sus calcos.
  if (kind === 'pack') {
    if (!calcos) return { error: `tipo de pack desconocido en "${id}"` };
    if ((parts[1] === 'cyber' || parts[1] === 'mayorista100') && quantity !== 1)
      return { error: 'pack: 1 unidad por línea' };
    return deCalcos({ discountable: false });
  }

  // negocio:{ts} · negocio:{material}:{ts} · negocio:vinilo-holografico:{tamano}:{ts}
  // (Promo Negocio y pack holográfico, retirados por la spec 047): 100 calcos.
  if (kind === 'negocio') {
    if (quantity !== 1) return { error: 'promo negocio: 1 unidad por línea' };
    if (parts.length >= 4 && parts[1] !== CUSTOM_MATERIAL_HOLOGRAFICO)
      return { error: `material inválido en "${id}"` };
    if (parts.length === 3 && !CUSTOM_MATERIALES.includes(parts[1]))
      return { error: `material inválido en "${id}"` };
    return deCalcos({ discountable: false });
  }

  // volumen:{tamano}:{material}:{cantidad}:{ts} (escala de la spec 032, retirada).
  if (kind === 'volumen') {
    if (quantity !== 1) return { error: 'escala por volumen: 1 unidad por línea' };
    if (!CUSTOM_MATERIALES.includes(parts[2])) return { error: `material inválido en "${id}"` };
    return deCalcos({ discountable: false });
  }

  if (kind === 'fixed') {
    // El recargo fijo del holográfico ($20.000 por pack) se reemplazó por el
    // recargo POR CALCO del tornasolado (spec 047). El carrito lo saca solo al
    // cargar; si llega igual, es un carrito desactualizado.
    if (parts[1] === CUSTOM_RECARGO_ID) {
      return { error: 'el recargo tornasolado ahora va en cada calco — recargá la página' };
    }
    const price = FIXED_PRICES[parts[1]];
    if (!price) return { error: `producto desconocido "${id}"` };
    // Las Polaroid son el único producto fijo con precio por cantidad: desde 2
    // packs (20 fotos) el pack baja. `discountable` sigue en false —esto NO es
    // un descuento del carrito—: es el precio de lista de esa cantidad.
    const off =
      String(parts[1]).startsWith(POLAROID_PREFIX) && quantity >= POLAROID_VOLUMEN_MIN_PACKS
        ? POLAROID_VOLUMEN_OFF_PACK
        : 0;
    return { base: price - off, kind, discountable: false };
  }

  // digital:{packId} — pack de archivos imprimibles. Precio fijo, sin descuentos
  // y SIEMPRE 1 unidad: el mismo archivo dos veces no es un pedido válido.
  if (kind === 'digital') {
    const price = DIGITAL_PRICES[parts[1]];
    if (!price) return { error: `archivo digital desconocido "${id}"` };
    if (quantity !== 1) return { error: 'archivos imprimibles: 1 unidad por línea' };
    return { base: price, kind, discountable: false };
  }

  return { error: `item desconocido "${id}"` };
}

/**
 * Valida y re-precia un pedido completo con las reglas del servidor.
 * Nunca confía en unit_price ni en shipping.cost del cliente.
 *
 * @param {{ items: Array<{id, title, quantity, unit_price}>, shipping?: object, paymentMethod?: string, couponCode?: string, couponIssuedAt?: number }} payload
 * @returns {{ ok: true, items: Array, itemsTotal: number, shippingCost: number,
 *             shippingMethod: string, methodValue: string, couponApplied: string|null }
 *          | { ok: false, error: string, detail?: string }}
 */
export function validateAndPriceOrder({ items, shipping, paymentMethod, couponCode, couponIssuedAt }) {
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: 'items_empty' };
  }
  if (items.length > MAX_LINES) {
    return { ok: false, error: 'too_many_lines', detail: `máximo ${MAX_LINES} líneas` };
  }

  // Normalizar y validar formas básicas antes de calcular precios.
  const clean = [];
  for (const raw of items) {
    const id = String(raw?.id ?? '');
    const title = String(raw?.title ?? '').slice(0, MAX_TITLE_LENGTH).trim();
    const quantity = Number(raw?.quantity);
    const unitPrice = Number(raw?.unit_price);
    if (!id || !title) return { ok: false, error: 'item_invalid', detail: `item sin id/título` };
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY_PER_LINE) {
      return { ok: false, error: 'quantity_invalid', detail: `cantidad inválida en "${id}"` };
    }
    if (!Number.isFinite(unitPrice)) {
      return { ok: false, error: 'price_invalid', detail: `precio inválido en "${id}"` };
    }
    clean.push({ id, title, quantity, unitPrice });
  }

  // Pre-pass: forma de cada línea (y precio, si no es de calcos).
  const bases = [];
  for (const item of clean) {
    const lb = lineBase(item.id, item.quantity);
    if (lb.error) {
      return { ok: false, error: 'item_invalid', detail: lb.error };
    }
    bases.push(lb);
  }

  // --- Escalera (spec 047) --------------------------------------------------
  // Las calcos se cuentan SIN el relleno: si contara, alguien podría mandar
  // relleno de más para bajar de escalón o llegar al mínimo.
  const sinRelleno = clean.filter((i) => !i.id.startsWith('relleno:'));
  const rellenos = clean.filter((i) => i.id.startsWith('relleno:'));
  const calcos = sinRelleno.reduce((a, i) => a + calcosDeLinea(i), 0);
  if (calcos > 0 && calcos < MINIMO_CALCOS) {
    const faltan = MINIMO_CALCOS - calcos;
    return {
      ok: false,
      error: 'below_minimum',
      detail: `El pedido mínimo es de ${MINIMO_CALCOS} calcos: ${faltan === 1 ? 'te falta 1' : `te faltan ${faltan}`}.`
    };
  }
  const cot = cotizarCalcos(calcos);
  // El relleno tiene que ser EXACTAMENTE el que da la escalera, en el tamaño
  // que da `tamanoRelleno`: ni de más (calcos baratas) ni de menos (un pack
  // cobrado sin entregar sus calcos).
  const rellenoOk =
    cot.relleno > 0
      ? rellenos.length === 1 &&
        rellenos[0].id === `relleno:${tamanoRelleno(sinRelleno)}` &&
        rellenos[0].quantity === cot.relleno
      : rellenos.length === 0;
  if (!rellenoOk) {
    return { ok: false, error: 'relleno_invalido', detail: 'Tu pack cambió — recargá la página.' };
  }
  if (cot.cobradas < TORNASOLADO_MINIMO_CALCOS && bases.some((b) => b.recargo > 0)) {
    return {
      ok: false,
      error: 'item_invalid',
      detail: `el tornasolado va en pedidos de ${TORNASOLADO_MINIMO_CALCOS} calcos o más — recargá la página`
    };
  }
  for (const b of bases) {
    if (b.calcosPorUnidad) b.base = b.calcosPorUnidad * (cot.unitario + b.recargo);
  }
  // Vidriera = antes de cupón y transferencia. Decide el umbral de la
  // transferencia (todos los productos) y el del envío gratis (solo físicos).
  const subtotalVidriera = clean.reduce((a, i, idx) => a + bases[idx].base * i.quantity, 0);
  const fisicoVidriera = clean.reduce(
    (a, i, idx) => (bases[idx].kind === 'digital' ? a : a + bases[idx].base * i.quantity),
    0
  );

  // Cupón: el de % es ACUMULABLE con el descuento por transferencia (se SUMAN)
  // y no requiere umbral de cantidad ni medio de pago. El de bundle (2x1) y el
  // `exclusivo` (EPI50) NO se acumulan con nada: anulan todos los %.
  // Un cupón vencido o apagado (`activa: false`) es como si no existiera.
  const rawCoupon = String(couponCode || '').trim().toUpperCase();
  // Ventana por usuario (spec 017): pasados los 10 min desde que el popup lo
  // entregó, EPICA10 deja de descontar. Un cupón vencido NO rechaza el pedido:
  // se ignora y se cobra sin él. Rechazar dejaría a alguien sin poder comprar
  // por un descuento, que es exactamente lo contrario de lo que se busca.
  const ventanaOk = !cuponTieneVentana(rawCoupon) || ventanaCuponAbierta(couponIssuedAt);
  const normalizedCoupon = isCouponActive(rawCoupon) && ventanaOk ? rawCoupon : '';
  const coupon = COUPONS[normalizedCoupon] || null;
  const bundle = COUPON_BUNDLES[normalizedCoupon] || null;
  // ⚠️ DESDE LA SPEC 017 el cupón de % SÍ se acumula con la promo N x M (antes
  // quedaba anulado). Ver el aviso en el bloque de PROMO_ACTIVA.
  const promoActive = isPromoActive();
  const promo2x1Active = is2x1Active();
  const algunaPromoNxM = promoActive || promo2x1Active;
  const couponDiscount = bundle ? 0 : coupon?.discount || 0;
  const couponApplied = bundle || couponDiscount > 0 ? normalizedCoupon : null;
  // `anulaTodo` = este cupón es el ÚNICO descuento que corre. Espejo de
  // couponAnulaTodo() del frontend. Los tres usos de abajo (volumen, agrupación
  // N x M y promo por categoría) preguntaban `!bundle`: ahora el cupón
  // exclusivo entra por la misma puerta en vez de tener su propio camino.
  const anulaTodo = Boolean(bundle) || Boolean(coupon?.exclusivo);
  // El % de este cupón, ¿alcanza también a los personalizados sueltos?
  const incluyeCustom = Boolean(coupon?.incluyeCustom);

  // Transferencia: 10 % a todo producto desde TRANSFER_MIN_SUBTOTAL a vidriera
  // (spec 047; antes, desde 1 unidad). Un cupón que anula todo (bundle /
  // exclusivo) también la anula: ese cupón es el ÚNICO descuento.
  const transferRate =
    !anulaTodo &&
    paymentMethod === TRANSFER_PAYMENT_METHOD &&
    subtotalVidriera >= TRANSFER_MIN_SUBTOTAL
      ? TRANSFER_DISCOUNT
      : 0;

  // Durante la promo 3x2 el % (cupón + transferencia) queda topeado en
  // PROMO_PERCENT_CAP (30 %); fuera de la promo, el tope es MAX_STICKER_DISCOUNT.
  //
  // El tope sigue a la promo REAL, no a la fecha: un cupón que la anula
  // (`anulaTodo`) deja al pedido sin 3x2, así que tampoco corre su tope. Sin
  // este `!anulaTodo`, EPI50 caído en una ventana de 3x2 daría 10 % en vez del
  // 50 % prometido — y el cliente vería el descuento derretirse por una promo
  // que ni siquiera se le está aplicando.
  const cap = algunaPromoNxM && !anulaTodo ? PROMO_PERCENT_CAP : MAX_STICKER_DISCOUNT;
  const percentRate = Math.min(transferRate + couponDiscount, cap);

  // N x M: DOS bolsas desde la spec 017 — las unidades de las categorías del
  // 2x1 y el resto. `repartoPromos` elige el reparto que más le conviene al
  // cliente y devuelve un keepFraction ÚNICO y uniforme por línea, igual que
  // antes. Un cupón de bundle pisa las dos promos y vuelve a la bolsa única.
  //
  // ⚠️ Espejo de `derived` + `pricedItems` del CartContext: si acá se arman las
  // bolsas con otro criterio que allá, el keepFraction difiere y TODO checkout
  // con calcos se rechaza.
  const grouping = bundle || (!anulaTodo && algunaPromoNxM ? { buy: PROMO_BUY, pay: PROMO_PAY } : null);
  let keepFraction = 1;
  if (grouping) {
    const unidadesCategoria = [];
    const unidadesResto = [];
    const todas = [];
    clean.forEach((item, idx) => {
      if (!bases[idx].discountable) return;
      const bolsa = esPromo2x1(item.id) ? unidadesCategoria : unidadesResto;
      for (let k = 0; k < item.quantity; k++) {
        todas.push(bases[idx].base);
        bolsa.push(bases[idx].base);
      }
    });
    keepFraction = bundle
      ? promo3x2(todas, bundle.buy, bundle.pay).keepFraction
      : repartoPromos({
          unidadesCategoria,
          unidadesResto,
          g2x1: promo2x1Active ? { buy: PROMO_2X1_BUY, pay: PROMO_2X1_PAY } : null,
          g3x2: promoActive ? { buy: PROMO_BUY, pay: PROMO_PAY } : null
        }).keepFraction;
  }

  // El 50 % de Argentina es POR LÍNEA (solo esa categoría), así que no entra en
  // `percentRate`, que es uno solo para todo el carrito: se suma encima y se
  // vuelve a topear. Espejo de `rateDe` en el CartContext del frontend.
  //
  // Con un cupón que anula todo (bundle o `exclusivo`) no corre: esos cupones
  // anulan TODOS los % por definición, y el 50 % de Argentina es uno más. Si no,
  // un 2x1 sobre calcos ya regalados al 50 % los dejaría casi en cero, y EPI50
  // sobre un calco de Argentina daría 90 % en vez del 50 % prometido.
  const rateDe = (id) =>
    !anulaTodo && esPromoArgentina(id)
      ? Math.min(percentRate + ARGENTINA_DISCOUNT, MAX_STICKER_DISCOUNT)
      : percentRate;

  const priced = [];
  for (let idx = 0; idx < clean.length; idx++) {
    const item = clean[idx];
    const lb = bases[idx];
    let expected;
    if (!lb.discountable) {
      // Packs / negocio / fijos / digitales ya traen su precio final: ningún
      // cupón ni promo los toca — la transferencia sí (spec 027).
      expected = transferRate ? round(lb.base * (1 - transferRate)) : lb.base;
    } else if (grouping) {
      // Elegibles (catálogo + personalizados): N x M y luego el % (0 con bundle).
      expected = round(lb.base * keepFraction * (1 - rateDe(item.id)));
    } else if (lb.kind === 'sticker' || lb.kind === 'relleno' || (incluyeCustom && lb.kind === 'custom')) {
      // Fuera de promo, el cupón solo toca calcos de catálogo — salvo que
      // traiga `incluyeCustom` (EPI50), que suma los personalizados sueltos.
      expected = round(lb.base * (1 - rateDe(item.id)));
    } else {
      // Personalizado fuera de promo, sin `incluyeCustom`: el cupón no lo toca,
      // la transferencia sí (spec 027; hasta el 26/9, nada).
      expected = transferRate ? round(lb.base * (1 - transferRate)) : lb.base;
    }
    if (expected !== item.unitPrice) {
      console.warn(
        `[pricing] precio adulterado o desactualizado en "${item.id}": ` +
          `recibido ${item.unitPrice}, esperado ${expected}`
      );
      return {
        ok: false,
        error: 'price_mismatch',
        detail: `el precio de "${item.title}" no coincide con el vigente — recargá la página`
      };
    }
    priced.push({
      id: item.id,
      title: item.title,
      quantity: item.quantity,
      unit_price: expected,
      currency_id: 'ARS'
    });
  }

  const itemsTotal = priced.reduce((a, i) => a + i.unit_price * i.quantity, 0);

  // Envío: SIEMPRE recalculado en el servidor (se ignora shipping.cost del cliente).
  // methodValue es 'retiro' | 'envio' | 'digital'; si un cliente viejo no lo
  // manda, se deriva del label.
  //
  // 'digital' NO se acepta del cliente: lo decide el servidor mirando las líneas
  // del pedido (un pedido de solo archivos no tiene entrega). Si el cliente lo
  // manda con productos físicos adentro, es un carrito desactualizado —
  // aceptarlo sería regalarle el envío.
  const digitalOnly = isDigitalOnly(clean);
  const claimed =
    shipping?.methodValue ||
    (/retiro/i.test(String(shipping?.method || '')) ? 'retiro' : 'envio');
  if (!digitalOnly && claimed === 'digital') {
    return {
      ok: false,
      error: 'shipping_invalid',
      detail: 'tu pedido tiene productos que se envían — recargá la página'
    };
  }
  const methodValue = digitalOnly ? 'digital' : claimed;
  if (methodValue !== 'retiro' && methodValue !== 'envio' && methodValue !== 'digital') {
    return { ok: false, error: 'shipping_invalid', detail: 'método de envío desconocido' };
  }
  // El envío sale de la zona y del subtotal FÍSICO a precio de VIDRIERA
  // (spec 047, P-4 = B): antes se medía con la transferencia y el cupón ya
  // descontados, y el Pack x100 por transferencia ($50.300) dejaba de viajar
  // gratis al país. Los archivos digitales no cuentan: no suman un gramo a la
  // caja. Si el payload trae un `envioGratis`, acá no se lee.
  const shippingCost = calculateShipping({
    method: methodValue,
    subtotal: fisicoVidriera,
    city: shipping?.city,
    province: shipping?.province
  });

  return {
    ok: true,
    items: priced,
    itemsTotal,
    shippingCost,
    shippingMethod: shippingMethodLabel(methodValue, shipping?.city, shipping?.province),
    methodValue,
    couponApplied
  };
}
