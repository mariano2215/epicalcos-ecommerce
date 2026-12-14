import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { DIGITAL_SKU, FIXED_SKU } from '../config/metaCatalog.js';
// Frontend (fuente de verdad del cliente)
import {
  PROMO_START_MS as FE_START,
  PROMO_END_MS as FE_END,
  PROMO_3X2,
  promo3x2 as fePromo3x2,
  isPromoActive as feActive,
  is2x1PromoActive as fe2x1Active,
  CATEGORIAS_2X1,
  PROMO_2X1_START_MS,
  CUPON_VENTANA_MS,
  CUPON_TOLERANCIA_MS,
  CUPONES_CON_VENTANA,
  ventanaCuponAbierta,
  esPromo2x1 as feEsPromo2x1,
  repartoPromos as feReparto,
  PROMO_2X1,
  priceForSize,
  findCoupon,
  couponBundle,
  couponAnulaTodo,
  couponIncluyeCustom,
  isCouponActive as isCouponActiveFE,
  COUPONS,
  round,
  TRANSFER_DISCOUNT,
  MAX_STICKER_DISCOUNT,
  PROMO_MAYORISTA_100,
  PROMO_MAYORISTA_END_MS,
  PROMO_MAYORISTA_START_MS,
  isMayoristaPromoActive,
  isMayoristaPromoSize,
  mayoristaPromoOff,
  mayoristaPromoOffMax,
  IMPRIMIBLES,
  IMPRIMIBLE_PRINCIPAL,
  NEGOCIO,
  TATUAJES,
  findImprimible,
  PROMO_ARGENTINA,
  PROMO_ARGENTINA_START_MS,
  PROMO_ARGENTINA_END_MS,
  isArgentinaPromoActive,
  categoriaDeStickerId,
  esPromoArgentina as feEsPromoArgentina,
  precioVidriera,
  precioVidrieraLinea,
  POLAROID,
  POLAROID_SIZES,
  POLAROID_FOTOS_POR_PACK,
  POLAROID_IMAN_POR_FOTO,
  POLAROID_VOLUMEN_MIN_PACKS,
  POLAROID_VOLUMEN_OFF_POR_FOTO,
  POLAROID_VOLUMEN_OFF_PACK,
  polaroidProductId,
  precioPolaroidLista,
  precioPolaroidPack,
  descuentoPolaroidVolumen,
  esPolaroid,
  cotizarCalcos,
  calcosDeLinea,
  calcosPorUnidad,
  tamanoRelleno,
  precioCalcoLinea,
  TRANSFER_MIN_SUBTOTAL,
  MINIMO_CALCOS
} from '../config/pricing.js';
// Backend: el que re-precia el checkout (rechaza si no coincide).
import {
  PROMO_START_MS as BE_START,
  PROMO_END_MS as BE_END,
  PROMO_PERCENT_CAP,
  COUPONS as BE_COUPONS,
  COUPON_BUNDLES,
  COUPON_ENDS_MS,
  isCouponActive as beCouponActive,
  promo3x2 as bePromo3x2,
  isPromoActive as beActive,
  PROMO_ACTIVA as BE_PROMO_ACTIVA,
  PROMO_2X1_ACTIVA as BE_PROMO_2X1_ACTIVA,
  MAYORISTA100_END_MS,
  MAYORISTA100_START_MS,
  MAYORISTA100_PRICE,
  MAYORISTA100_QTY,
  MAYORISTA100_SIZES,
  MAYORISTA100_ACTIVA,
  isMayorista100Active,
  DIGITAL_PRICES,
  FREE_SHIPPING_THRESHOLD_ROSARIO,
  isDigitalOnly,
  validateAndPriceOrder,
  ARGENTINA_CATEGORIA,
  ARGENTINA_DISCOUNT,
  ARGENTINA_START_MS,
  ARGENTINA_END_MS,
  ARGENTINA_ACTIVA,
  isArgentinaActive,
  esPromoArgentina as beEsPromoArgentina,
  CATEGORIAS_2X1 as BE_CATEGORIAS_2X1,
  is2x1Active as be2x1Active,
  esPromo2x1 as beEsPromo2x1,
  repartoPromos as beReparto,
  PROMO_2X1_START_MS as BE_2X1_START,
  CUPON_VENTANA_MS as BE_CUPON_VENTANA_MS,
  CUPON_TOLERANCIA_MS as BE_CUPON_TOLERANCIA_MS,
  CUPONES_CON_VENTANA as BE_CUPONES_CON_VENTANA,
  ventanaCuponAbierta as beVentanaAbierta,
  FIXED_PRICES,
  TRANSFER_DISCOUNT as BE_TRANSFER_DISCOUNT,
  SIZE_PRICES as BE_SIZE_PRICES,
  POLAROID_VOLUMEN_MIN_PACKS as BE_POLAROID_MIN_PACKS,
  POLAROID_VOLUMEN_OFF_PACK as BE_POLAROID_OFF_PACK
} from '../../../netlify/functions/lib/pricing.js';

const PROMO_ELIGIBLE = new Set(['sticker', 'custom', 'relleno']);
// Ventana de la 3x2: jue 20/8 23:00 → vie 28/8 23:59 (hora Argentina).
const BEFORE_PROMO = new Date('2026-08-20T22:59:00-03:00'); // jue 20/8 22:59, un minuto antes
// ⚠️ Spec 017: las promos arrancan el 7/9/2026 y NO vencen. "Durante" es
// cualquier instante desde esa fecha; "antes/después" son las fechas de agosto
// de acá abajo, que siguen siendo instantes SIN promo y por eso siguen sirviendo
// para testear el camino sin descuento.
const DURING_PROMO = new Date('2026-09-10T12:00:00-03:00'); // jue 10/9, promos vivas
const AFTER_PROMO = new Date('2026-08-29T12:00:00-03:00'); // sáb 29/8: ANTES del 7/9, sin promos

/**
 * El 3x2 está APAGADO desde el 1/10/2026, "hasta nuevo aviso" (Mariano). Los
 * casos que prueban su mecánica contra el servidor real no pueden correr con el
 * interruptor en `false`: el server lo lee de una constante y no hay forma de
 * prenderlo solo para un test. Se saltean solos y vuelven a correr —y a frenar
 * el deploy si algo se rompió mientras tanto— el mismo día que se prenda.
 *
 * ⚠️ NO borrarlos "porque se saltean": son lo único que verifica el 3x2 de
 * punta a punta el día que vuelve. `sin3x2` es el reverso: lo que tiene que
 * pasar mientras está apagado.
 */
const con3x2 = it.runIf(PROMO_3X2.activa);
const sin3x2 = it.runIf(!PROMO_3X2.activa);
// Mismo criterio para el 2x1 por categoría, apagado el mismo día. Los casos que
// mezclan las dos promos piden la combinación exacta de interruptores.
const sinNinguna = it.runIf(!PROMO_3X2.activa && !PROMO_2X1.activa);

/**
 * Instante SIN ninguna promo por fecha viva (3x2, mayorista y Argentina, las
 * tres vencidas). Lo usan los bloques que arman payloads a precio de LISTA.
 *
 * POR QUÉ HACE FALTA: esos tests no fijaban el reloj y pasaban porque en ese
 * momento no había ninguna promo corriendo. Al reactivar la 3x2, el servidor
 * empezó a esperar precios de 3x2 y seis tests se pusieron en rojo SOLOS, sin
 * que nadie tocara una línea — y `npm test` es el gate del build de Netlify,
 * así que la suite en rojo bloquea todos los deploys mientras dure la promo.
 * Un test que depende de qué día se corre no es un test.
 */
const SIN_PROMOS = new Date('2026-08-29T12:00:00-03:00');
const DURING_MAYORISTA = new Date('2026-09-10T12:00:00-03:00'); // jue 10/9, mayorista viva
const AFTER_MAYORISTA = new Date('2026-08-15T00:30:00-03:00'); // sáb 15/8: ANTES del 7/9, sin mayorista

afterEach(() => vi.useRealTimers());

/**
 * Precios de lista y % por transferencia, de config (spec 027). Escritos a mano
 * —1600, 0.9, 10 calcos— este archivo se rompía con cada cambio de precio sin
 * que hubiera cambiado ninguna regla.
 */
const P4 = priceForSize('4cm');
const P6 = priceForSize('6cm');
const T = TRANSFER_DISCOUNT;
/**
 * Precio por calco del escalón que alcanza un carrito de `n` calcos (spec 047).
 * Desde la escalera el precio de una línea depende del carrito ENTERO: un
 * Goku de 6 cm vale $1.690 con 10 calcos y $559 con 113.
 */
const U = (n) => cotizarCalcos(n).unitario;

/**
 * Espejo de CartContext (`derived` + `pricedItems`): arma el payload que MANDA
 * el cliente. Primero la escalera (spec 047): cada línea de calcos toma el
 * precio del escalón del carrito entero y, si el tope cobra el pack siguiente,
 * se suma la línea derivada del relleno.
 */
function clientItems(cartIn, { paymentMethod = 'mercadopago', coupon = '' } = {}) {
  const calcos = cartIn.reduce((a, l) => a + calcosDeLinea(l), 0);
  const cot = cotizarCalcos(calcos);
  const cart = cartIn.map((l) =>
    calcosPorUnidad(l.id) ? { ...l, basePrice: precioCalcoLinea(l.id, cot.unitario) } : l
  );
  if (cot.relleno > 0) {
    cart.push({
      id: `relleno:${tamanoRelleno(cartIn)}`,
      title: 'Calcos sorpresa',
      type: 'relleno',
      basePrice: cot.unitario,
      quantity: cot.relleno
    });
  }
  const vidriera = cart.reduce(
    (a, l) => a + (calcosPorUnidad(l.id) ? l.basePrice : precioVidrieraLinea(l)) * l.quantity,
    0
  );
  const promoActive = feActive();
  const bundle = couponBundle(coupon); // cupón N x M (EMOJI50): anula todos los %
  const anulaTodo = couponAnulaTodo(coupon); // bundle o cupón exclusivo (EPI50)
  const incluyeCustom = couponIncluyeCustom(coupon);
  const promo2x1Active = fe2x1Active();
  const algunaPromoNxM = promoActive || promo2x1Active;
  // Transferencia: 10 % a todo producto desde TRANSFER_MIN_SUBTOTAL a precio de
  // vidriera (spec 047). Un cupón que anula todo también la anula.
  const transferRate =
    !anulaTodo && paymentMethod === 'transferencia' && vidriera >= TRANSFER_MIN_SUBTOTAL
      ? TRANSFER_DISCOUNT
      : 0;
  // ⚠️ Spec 017: el cupón de % SÍ se acumula con la promo (antes se anulaba).
  const couponRate = bundle ? 0 : findCoupon(coupon)?.discount || 0;
  const cap = algunaPromoNxM && !anulaTodo ? PROMO_3X2.percentCap : MAX_STICKER_DISCOUNT;
  const percentRate = Math.min(transferRate + couponRate, cap);

  const grouping = bundle || (!anulaTodo && algunaPromoNxM ? PROMO_3X2 : null);
  let keep = 1;
  if (grouping) {
    // Dos bolsas (spec 017): categorías del 2x1 y el resto.
    const todas = [];
    const cats = [];
    const resto = [];
    for (const l of cart) {
      if (!PROMO_ELIGIBLE.has(l.type)) continue;
      const bolsa = feEsPromo2x1(l.id) ? cats : resto;
      for (let k = 0; k < l.quantity; k++) { todas.push(l.basePrice); bolsa.push(l.basePrice); }
    }
    keep = bundle
      ? fePromo3x2({ unitBasePrices: todas, buy: bundle.buy, pay: bundle.pay }).keepFraction
      : feReparto({
          unidadesCategoria: cats,
          unidadesResto: resto,
          g2x1: promo2x1Active ? PROMO_2X1 : null,
          g3x2: promoActive ? PROMO_3X2 : null
        }).keepFraction;
  }

  // El 50 % de Argentina se suma por línea y se vuelve a topear (ver CartContext).
  const rateDe = (l) =>
    !anulaTodo && feEsPromoArgentina(l.id)
      ? Math.min(percentRate + PROMO_ARGENTINA.discount, MAX_STICKER_DISCOUNT)
      : percentRate;

  const alcanza = (l) => l.type === 'sticker' || l.type === 'relleno' || (incluyeCustom && l.type === 'custom');

  return cart.map((l) => {
    let price;
    if (grouping && PROMO_ELIGIBLE.has(l.type)) price = round(l.basePrice * keep * (1 - rateDe(l)));
    else if (!grouping && alcanza(l)) price = round(l.basePrice * (1 - rateDe(l)));
    // El resto (packs, negocio, fijos, digitales, custom sin `incluyeCustom`
    // fuera de promo): solo la transferencia, sobre el precio de vidriera
    // (Polaroid con su descuento por volumen), igual que CartContext.
    else {
      const vid = calcosPorUnidad(l.id) ? l.basePrice : precioVidrieraLinea(l);
      price = transferRate ? round(vid * (1 - transferRate)) : vid;
    }
    return { id: l.id, title: l.title || l.id, quantity: l.quantity, unit_price: price };
  });
}

// Carrito de prueba: catálogo (2×6cm + 1×4cm) + personalizados (10× vinilo 4cm)
// + un pack mayorista guardado de antes (excluido de cupones). 113 calcos: el
// escalón x100. El 9 cm salió de la web con la spec 047.
const CART_CALCOS = 113;
const cart = [
  { id: 'sticker:goku:6cm', title: 'Goku 6cm', type: 'sticker', basePrice: priceForSize('6cm'), quantity: 2 },
  { id: 'sticker:naruto:4cm', title: 'Naruto 4cm', type: 'sticker', basePrice: priceForSize('4cm'), quantity: 1 },
  { id: 'custom:4cm:silueta:1', title: 'Custom 4cm x10', type: 'custom', basePrice: priceForSize('4cm'), quantity: 10 },
  { id: 'pack:mayorista:6cm:1', title: 'Pack Mayorista', type: 'pack', basePrice: round(priceForSize('6cm') * 0.5), quantity: 100 }
];
const retiro = { methodValue: 'retiro' };
const price = (items, id) => items.find((i) => i.id === id).unit_price;

describe('promo3x2 — mecánica y paridad frontend ↔ backend', () => {
  it('constantes espejadas idénticas (inicio, fin y tope)', () => {
    expect(FE_START).toBe(BE_START);
    expect(PROMO_3X2.percentCap).toBe(PROMO_PERCENT_CAP);
    // Spec 017: la promo tiene inicio (el deploy) pero NO fin. `endsAt: null`
    // da NaN de los dos lados — se comparan como "ninguno tiene fin", porque
    // NaN !== NaN y un toBe() daría un falso rojo.
    expect(Number.isFinite(FE_START)).toBe(true);
    expect(Number.isFinite(FE_END)).toBe(false);
    expect(Number.isFinite(BE_END)).toBe(false);
    // El tope subió a 20 % para que EPICA10 pueda acumular sobre la promo, a
    // 25 % con la spec 027 y a 30 % con la 029 (20 % de transferencia + 10 % del cupón).
    // Desde el 5/10/2026 la transferencia es 10 % y el tope quedó en 30 %: sobra.
    expect(PROMO_PERCENT_CAP).toBe(0.3);
    expect(BE_TRANSFER_DISCOUNT).toBe(TRANSFER_DISCOUNT);
    expect(TRANSFER_DISCOUNT).toBe(0.1);
    // El tope tiene que dejar entrar la transferencia MÁS el cupón: si uno sube
    // y el otro no, EPICA10 deja de sumar mientras corre una N x M.
    expect(PROMO_PERCENT_CAP).toBeGreaterThanOrEqual(TRANSFER_DISCOUNT + COUPONS.EPICA10.discount - 1e-9);
  });

  it('cada 3 unidades regala la MÁS BARATA', () => {
    expect(fePromo3x2({ unitBasePrices: [2000, 1200, 1600] })).toEqual({
      freeUnits: 1,
      discount: 1200,
      keepFraction: (4800 - 1200) / 4800
    });
    expect(fePromo3x2({ unitBasePrices: [1600, 1600] }).freeUnits).toBe(0); // <3 → nada
    expect(fePromo3x2({ unitBasePrices: Array(6).fill(1000) }).freeUnits).toBe(2); // 6 → 2 gratis
    expect(fePromo3x2({ unitBasePrices: [] })).toEqual({ freeUnits: 0, discount: 0, keepFraction: 1 });
  });

  it('el helper del front y el del back dan lo mismo para varias bolsas', () => {
    const bolsas = [[1200], [1200, 1600, 2000], [2000, 2000, 1200, 1200, 1600], Array(13).fill(0).map((_, i) => 1000 + i * 100)];
    for (const b of bolsas) {
      expect(bePromo3x2(b)).toEqual(fePromo3x2({ unitBasePrices: b }));
    }
  });

  it('isPromoActive coincide en ambos lados', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    expect(feActive()).toBe(PROMO_3X2.activa);
    expect(beActive()).toBe(PROMO_3X2.activa);
    vi.setSystemTime(AFTER_PROMO);
    expect(feActive()).toBe(false);
    expect(beActive()).toBe(false);
  });

  it('el interruptor `activa` es el mismo de los dos lados', () => {
    // Hasta el 1/10/2026 esto no lo verificaba nadie de forma directa: solo lo
    // agarraban de rebote los end-to-end. Prendido en un lado y apagado en el
    // otro, todo checkout con 3 calcos o más se rechaza con `price_mismatch`.
    expect(BE_PROMO_ACTIVA).toBe(PROMO_3X2.activa);
  });

  it('el interruptor del 2x1 también es el mismo de los dos lados', () => {
    // Mismo agujero que el del 3x2: con un lado solo prendido, todo checkout con
    // 2 calcos de anime, Argentina, Disney o frases se rechaza.
    expect(BE_PROMO_2X1_ACTIVA).toBe(PROMO_2X1.activa);
  });
});

describe('checkout end-to-end: lo que manda el cliente == lo que valida el server', () => {
  con3x2('promo activa, sin cupón (MP): 3x2 y el server acepta', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    // 13 elegibles → 4 gratis; con la escalera valen todas lo mismo.
    const u = U(CART_CALCOS);
    const keep = 9 / 13;
    const items = clientItems(cart);
    expect(price(items, 'sticker:goku:6cm')).toBe(round(u * keep));
    expect(price(items, 'sticker:naruto:4cm')).toBe(round(u * keep));
    expect(price(items, 'custom:4cm:silueta:1')).toBe(round(u * keep));
    expect(price(items, 'pack:mayorista:6cm:1')).toBe(u); // pack intacto (MP: sin transferencia)

    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(true);
  });

  sin3x2('3x2 apagado: las 13 elegibles van a precio de lista y el server acepta', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    // El 2x1 sigue vivo, pero ninguna de estas es de sus categorías: nada gratis.
    // Todas las calcos al precio del escalón x100 (113 calcos en el carrito).
    const u = U(CART_CALCOS);
    const items = clientItems(cart);
    expect(price(items, 'sticker:goku:6cm')).toBe(u);
    expect(price(items, 'sticker:naruto:4cm')).toBe(u);
    expect(price(items, 'custom:4cm:silueta:1')).toBe(u);
    expect(price(items, 'pack:mayorista:6cm:1')).toBe(u);

    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(true);
  });

  it('promo activa + EPICA10: el cupón SÍ suma (spec 017 revirtió la regla del 20/8)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    // ⚠️ ESTE TEST VERIFICABA LO CONTRARIO hasta el 7/9/2026: la promo no se
    // combinaba con cupones y `couponApplied` volvía null. La spec 017 lo
    // revirtió porque el popup ahora entrega EPICA10 con un contador de 10
    // minutos, y un contador sobre un cupón que descuenta $0 es una promesa
    // rota. Ahora el 10 % del cupón corre ENCIMA del reparto N x M.
    //
    // Desde la spec 027 la transferencia corre sin umbral: acá corren el
    // reparto + 15 % de transferencia + 10 % del cupón (tope 25 %).
    const items = clientItems(cart, { paymentMethod: 'transferencia', coupon: 'EPICA10' });
    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'transferencia', couponCode: 'EPICA10' });
    expect(res.ok).toBe(true);
    // Ahora SÍ lo reporta como aplicado: descontó de verdad.
    expect(res.couponApplied).toBe('EPICA10');

    // Y por Mercado Pago el cupón vale igual (no depende del medio de pago).
    const conMP = clientItems(cart, { coupon: 'EPICA10' });
    const resMP = validateAndPriceOrder({ items: conMP, shipping: retiro, paymentMethod: 'mercadopago', couponCode: 'EPICA10' });
    expect(resMP.ok).toBe(true);
    expect(resMP.couponApplied).toBe('EPICA10');

    // Sin cupón el pedido sale más caro: es la prueba de que el cupón hace algo.
    const sinCupon = clientItems(cart, { paymentMethod: 'transferencia' });
    const resSin = validateAndPriceOrder({ items: sinCupon, shipping: retiro, paymentMethod: 'transferencia' });
    expect(resSin.itemsTotal).toBeGreaterThan(res.itemsTotal);
  });

  it('fuera de la promo: calco con transferencia + cupón; custom y pack, solo la transferencia', () => {
    vi.useFakeTimers();
    vi.setSystemTime(AFTER_PROMO);
    const items = clientItems(cart, { paymentMethod: 'transferencia', coupon: 'EPICA10' });
    // Spec 027: el calco suma transferencia + cupón (25 %); el custom, sin
    // cupón, solo la transferencia; el pack, ningún cupón pero sí la transferencia.
    const u = U(CART_CALCOS);
    expect(price(items, 'sticker:goku:6cm')).toBe(round(u * (1 - (T + 0.1))));
    expect(price(items, 'custom:4cm:silueta:1')).toBe(round(u * (1 - T)));
    expect(price(items, 'pack:mayorista:6cm:1')).toBe(round(u * (1 - T)));
    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'transferencia', couponCode: 'EPICA10' });
    expect(res.ok).toBe(true);
  });

  // Era un solo test hasta el 1/10/2026. Se partió en dos para que la mitad
  // "fuera de promo" siga corriendo con el 3x2 apagado.
  // 25 calcos (spec 047): el Pack Termo, $29.900, justo el umbral de la
  // transferencia. Con 10 ($16.900) la transferencia no correría.
  const bulkCart = [{ id: 'sticker:goku:6cm', title: 'Goku x25', type: 'sticker', basePrice: P6, quantity: 25 }];

  it('fuera de promo: 10 % + EPICA10 = 20 % acumulable', () => {
    // Transferencia 10% + EPICA10 10% = 20% (tope 90%).
    vi.useFakeTimers();
    vi.setSystemTime(AFTER_PROMO);
    const items = clientItems(bulkCart, { paymentMethod: 'transferencia', coupon: 'EPICA10' });
    expect(price(items, 'sticker:goku:6cm')).toBe(round(U(25) * 0.8));
    expect(validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'transferencia', couponCode: 'EPICA10' }).ok).toBe(true);
  });

  con3x2('en promo: 3x2 y encima el %, bajo el tope de 30 %', () => {
    // 25 unidades → 8 gratis (keep = 17/25). El tope es 30 % desde la spec 029,
    // así que transferencia (10 % desde el 5/10/2026) + EPICA10 (10 %) entran
    // los dos enteros encima del 3x2.
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    const items = clientItems(bulkCart, { paymentMethod: 'transferencia', coupon: 'EPICA10' });
    expect(price(items, 'sticker:goku:6cm')).toBe(round(U(25) * (17 / 25) * 0.8));
    expect(validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'transferencia', couponCode: 'EPICA10' }).ok).toBe(true);
  });

  con3x2('promo activa + transferencia con 12 calcos: el 3x2 SÍ se combina con el % por transferencia', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    // 30 calcos de catálogo de 6cm por transferencia: corre el 3x2 y encima el % (T).
    // (Eran 12; con la escalera 12 calcos no llegan al umbral de la transferencia.)
    const doce = [{ id: 'sticker:goku:6cm', title: 'Goku 6cm', type: 'sticker', basePrice: P6, quantity: 30 }];
    const keep = (30 - 10) / 30; // 30 unidades → 10 gratis, todas del mismo precio
    const items = clientItems(doce, { paymentMethod: 'transferencia' });
    expect(price(items, 'sticker:goku:6cm')).toBe(round(U(30) * keep * (1 - T)));
    expect(validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'transferencia' }).ok).toBe(true);

    // Con un cupón encima el precio baja más (spec 017): 10 % de transferencia
    // + 10 % del cupón = 20 %, bajo el tope de 30 % (spec 029).
    const conCupon = clientItems(doce, { paymentMethod: 'transferencia', coupon: 'EPICA10' });
    expect(price(conCupon, 'sticker:goku:6cm')).toBe(round(U(30) * keep * 0.8));
    expect(validateAndPriceOrder({ items: conCupon, shipping: retiro, paymentMethod: 'transferencia', couponCode: 'EPICA10' }).ok).toBe(true);
  });

  con3x2('la ventana de la promo 3x2 está espejada: abre en el deploy y NO cierra', () => {
    // ⚠️ Antes esto verificaba CUATRO bordes. Con la spec 017 la promo no tiene
    // fin, así que quedan dos: el instante anterior al inicio y el inicio. Los
    // dos últimos se reemplazan por "mucho después sigue viva", que es la
    // propiedad nueva y la que hay que proteger — si alguien le vuelve a poner
    // un `endsAt` sin querer, este test lo agarra.
    vi.useFakeTimers();
    const bordes = [
      [new Date('2026-09-06T23:59:59-03:00'), false, 'un segundo antes del inicio'],
      [new Date('2026-09-07T00:00:00-03:00'), true, 'justo en el inicio'],
      [new Date('2026-09-30T12:00:00-03:00'), true, 'tres semanas después'],
      [new Date('2027-06-01T12:00:00-03:00'), true, 'nueve meses después: NO vence']
    ];
    for (const [fecha, esperado, que] of bordes) {
      vi.setSystemTime(fecha);
      expect(feActive(), `frontend ${que}`).toBe(esperado);
      expect(beActive(), `servidor ${que}`).toBe(esperado);
    }
  });

  it('antes de que arranque la promo, el server rechaza precios de 3x2', () => {
    vi.useFakeTimers();
    vi.setSystemTime(BEFORE_PROMO);
    // El deploy es antes de las 23:00: hasta esa hora el precio válido es el de lista.
    const items = clientItems(cart);
    expect(price(items, 'sticker:goku:6cm')).toBe(U(CART_CALCOS));
    expect(validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' }).ok).toBe(true);

    const conPromo = [{ id: 'sticker:goku:6cm', title: 'Goku 6cm', quantity: 12, unit_price: round(U(12) * 2 / 3) }];
    const res = validateAndPriceOrder({ items: conPromo, shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('price_mismatch');
  });

  it('los cupones de bundle están espejados frontend ↔ backend', () => {
    vi.useFakeTimers();
    vi.setSystemTime(AFTER_PROMO);
    const feBundles = Object.fromEntries(
      Object.entries(COUPONS).filter(([, c]) => c.bundle).map(([code, c]) => [code, c.bundle])
    );
    expect(feBundles).toEqual(COUPON_BUNDLES);
    // Hoy no hay ninguno vivo (EMOJI50 venció el 4/8 y se sacó). El motor N x M
    // queda: si mañana se prende otro, esta igualdad lo obliga a estar en ambos lados.
    expect(COUPON_BUNDLES).toEqual({});
  });

  it('los vencimientos de cupón están espejados frontend ↔ backend', () => {
    const feEnds = Object.fromEntries(
      Object.entries(COUPONS).filter(([, c]) => c.endsAt).map(([code, c]) => [code, Date.parse(c.endsAt)])
    );
    expect(feEnds).toEqual(COUPON_ENDS_MS);
  });

  it('un cupón que no existe no descuenta nada (EPICA10 sigue vivo)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(AFTER_PROMO);

    // EMOJI50 se sacó del config: el cliente y el server lo tratan como inexistente.
    expect(couponBundle('EMOJI50')).toBeNull();
    expect(findCoupon('EMOJI50')).toBeNull();

    // El carrito se cotiza a precio de lista aunque el cliente mande el código.
    const bulkCart = [{ id: 'sticker:goku:6cm', title: 'Goku x10', type: 'sticker', basePrice: P6, quantity: 10 }];
    const items = clientItems(bulkCart, { coupon: 'EMOJI50' });
    expect(price(items, 'sticker:goku:6cm')).toBe(U(10));
    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago', couponCode: 'EMOJI50' });
    expect(res.ok).toBe(true);
    expect(res.couponApplied).toBeNull();

    // Y si intenta cobrarse un 2x1 con un cupón que no existe, el server lo rechaza.
    const conBundle = bulkCart.map((l) => ({ id: l.id, title: l.title, quantity: l.quantity, unit_price: round(U(10) / 2) }));
    const rechazado = validateAndPriceOrder({ items: conBundle, shipping: retiro, paymentMethod: 'mercadopago', couponCode: 'EMOJI50' });
    expect(rechazado.ok).toBe(false);
    expect(rechazado.error).toBe('price_mismatch');

    // EPICA10 (el del popup de bienvenida) no vence: sigue dando su 10 %.
    expect(findCoupon('EPICA10')?.discount).toBe(0.10);
    expect(beCouponActive('EPICA10')).toBe(true);
    const conEpica = clientItems(bulkCart, { coupon: 'EPICA10' });
    expect(price(conEpica, 'sticker:goku:6cm')).toBe(round(U(10) * 0.9));
    expect(
      validateAndPriceOrder({ items: conEpica, shipping: retiro, paymentMethod: 'mercadopago', couponCode: 'EPICA10' }).couponApplied
    ).toBe('EPICA10');
  });

  it('la tabla de cupones está espejada frontend ↔ backend, campo por campo', () => {
    // Reemplaza al assert suelto de un solo cupón: si mañana se agrega uno en un
    // lado y no en el otro, o se le cambia el % o un flag, esto falla ANTES que
    // un checkout real con `price_mismatch`.
    expect(Object.keys(COUPONS).sort()).toEqual(Object.keys(BE_COUPONS).sort());
    for (const [code, fe] of Object.entries(COUPONS)) {
      const be = BE_COUPONS[code];
      expect(fe.discount ?? null).toBe(be.discount ?? null);
      expect(Boolean(fe.exclusivo)).toBe(Boolean(be.exclusivo));
      expect(Boolean(fe.incluyeCustom)).toBe(Boolean(be.incluyeCustom));
      expect(fe.activa ?? true).toBe(be.activa ?? true);
    }
  });

  it('la promo mayorista x100 quedó APAGADA de los dos lados (spec 047, P-11)', () => {
    // La reemplaza el Pack Mayorista / Marca de la escalera. Las constantes
    // siguen espejadas para que prenderla en un solo lado no pase en silencio.
    expect(Number.isFinite(PROMO_MAYORISTA_END_MS)).toBe(false);
    expect(Number.isFinite(MAYORISTA100_END_MS)).toBe(false);
    expect(PROMO_MAYORISTA_START_MS).toBe(MAYORISTA100_START_MS);
    expect(PROMO_MAYORISTA_100.price).toBe(MAYORISTA100_PRICE);
    expect(PROMO_MAYORISTA_100.qty).toBe(MAYORISTA100_QTY);
    expect(PROMO_MAYORISTA_100.sizes).toEqual(MAYORISTA100_SIZES);
    expect(PROMO_MAYORISTA_100.activa).toBe(MAYORISTA100_ACTIVA);
    expect(PROMO_MAYORISTA_100.activa).toBe(false);

    // Solo 4 y 6 cm: el 9 cm queda afuera a propósito.
    expect(isMayoristaPromoSize('4cm')).toBe(true);
    expect(isMayoristaPromoSize('6cm')).toBe(true);
    expect(isMayoristaPromoSize('9cm')).toBe(false);

    // Apagada aunque el reloj caiga en su ventana.
    vi.useFakeTimers();
    vi.setSystemTime(DURING_MAYORISTA);
    expect(isMayoristaPromoActive()).toBe(false);
    expect(isMayorista100Active()).toBe(false);
  });

  it('un pack x100 guardado de antes se cobra por la escalera, con el resto del carrito', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_MAYORISTA);
    // 2 packs de 100 + 2 calcos = 202 → el tope cobra el Pack x250 y suma 48 sorpresa.
    const carrito = [
      { id: 'pack:mayorista100:4cm:1', title: 'Pack x100 · 4 cm', type: 'pack', quantity: 1 },
      { id: 'pack:mayorista100:6cm:2', title: 'Pack x100 · 6 cm', type: 'pack', quantity: 1 },
      { id: 'sticker:goku:6cm', title: 'Goku 6cm', type: 'sticker', basePrice: P6, quantity: 2 }
    ];
    const items = clientItems(carrito);
    expect(price(items, 'relleno:6cm')).toBe(U(250));
    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(cotizarCalcos(202).total);
    expect(cotizarCalcos(202).total).toBe(250 * 450);
  });

  it('pack guardado de antes: no recibe cupón, pero SÍ el % por transferencia', () => {
    const linea = (unit_price) => [
      { id: 'pack:mayorista100:4cm:1', title: 'Pack x100', quantity: 1, unit_price }
    ];
    const lista = cotizarCalcos(100).total; // $55.900, el Pack Mayorista / Marca
    const conTransferencia = round(lista * (1 - T));
    expect(
      validateAndPriceOrder({ items: linea(conTransferencia), shipping: retiro, paymentMethod: 'transferencia', couponCode: 'EPICA10' }).ok
    ).toBe(true);

    // Al precio de lista, pagando por transferencia, ya no pasa (le toca el %)…
    const sinDescuento = validateAndPriceOrder({ items: linea(lista), shipping: retiro, paymentMethod: 'transferencia' });
    expect(sinDescuento.error).toBe('price_mismatch');
    // …y el cupón no se le suma.
    const conCupon = validateAndPriceOrder({
      items: linea(round(lista * (1 - T - COUPONS.EPICA10.discount))), shipping: retiro, paymentMethod: 'transferencia', couponCode: 'EPICA10'
    });
    expect(conCupon.error).toBe('price_mismatch');
    // Con Mercado Pago, el precio de la escalera sin nada.
    expect(validateAndPriceOrder({ items: linea(lista), shipping: retiro, paymentMethod: 'mercadopago', couponCode: 'EPICA10' }).ok).toBe(true);
  });

  it('el 9 cm se rechaza en cualquier línea, con un mensaje que dice adónde ir', () => {
    for (const id of ['pack:mayorista100:9cm:1', 'sticker:goku:9cm', 'custom:9cm:silueta:1']) {
      const res = validateAndPriceOrder({
        items: [{ id, title: 'x', quantity: id.startsWith('pack') ? 1 : 12, unit_price: 1 }],
        shipping: retiro,
        paymentMethod: 'mercadopago'
      });
      expect(res.error, id).toBe('item_invalid');
      expect(res.detail, id).toMatch(/WhatsApp/);
    }
    // Y el pack mayorista de siempre (líneas de 1 calco) se cobra por escalera.
    const normal = [{ id: 'pack:mayorista:4cm:1', title: 'Pack Mayorista x100 · 4 cm', quantity: 100, unit_price: U(100) }];
    expect(validateAndPriceOrder({ items: normal, shipping: retiro, paymentMethod: 'mercadopago' }).ok).toBe(true);
  });

  it('un precio adulterado se rechaza con price_mismatch', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    const items = clientItems(cart);
    items[0].unit_price -= 100; // el cliente "se hace el vivo"
    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('price_mismatch');
  });
});

/**
 * ARCHIVOS IMPRIMIBLES — el producto digital.
 *
 * Las dos reglas que lo definen y que el servidor tiene que hacer cumplir sí o
 * sí: precio FIJO (ningún descuento lo toca) y SIN ENVÍO (ni cobrado, ni usado
 * para llegar al umbral de envío gratis).
 */
describe('archivos imprimibles (producto digital)', () => {
  // Precios de lista: sin esto, la suite se pone en rojo sola cuando hay una
  // promo por fecha viva (ver SIN_PROMOS).
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(SIN_PROMOS);
  });
  const pack = IMPRIMIBLE_PRINCIPAL;
  const linea = (unitPrice = pack.price, quantity = 1) => ({
    id: `digital:${pack.id}`,
    title: pack.name,
    quantity,
    unit_price: unitPrice
  });
  const envioRosario = { methodValue: 'envio', city: 'Rosario', province: 'Santa Fe' };

  it('los precios del frontend y del backend coinciden (si no, price_mismatch en cada compra)', () => {
    for (const p of IMPRIMIBLES) {
      expect(DIGITAL_PRICES[p.id]).toBe(p.price);
    }
    // Y al revés: un pack en el server que el frontend no conoce no se puede comprar.
    for (const id of Object.keys(DIGITAL_PRICES)) {
      expect(findImprimible(id)).not.toBeNull();
    }
  });

  it('se cobra a precio de lista y sin envío', () => {
    const res = validateAndPriceOrder({ items: [linea()], shipping: envioRosario, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(pack.price);
    expect(res.shippingCost).toBe(0);
    expect(res.shippingMethod).toBe('Entrega por email');
    expect(res.methodValue).toBe('digital');
  });

  it('NO acepta cupones ni la promo 3x2; el % por transferencia SÍ, desde el umbral (spec 047)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO); // 3x2 vigente: igual no lo toca

    // Con Mercado Pago, a precio de lista aunque venga con cupón.
    expect(validateAndPriceOrder({ items: [linea()], shipping: retiro, paymentMethod: 'mercadopago', couponCode: 'EPICA10' }).ok).toBe(true);
    const conCupon = validateAndPriceOrder({
      items: [linea(round(pack.price * 0.9))], shipping: retiro, paymentMethod: 'mercadopago', couponCode: 'EPICA10'
    });
    expect(conCupon.error).toBe('price_mismatch');

    // Solo, no llega a TRANSFER_MIN_SUBTOTAL: por transferencia, precio de lista.
    expect(pack.price).toBeLessThan(TRANSFER_MIN_SUBTOTAL);
    expect(validateAndPriceOrder({ items: [linea()], shipping: retiro, paymentMethod: 'transferencia' }).ok).toBe(true);

    // Con 25 calcos al lado el pedido pasa el umbral: el %, y nada más (el cupón no se suma).
    const calcos = { id: 'sticker:goku:6cm', title: 'Goku', quantity: 25, unit_price: round(U(25) * (1 - T - COUPONS.EPICA10.discount)) };
    const conTransferencia = validateAndPriceOrder({
      items: [calcos, linea(round(pack.price * (1 - T)))], shipping: retiro, paymentMethod: 'transferencia', couponCode: 'EPICA10'
    });
    expect(conTransferencia.ok).toBe(true);
    const conLosDos = validateAndPriceOrder({
      items: [calcos, linea(round(pack.price * (1 - T - COUPONS.EPICA10.discount)))], shipping: retiro, paymentMethod: 'transferencia', couponCode: 'EPICA10'
    });
    expect(conLosDos.error).toBe('price_mismatch');
  });

  it('no entra en la bolsa del 3x2: no regala calcos ni se lleva un calco gratis', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    // 11 calcos + 1 archivo: si el archivo contara como unidad elegible, el
    // 3x2 regalaría una más. No cuenta (y el archivo tampoco suma al mínimo).
    const items = [
      { id: 'sticker:goku:6cm', title: 'Goku 6cm', quantity: 11, unit_price: U(11) },
      linea()
    ];
    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(U(11) * 11 + pack.price);
  });

  it('no acerca al envío gratis: el umbral mira solo lo que se despacha', () => {
    // Se arma un carrito que queda JUSTO debajo del umbral de Rosario en calcos
    // y JUSTO arriba sumándole el pack digital. Los montos se derivan del umbral
    // y no se escriben a mano: con un carrito fijo, mover el umbral deja el test
    // pasando pero midiendo otra cosa.
    // 10 calcos (Pack Inicial, $16.900) + el archivo pasan $35.000 solo si el
    // archivo contara. Se busca la cantidad con la escalera, sin escribirla a mano.
    let cantidad = MINIMO_CALCOS;
    while (cotizarCalcos(cantidad + 1).total < FREE_SHIPPING_THRESHOLD_ROSARIO &&
           cotizarCalcos(cantidad + 1).total + pack.price < FREE_SHIPPING_THRESHOLD_ROSARIO) cantidad++;
    cantidad++;
    const cot = cotizarCalcos(cantidad);
    const fisico = cot.total;
    expect(cot.relleno).toBe(0);
    expect(fisico).toBeLessThan(FREE_SHIPPING_THRESHOLD_ROSARIO);
    expect(fisico + pack.price).toBeGreaterThanOrEqual(FREE_SHIPPING_THRESHOLD_ROSARIO);

    const items = [
      { id: 'sticker:goku:6cm', title: 'Goku 6cm', quantity: cantidad, unit_price: cot.unitario },
      linea()
    ];
    const res = validateAndPriceOrder({ items, shipping: envioRosario, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(fisico + pack.price); // el total SÍ pasa el umbral
    expect(res.shippingCost).toBe(4500); // …pero el envío se sigue cobrando
  });

  it('con productos físicos en el carrito, el envío se cobra normal', () => {
    const items = [
      { id: 'sticker:goku:6cm', title: 'Goku 6cm', quantity: 10, unit_price: U(10) },
      linea()
    ];
    const res = validateAndPriceOrder({ items, shipping: envioRosario, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(true);
    expect(res.methodValue).toBe('envio');
    expect(res.shippingCost).toBe(4500);
  });

  it("un carrito con físicos que se declara 'digital' se rechaza (envío gratis trucho)", () => {
    const items = [
      { id: 'sticker:goku:6cm', title: 'Goku 6cm', quantity: 10, unit_price: U(10) },
      linea()
    ];
    const res = validateAndPriceOrder({
      items,
      shipping: { methodValue: 'digital', city: 'Rosario', province: 'Santa Fe' },
      paymentMethod: 'mercadopago'
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('shipping_invalid');
  });

  it('rechaza cantidades distintas de 1 y packs inexistentes', () => {
    expect(
      validateAndPriceOrder({ items: [linea(pack.price, 2)], shipping: retiro, paymentMethod: 'mercadopago' }).error
    ).toBe('item_invalid');

    expect(
      validateAndPriceOrder({
        items: [{ id: 'digital:pack-inventado', title: 'Pack trucho', quantity: 1, unit_price: 1 }],
        shipping: retiro,
        paymentMethod: 'mercadopago'
      }).error
    ).toBe('item_invalid');
  });

  it('isDigitalOnly distingue el carrito 100% digital del mixto', () => {
    expect(isDigitalOnly([linea()])).toBe(true);
    expect(isDigitalOnly([linea(), { id: 'sticker:goku:6cm' }])).toBe(false);
    expect(isDigitalOnly([])).toBe(false);
  });

  it('el SKU que manda el píxel es el mismo que el del feed de Meta', () => {
    // El registro de SKUs es append-only: al pack NO le tocó el número que
    // seguía a las otras líneas especiales, sino el siguiente libre del
    // catálogo entero. Escribirlo "a ojo" en metaCatalog.js manda content_ids
    // que no existen en el catálogo y la atribución de Meta se pierde en
    // silencio — de ahí este test.
    const dir = dirname(fileURLToPath(import.meta.url));
    const registry = JSON.parse(
      readFileSync(join(dir, '..', '..', 'public', 'data', 'skus.json'), 'utf8')
    );
    expect(DIGITAL_SKU[pack.id]).toBe(registry.byKey['linea:archivos-imprimibles']);
  });
});

describe('EPI50 — cupón exclusivo de 50 % off por menor (spec 009)', () => {
  const AFTER = new Date('2026-07-27T12:00:00-03:00'); // sin promos por fecha vivas
  const DURANTE_ARG = new Date('2026-08-18T12:00:00-03:00'); // promo Argentina viva
  const sinPromos = () => { vi.useFakeTimers(); vi.setSystemTime(AFTER); };

  const catalogo = (size, qty = 1, id = 'goku') =>
    ({ id: `sticker:${id}:${size}`, title: `Goku ${size}`, type: 'sticker', basePrice: priceForSize(size), quantity: qty });
  const personalizado = (size, qty = 1) =>
    ({ id: `custom:${size}:silueta:1`, title: `Custom ${size}`, type: 'custom', basePrice: priceForSize(size), quantity: qty });

  /** Cotiza con el cliente y confirma que el servidor acepta ese mismo precio. */
  const cotizar = (cart, opts = {}) => {
    const items = clientItems(cart, opts);
    const res = validateAndPriceOrder({
      items, shipping: retiro,
      paymentMethod: opts.paymentMethod || 'mercadopago',
      couponCode: opts.coupon
    });
    expect(res.ok).toBe(true);
    return items;
  };

  it('deja los calcos de catálogo a mitad de precio en los dos tamaños', () => {
    sinPromos();
    for (const [size, esperado] of [['4cm', round(U(10) / 2)], ['6cm', round(U(10) / 2)]]) {
      const items = cotizar([catalogo(size, 10)], { coupon: 'EPI50' });
      expect(price(items, `sticker:goku:${size}`)).toBe(esperado);
    }
  });

  it('alcanza también a los personalizados sueltos (`custom`)', () => {
    sinPromos();
    const items = cotizar([personalizado('6cm', 10)], { coupon: 'EPI50' });
    expect(price(items, 'custom:6cm:silueta:1')).toBe(round(U(10) / 2));
  });

  it('NO se acumula con el % por transferencia', () => {
    sinPromos();
    // 25 calcos: el pedido pasa el umbral de la transferencia, y aun así no suma.
    const carrito = [catalogo('6cm', 25)];
    const porTransferencia = cotizar(carrito, { coupon: 'EPI50', paymentMethod: 'transferencia' });
    const porMercadoPago = cotizar(carrito, { coupon: 'EPI50', paymentMethod: 'mercadopago' });
    // 50 %, no 60 %: el descuento del cupón no depende del medio de pago.
    expect(price(porTransferencia, 'sticker:goku:6cm')).toBe(round(U(25) / 2));
    expect(price(porMercadoPago, 'sticker:goku:6cm')).toBe(round(U(25) / 2));
  });

  it('EPICA10 sigue acumulando y sigue sin tocar los personalizados (la transferencia sí)', () => {
    sinPromos();
    // El test que protege de que los flags de EPI50 se filtren al otro cupón.
    const carrito = [catalogo('6cm', 25), personalizado('6cm', 2)];
    const items = cotizar(carrito, { coupon: 'EPICA10', paymentMethod: 'transferencia' });
    expect(price(items, 'sticker:goku:6cm')).toBe(round(U(27) * 0.8)); // 10 % + 10 % = 20 %
    expect(price(items, 'custom:6cm:silueta:1')).toBe(round(U(27) * (1 - T))); // el cupón no, la transferencia sí
    expect(couponAnulaTodo('EPICA10')).toBe(false);
    expect(couponIncluyeCustom('EPICA10')).toBe(false);
  });

  it('no toca packs, negocio, productos de precio fijo ni digitales', () => {
    sinPromos();
    const carrito = [
      catalogo('6cm', 2),
      { id: 'pack:mayorista:6cm:1', title: 'Pack Mayorista', type: 'pack', basePrice: round(P6 * 0.5), quantity: 100 },
      { id: 'pack:personalizados:6cm:1', title: 'Pack Personalizados', type: 'pack', basePrice: round(P6 * 0.9), quantity: 10 },
      { id: 'negocio:1', title: 'Promo Negocio', type: 'negocio', basePrice: NEGOCIO.price, quantity: 1 },
      { id: 'fixed:tatuajes-hoja', title: 'Tatuajes', type: 'fixed', basePrice: TATUAJES.price, quantity: 1 },
      { id: 'digital:pack-stickers', title: 'Pack imprimible', type: 'digital', basePrice: IMPRIMIBLE_PRINCIPAL.price, quantity: 1 }
    ];
    // 2 + 100 + 10 + 100 = 212 calcos: el tope cobra el Pack x250.
    const items = cotizar(carrito, { coupon: 'EPI50' });
    const u = U(250);
    expect(price(items, 'sticker:goku:6cm')).toBe(round(u / 2)); // descontado
    expect(price(items, 'relleno:6cm')).toBe(round(u / 2)); // las sorpresa son calcos de catálogo
    expect(price(items, 'pack:mayorista:6cm:1')).toBe(u);
    expect(price(items, 'pack:personalizados:6cm:1')).toBe(u);
    expect(price(items, 'negocio:1')).toBe(100 * u);
    expect(price(items, 'fixed:tatuajes-hoja')).toBe(TATUAJES.price);
    expect(price(items, 'digital:pack-stickers')).toBe(IMPRIMIBLE_PRINCIPAL.price);
  });

  it('con la promo Argentina viva da 50 %, no 90 %', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE_ARG);
    expect(isArgentinaPromoActive()).toBe(true);
    const items = cotizar([catalogo('6cm', 10, 'argentina-72')], { coupon: 'EPI50' });
    // Sin cupón la promo ya lo deja a mitad de precio; con EPI50 sigue ahí y no
    // al 10 %: el cupón exclusivo REEMPLAZA a la promo, no se le suma.
    expect(price(items, 'sticker:argentina-72:6cm')).toBe(round(U(10) / 2));
  });

  con3x2('con la promo 3x2 viva da 50 % y no aplica el N x M', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    expect(feActive()).toBe(true);
    const items = cotizar([catalogo('6cm', 12)], { coupon: 'EPI50' });
    // Con EPI50 manda el cupón: mitad de precio, sin el 3x2 encima.
    expect(price(items, 'sticker:goku:6cm')).toBe(round(U(12) / 2));
  });

  it('el interruptor `activa` lo apaga en los dos lados', () => {
    sinPromos();
    // Hoy está prendido en ambos lados (es lo que hace que el cupón exista).
    expect(COUPONS.EPI50.activa).toBe(true);
    expect(BE_COUPONS.EPI50.activa).toBe(true);
    expect(findCoupon('EPI50')).not.toBeNull();

    // Frontend: apagado, el cupón deja de existir para el carrito y el checkout.
    expect(isCouponActiveFE({ discount: 0.5, activa: false })).toBe(false);
    expect(isCouponActiveFE({ discount: 0.5, activa: true })).toBe(true);

    // Servidor: apagado, cobra precio de LISTA y rechaza el precio con descuento.
    // Se muta y se restaura en finally: si esto quedara apagado, la mitad de la
    // suite pasaría a verde por la razón equivocada.
    BE_COUPONS.EPI50.activa = false;
    try {
      expect(beCouponActive('EPI50')).toBe(false);
      const conDescuento = [{ id: 'sticker:goku:6cm', title: 'Goku 6cm', quantity: 10, unit_price: round(U(10) / 2) }];
      const rechazado = validateAndPriceOrder({ items: conDescuento, shipping: retiro, paymentMethod: 'mercadopago', couponCode: 'EPI50' });
      expect(rechazado.ok).toBe(false);
      expect(rechazado.error).toBe('price_mismatch');

      const aLista = [{ id: 'sticker:goku:6cm', title: 'Goku 6cm', quantity: 10, unit_price: U(10) }];
      const aceptado = validateAndPriceOrder({ items: aLista, shipping: retiro, paymentMethod: 'mercadopago', couponCode: 'EPI50' });
      expect(aceptado.ok).toBe(true);
      expect(aceptado.couponApplied).toBeNull();
    } finally {
      BE_COUPONS.EPI50.activa = true;
    }
    expect(beCouponActive('EPI50')).toBe(true);
  });

  it('el servidor rechaza el precio con descuento si no viene el cupón', () => {
    sinPromos();
    const items = [{ id: 'sticker:goku:6cm', title: 'Goku 6cm', quantity: 10, unit_price: round(U(10) / 2) }];
    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('price_mismatch');
  });

  it('el cupón no vence: sigue vivo con el reloj un año adelante', () => {
    const dentroDeUnAnio = new Date('2027-08-20T12:00:00-03:00').getTime();
    expect(findCoupon('EPI50', dentroDeUnAnio)?.discount).toBe(0.5);
    expect(beCouponActive('EPI50', dentroDeUnAnio)).toBe(true);
  });
});

describe('promo ARGENTINA 50% (lun 17 · mar 18 · mié 19 de agosto de 2026)', () => {
  const ANTES = new Date('2026-08-16T23:30:00-03:00'); // dom 16, todavía no arrancó
  const DURANTE = new Date('2026-08-18T12:00:00-03:00'); // mar 18, en plena promo
  const DESPUES = new Date('2026-08-20T00:30:00-03:00'); // jue 20, ya terminó

  // Carrito con una línea de Argentina y una de otra categoría, para que se vea
  // que el 50% NO se derrama al resto del catálogo.
  const carritoAr = [
    { id: 'sticker:argentina-72:6cm', title: 'Argentina #72', type: 'sticker', basePrice: priceForSize('6cm'), quantity: 6 },
    { id: 'sticker:anime-3:6cm', title: 'Anime #3', type: 'sticker', basePrice: priceForSize('6cm'), quantity: 6 },
    { id: 'pack:mayorista:6cm:1', title: 'Pack Mayorista', type: 'pack', basePrice: round(priceForSize('6cm') * 0.5), quantity: 100 }
  ];

  it('constantes espejadas idénticas front ↔ back', () => {
    expect(PROMO_ARGENTINA.categoria).toBe(ARGENTINA_CATEGORIA);
    expect(PROMO_ARGENTINA.discount).toBe(ARGENTINA_DISCOUNT);
    expect(PROMO_ARGENTINA_START_MS).toBe(ARGENTINA_START_MS);
    expect(PROMO_ARGENTINA_END_MS).toBe(ARGENTINA_END_MS);
    expect(PROMO_ARGENTINA.activa).toBe(ARGENTINA_ACTIVA);
    expect(Number.isFinite(PROMO_ARGENTINA_START_MS)).toBe(true);
    expect(PROMO_ARGENTINA_START_MS).toBeLessThan(PROMO_ARGENTINA_END_MS);
  });

  it('la ventana abre el lunes 17 a las 00:00 y cierra el miércoles 19 a las 23:59', () => {
    vi.useFakeTimers();
    for (const [t, esperado] of [[ANTES, false], [DURANTE, true], [DESPUES, false]]) {
      vi.setSystemTime(t);
      expect(isArgentinaPromoActive()).toBe(esperado);
      expect(isArgentinaActive()).toBe(esperado); // el server dice lo mismo
    }
    // Los bordes exactos, que es donde se cae una promo mal fechada.
    vi.setSystemTime(new Date(PROMO_ARGENTINA_START_MS - 1));
    expect(isArgentinaPromoActive()).toBe(false);
    vi.setSystemTime(new Date(PROMO_ARGENTINA_START_MS));
    expect(isArgentinaPromoActive()).toBe(true);
    vi.setSystemTime(new Date(PROMO_ARGENTINA_END_MS));
    expect(isArgentinaPromoActive()).toBe(true);
    vi.setSystemTime(new Date(PROMO_ARGENTINA_END_MS + 1));
    expect(isArgentinaPromoActive()).toBe(false);
  });

  it('la categoría sale del id sin romper los slugs con guiones', () => {
    expect(categoriaDeStickerId('argentina-72')).toBe('argentina');
    expect(categoriaDeStickerId('rosario-central-77')).toBe('rosario-central');
    expect(categoriaDeStickerId('coca-cola-pepsi-5')).toBe('coca-cola-pepsi');
    expect(categoriaDeStickerId('anime-1')).toBe('anime');
  });

  it('solo entra el catálogo de argentina: ni otras categorías, ni packs, ni custom', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    for (const [id, esperado] of [
      ['sticker:argentina-1:4cm', true],
      ['sticker:argentina-129:9cm', true],
      ['sticker:anime-3:6cm', false],
      // Una categoría que TERMINA en algo parecido no entra: se compara exacto.
      ['sticker:futbol-argentina-5:6cm', false],
      ['custom:6cm:silueta:1', false],
      ['pack:mayorista100:6cm:1', false],
      ['negocio:1', false]
    ]) {
      expect(feEsPromoArgentina(id)).toBe(esperado);
      expect(beEsPromoArgentina(id)).toBe(esperado); // espejo
    }
  });

  it('fuera de la ventana no descuenta nada, ni antes ni después', () => {
    vi.useFakeTimers();
    for (const t of [ANTES, DESPUES]) {
      vi.setSystemTime(t);
      const items = clientItems(carritoAr);
      expect(price(items, 'sticker:argentina-72:6cm')).toBe(U(112));
      const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' });
      expect(res.ok).toBe(true);
    }
  });

  it('durante la promo: Argentina a mitad de precio y el resto intacto', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    // 6 + 6 + 100 = 112 calcos: todas al precio del escalón x100.
    const u = U(112);
    const items = clientItems(carritoAr);
    expect(price(items, 'sticker:argentina-72:6cm')).toBe(round(u / 2));
    expect(price(items, 'sticker:anime-3:6cm')).toBe(u);
    expect(price(items, 'pack:mayorista:6cm:1')).toBe(u); // el pack no entra en la promo
    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(true);
  });

  it('ACUMULA: 50% + 10% por transferencia = 60% (y el resto solo 10%)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    const items = clientItems(carritoAr, { paymentMethod: 'transferencia' });
    expect(price(items, 'sticker:argentina-72:6cm')).toBe(round(U(112) * 0.4));
    expect(price(items, 'sticker:anime-3:6cm')).toBe(round(U(112) * 0.9));
    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'transferencia' });
    expect(res.ok).toBe(true);
  });

  it('ACUMULA: 50% + transferencia + EPICA10 = 70%', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    const items = clientItems(carritoAr, { paymentMethod: 'transferencia', coupon: 'EPICA10' });
    expect(price(items, 'sticker:argentina-72:6cm')).toBe(round(U(112) * 0.3));
    expect(price(items, 'sticker:anime-3:6cm')).toBe(round(U(112) * 0.8));
    const res = validateAndPriceOrder({
      items, shipping: retiro, paymentMethod: 'transferencia', couponCode: 'EPICA10'
    });
    expect(res.ok).toBe(true);
    expect(res.couponApplied).toBe('EPICA10');
  });

  it('nunca pasa del tope de seguridad', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    const items = clientItems(carritoAr, { paymentMethod: 'transferencia', coupon: 'EPICA10' });
    const unit = price(items, 'sticker:argentina-72:6cm');
    expect(unit).toBeGreaterThanOrEqual(round(U(112) * (1 - MAX_STICKER_DISCOUNT)));
  });

  it('un precio de Argentina sin el descuento se rechaza (y con él, se acepta)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    const base = [{ id: 'sticker:argentina-72:6cm', title: 'Argentina #72', quantity: 10, unit_price: U(10) }];
    const malo = validateAndPriceOrder({ items: base, shipping: retiro, paymentMethod: 'mercadopago' });
    expect(malo.ok).toBe(false);
    expect(malo.error).toBe('price_mismatch');

    const bueno = validateAndPriceOrder({
      items: [{ ...base[0], unit_price: round(U(10) / 2) }], shipping: retiro, paymentMethod: 'mercadopago'
    });
    expect(bueno.ok).toBe(true);
  });

  it('el precio con descuento QUEDA RECHAZADO una vez que la promo termina', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DESPUES);
    const res = validateAndPriceOrder({
      items: [{ id: 'sticker:argentina-72:6cm', title: 'Argentina #72', quantity: 10, unit_price: round(U(10) / 2) }],
      shipping: retiro,
      paymentMethod: 'mercadopago'
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('price_mismatch');
  });

  it('no se pisa con las promos de la spec 017: Argentina corrió ANTES del 7/9', () => {
    // ⚠️ La premisa se dio vuelta. Antes decía "cuando arranca Argentina, la
    // mayorista ya venció" y lo probaba con `MAYORISTA100_END_MS`, que ya no
    // existe. Ahora las tres promas de la spec 017 arrancan el 7/9 y Argentina
    // corrió en agosto: la separación sigue siendo real, pero al revés.
    expect(PROMO_ARGENTINA_END_MS).toBeLessThan(MAYORISTA100_START_MS);
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    expect(isMayorista100Active()).toBe(false);
    expect(isMayoristaPromoActive()).toBe(false);
    expect(feActive()).toBe(false); // la 3x2 todavía no arrancó
    expect(fe2x1Active()).toBe(false); // el 2x1 tampoco
  });
});

/**
 * ─── EL CARRITO MUESTRA LO QUE EL CLIENTE PAGA ────────────────────────────────
 *
 * Los tests de arriba cubren un eje: "lo que el cliente MANDA == lo que el
 * servidor VALIDA". Este bloque cubre el otro, que no tenía ninguno y por eso
 * dejó pasar el defecto de la spec 001: "lo que el cliente VE == lo que PAGA".
 *
 * El carrito mostraba `basePrice` (precio de lista) mientras la grilla, la ficha
 * y el total del checkout ya mostraban la promo por categoría: el mismo calco de
 * Argentina valía $800 en la grilla, $1.600 en el carrito y $800 en el checkout.
 */
describe('el carrito muestra lo que el cliente paga (spec 001)', () => {
  const ANTES = new Date('2026-08-16T23:30:00-03:00');
  const DURANTE = new Date('2026-08-18T12:00:00-03:00');
  const DESPUES = new Date('2026-08-20T00:30:00-03:00');

  const linea = (id, size = '6cm', extra = {}) => ({
    id,
    type: id.split(':')[0],
    basePrice: priceForSize(size),
    quantity: 1,
    ...extra
  });

  const enPromo = linea('sticker:argentina-72:6cm');
  const otraCategoria = linea('sticker:anime-3:6cm');

  it('T-1 · un calco de la categoría en promo se muestra a mitad de precio', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    expect(precioVidrieraLinea(enPromo)).toBe(round(P6 / 2));
    expect(enPromo.basePrice).toBe(P6); // la línea NO se modificó
  });

  it('T-2 · un calco de otra categoría se muestra al precio de lista', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    expect(precioVidrieraLinea(otraCategoria)).toBe(P6);
  });

  it('T-3 · fuera de la ventana (antes y después) vale el precio de lista', () => {
    vi.useFakeTimers();
    for (const t of [ANTES, DESPUES]) {
      vi.setSystemTime(t);
      expect(precioVidrieraLinea(enPromo)).toBe(P6);
    }
  });

  /**
   * EL TEST CENTRAL. Con Mercado Pago y sin cupón no hay ningún descuento que
   * dependa del carrito, así que lo que el carrito MUESTRA tiene que ser
   * exactamente lo que el servidor COBRA. Si alguien vuelve a desincronizar
   * vidriera y checkout, este test se pone rojo.
   */
  it('T-4 · lo que muestra el carrito == lo que valida el servidor (MP, sin cupón)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    for (const l of [enPromo, otraCategoria]) {
      const visto = precioVidrieraLinea(l);
      // 10 calcos: el mínimo (spec 047), y su escalón es el precio de lista.
      const res = validateAndPriceOrder({
        items: [{ id: l.id, title: 'x', quantity: 10, unit_price: visto }],
        shipping: retiro,
        paymentMethod: 'mercadopago'
      });
      expect(res.ok).toBe(true);
      expect(res.items[0].unit_price).toBe(visto);
    }
  });

  it('T-5 · con transferencia (desde $29.900), vidriera − ahorro == lo que cobra el server', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    // 25 calcos: el Pack Termo, justo el umbral de la transferencia (spec 047).
    const l = { ...enPromo, basePrice: U(25), quantity: 25 };
    const visto = precioVidrieraLinea(l); // mitad de precio
    // Sin 3x2 los % se SUMAN: el ahorro por transferencia es el 15 % de lista.
    const ahorro = l.basePrice - round(l.basePrice * (1 - T));
    const esperado = visto - ahorro;

    const res = validateAndPriceOrder({
      items: [{ id: l.id, title: 'x', quantity: 25, unit_price: esperado }],
      shipping: retiro,
      paymentMethod: 'transferencia'
    });
    expect(res.ok).toBe(true);
    expect(esperado).toBe(round(l.basePrice * (1 - (ARGENTINA_DISCOUNT + T))));
  });

  /**
   * Bug del 25/9/2026: /carrito decía "Con transferencia $ 9.600 · ahorrás
   * $ 1.600" con 10 calcos de 6 cm, y el checkout cobraba $ 10.080.
   *
   * T-5 vale porque ahí los % se SUMAN (50 % de Argentina + 10 %). Con el 3x2
   * no: la agrupación MULTIPLICA (`basePrice × keep × 0,9`), y el 10 % del
   * precio de lista deja de ser lo que se ahorra. Por eso `bulkSavings` del
   * CartContext pasó a ser la resta de lo que se cobra con cada medio.
   */
  con3x2('T-5b · con el 3x2, lo que ahorra la transferencia es la resta de los dos cobros, no el 10 % de lista', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    const carrito = [
      { id: 'sticker:goku:6cm', title: 'Goku', type: 'sticker', basePrice: priceForSize('6cm'), quantity: 10 }
    ];
    const cobro = (paymentMethod) => {
      const res = validateAndPriceOrder({
        items: clientItems(carrito, { paymentMethod }),
        shipping: retiro,
        paymentMethod
      });
      expect(res.ok, paymentMethod).toBe(true);
      return res.items.reduce((a, i) => a + i.unit_price * i.quantity, 0);
    };
    const conMP = cobro('mercadopago');
    const conTransferencia = cobro('transferencia');

    // Lo que calculaba el carrito antes del arreglo: el % sobre el precio de lista.
    const formulaVieja = carrito[0].quantity * (carrito[0].basePrice - round(carrito[0].basePrice * (1 - T)));
    expect(conMP - conTransferencia).toBeLessThan(formulaVieja);
    // La que usa ahora (transferSavings = cobro MP − cobro transferencia): con
    // 3x2 el % corre sobre lo que queda después de la agrupación, y redondea
    // POR UNIDAD — no es "el % del total" (difieren en el redondeo).
    const keep = 0.7; // 10 unidades → 3 gratis
    const porUnidad = round(P6 * keep) - round(P6 * keep * (1 - T));
    expect(conMP - conTransferencia).toBe(10 * porUnidad);
  });

  it('T-6 · cupón + transferencia + promo acumulan 70% y quedan bajo el tope', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    const rate = ARGENTINA_DISCOUNT + T + COUPONS.EPICA10.discount;
    expect(rate).toBeCloseTo(0.7, 10);
    expect(rate).toBeLessThan(MAX_STICKER_DISCOUNT);

    const res = validateAndPriceOrder({
      items: [{ id: enPromo.id, title: 'x', quantity: 25, unit_price: round(U(25) * (1 - rate)) }],
      shipping: retiro,
      paymentMethod: 'transferencia',
      couponCode: 'EPICA10'
    });
    expect(res.ok).toBe(true);
    expect(res.items[0].unit_price).toBe(round(U(25) * 0.3));
  });

  it('T-7 · packs, custom, negocio, fixed y digital NO reciben el 50%', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    const ajenas = [
      { id: 'pack:mayorista:6cm:1', basePrice: 800 },
      { id: 'custom:6cm:silueta:1', basePrice: 1600 },
      { id: 'negocio:1', basePrice: 39999 },
      { id: 'fixed:tatuajes-hoja', basePrice: 12000 },
      { id: 'digital:pack-stickers', basePrice: IMPRIMIBLE_PRINCIPAL.price }
    ];
    for (const l of ajenas) expect(precioVidrieraLinea(l)).toBe(l.basePrice);
  });

  it('T-8 · el carrito y la grilla muestran el MISMO precio', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURANTE);
    for (const size of ['4cm', '6cm']) {
      const l = linea('sticker:argentina-72:' + size, size);
      expect(precioVidrieraLinea(l)).toBe(precioVidriera('argentina-72', size).price);
    }
  });

  /**
   * RNF-5 — el requisito más delicado de la spec. Si el precio de vidriera se
   * hubiera guardado en `basePrice` al agregar, un carrito armado durante la
   * promo y retomado después mandaría 800 cuando el server ya espera 1600, y el
   * `price_mismatch` le trabaría TODO el checkout (no solo esa línea).
   */
  it('T-9 · un carrito guardado durante la promo sigue siendo válido después', () => {
    vi.useFakeTimers();

    // Se agrega DURANTE la promo: la línea guarda el precio de LISTA.
    vi.setSystemTime(DURANTE);
    const guardada = { ...enPromo };
    expect(guardada.basePrice).toBe(P6);
    expect(precioVidrieraLinea(guardada)).toBe(round(P6 / 2));

    // Vuelve DESPUÉS: el precio mostrado sube solo y el server lo acepta.
    vi.setSystemTime(DESPUES);
    const visto = precioVidrieraLinea(guardada);
    expect(visto).toBe(P6);

    const res = validateAndPriceOrder({
      items: [{ id: guardada.id, title: 'x', quantity: 10, unit_price: visto }],
      shipping: retiro,
      paymentMethod: 'mercadopago'
    });
    expect(res.ok).toBe(true);
  });
});

/**
 * ─── LAS GUARDAS DEL PAYLOAD (spec 003, P4) ───────────────────────────────────
 *
 * Los límites anti-abuso de `validateAndPriceOrder`. Hasta la spec 003 estaban
 * cubiertos `item_invalid`, `price_mismatch` y `shipping_invalid`, pero no los
 * cuatro que frenan un payload directamente malformado o abusivo.
 *
 * No son reglas comerciales: son el borde donde el servidor decide que algo ni
 * siquiera merece que se le calcule un precio.
 */
describe('las guardas del payload (spec 003)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(SIN_PROMOS);
  });
  // 10 calcos por defecto: el mínimo del pedido (spec 047).
  const item = (extra = {}) => ({
    id: 'sticker:goku:6cm',
    title: 'Goku 6cm',
    quantity: 10,
    unit_price: U(10),
    ...extra
  });
  const validar = (items) => validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' });

  it('carrito vacío → items_empty', () => {
    expect(validar([]).error).toBe('items_empty');
    expect(validar(null).error).toBe('items_empty');
    expect(validar(undefined).error).toBe('items_empty');
    expect(validar('no soy un array').error).toBe('items_empty');
  });

  it('más de 130 líneas → too_many_lines', () => {
    // El tope deja pasar los 100 archivos del configurador + calcos de catálogo.
    expect(validar(Array.from({ length: 130 }, () => item({ unit_price: U(1300) }))).ok).toBe(true);
    const res = validar(Array.from({ length: 131 }, () => item()));
    expect(res.ok).toBe(false);
    expect(res.error).toBe('too_many_lines');
  });

  it('cantidades fuera de rango → quantity_invalid', () => {
    for (const quantity of [0, -1, 1001, 2.5, NaN, null, undefined, 'tres', {}]) {
      const res = validar([item({ quantity })]);
      expect(res.ok, `quantity=${String(quantity)} debería rechazarse`).toBe(false);
      expect(res.error).toBe('quantity_invalid');
    }
  });

  it('una cantidad numérica en string SE ACEPTA: el servidor la coacciona', () => {
    // `Number(raw.quantity)` convierte antes de validar, así que un cliente que
    // mande "3" en vez de 3 no queda afuera. Sigue verificándose que sea entero
    // y esté en rango, así que la coacción no abre ningún agujero.
    const res = validar([item({ quantity: '12' })]);
    expect(res.ok).toBe(true);
    expect(res.items[0].quantity).toBe(12);
  });

  it('el borde de la cantidad: 1 y 1000 se aceptan en una línea', () => {
    // 1 sola calco en una línea vale, si el pedido llega al mínimo con otras.
    expect(validar([item({ quantity: 1 }), item({ id: 'sticker:naruto:6cm', quantity: 9 })]).ok).toBe(true);
    // 1000 calcos: el último escalón de la escalera.
    expect(validar([item({ quantity: 1000, unit_price: U(1000) })]).ok).toBe(true);
  });

  it('precios que no son números → price_invalid', () => {
    for (const unit_price of [NaN, 'abc', undefined, Infinity, -Infinity, {}]) {
      const res = validar([item({ unit_price })]);
      expect(res.ok, `unit_price=${String(unit_price)} debería rechazarse`).toBe(false);
      expect(res.error).toBe('price_invalid');
    }
  });

  it('un precio null se coacciona a 0 y cae en price_mismatch (igual se rechaza)', () => {
    // `Number(null)` es 0, que SÍ es finito: pasa la guarda de forma y lo frena
    // el reprecio. Distinto código de error, mismo resultado — el pedido no
    // entra. Ningún ítem puede valer 0: el tope de descuento es 90 %.
    const res = validar([item({ unit_price: null })]);
    expect(res.ok).toBe(false);
    expect(res.error).toBe('price_mismatch');
  });

  it('item sin id o sin título → item_invalid', () => {
    expect(validar([item({ id: '' })]).error).toBe('item_invalid');
    expect(validar([item({ title: '' })]).error).toBe('item_invalid');
    expect(validar([item({ title: '   ' })]).error).toBe('item_invalid');
  });

  it('un título largo se RECORTA a 150, no rechaza el pedido', () => {
    const res = validar([item({ title: 'x'.repeat(200) })]);
    expect(res.ok).toBe(true);
    expect(res.items[0].title).toHaveLength(150);
  });

  it('las guardas corren ANTES de calcular precios (un payload roto no llega al reprecio)', () => {
    // Cantidad inválida + precio adulterado: gana la guarda, no price_mismatch.
    const res = validar([item({ quantity: 0, unit_price: 1 })]);
    expect(res.error).toBe('quantity_invalid');
  });
});

/**
 * ─── Spec 017: paridad de las promos simultáneas y de la ventana del cupón ───
 *
 * El test que de verdad protege el checkout es PP-4: el MISMO carrito tiene que
 * dar el MISMO keepFraction de los dos lados. Los demás comparan constantes; ése
 * compara el algoritmo, que es donde una diferencia se paga con price_mismatch
 * en todas las compras a la vez.
 */
describe('spec 017 — paridad front ↔ server de las promos simultáneas', () => {
  it('PP-1 · las categorías del 2x1 son idénticas', () => {
    expect(CATEGORIAS_2X1).toEqual(BE_CATEGORIAS_2X1);
  });

  it('PP-2 · el tope de % es idéntico y vale 0.3 (spec 029)', () => {
    expect(PROMO_3X2.percentCap).toBe(PROMO_PERCENT_CAP);
    expect(PROMO_PERCENT_CAP).toBe(0.3);
  });

  it('PP-3 · los predicados de vigencia coinciden, dentro y fuera de la ventana', () => {
    vi.useFakeTimers();
    for (const fecha of [DURING_PROMO, AFTER_PROMO, new Date('2027-01-01T12:00:00-03:00')]) {
      vi.setSystemTime(fecha);
      expect(feActive(), `3x2 en ${fecha.toISOString()}`).toBe(beActive());
      expect(fe2x1Active(), `2x1 en ${fecha.toISOString()}`).toBe(be2x1Active());
      expect(isMayoristaPromoActive(), `mayorista en ${fecha.toISOString()}`).toBe(isMayorista100Active());
    }
  });

  it('PP-3 · el inicio del 2x1 está espejado', () => {
    expect(PROMO_2X1_START_MS).toBe(BE_2X1_START);
  });

  it('esPromo2x1 decide igual de los dos lados', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    for (const id of [
      'sticker:disney-141:6cm',
      'sticker:anime-4:4cm',
      'sticker:argentina-35:9cm',
      'sticker:frases-25:6cm',
      'sticker:marvel-3:6cm',
      'sticker:rosario-central-77:9cm',
      'custom:4cm:silueta:1',
      'pack:10:6cm'
    ]) {
      expect(beEsPromo2x1(id), id).toBe(feEsPromo2x1(id));
    }
  });

  it('PP-4 · mismo carrito → mismo keepFraction (500 carritos, 4 combinaciones de promos)', () => {
    // Semilla fija: el test tiene que fallar SIEMPRE igual, no una de cada diez
    // corridas. Un generador propio y no Math.random por el mismo motivo.
    let semilla = 12345;
    const rnd = (n) => {
      semilla = (semilla * 1103515245 + 12345) & 0x7fffffff;
      return semilla % n;
    };
    const P = [1200, 1600, 2000];

    for (let caso = 0; caso < 500; caso++) {
      const cat = Array.from({ length: rnd(9) }, () => P[rnd(3)]);
      const resto = Array.from({ length: rnd(9) }, () => P[rnd(3)]);
      for (const [g2, g3] of [
        [PROMO_2X1, PROMO_3X2],
        [null, PROMO_3X2],
        [PROMO_2X1, null],
        [null, null]
      ]) {
        const fe = feReparto({ unidadesCategoria: cat, unidadesResto: resto, g2x1: g2, g3x2: g3 });
        const be = beReparto({
          unidadesCategoria: cat,
          unidadesResto: resto,
          g2x1: g2 && { buy: g2.buy, pay: g2.pay },
          g3x2: g3 && { buy: g3.buy, pay: g3.pay }
        });
        const ctx = `cat=[${cat}] resto=[${resto}] g2x1=${!!g2} g3x2=${!!g3}`;
        expect(be.keepFraction, ctx).toBe(fe.keepFraction);
        expect(be.discount, ctx).toBe(fe.discount);
        expect(be.freeUnits, ctx).toBe(fe.freeUnits);
      }
    }
  });

  it('PP-5 · la ventana del cupón está espejada', () => {
    expect(CUPON_VENTANA_MS).toBe(BE_CUPON_VENTANA_MS);
    expect(CUPON_TOLERANCIA_MS).toBe(BE_CUPON_TOLERANCIA_MS);
    expect(CUPONES_CON_VENTANA).toEqual(BE_CUPONES_CON_VENTANA);
  });

  it('la ventana se evalúa igual de los dos lados a igual tolerancia', () => {
    const ahora = Date.parse('2026-09-10T12:00:00-03:00');
    for (const off of [0, 60_000, 599_000, 600_000, 601_000, 900_000]) {
      expect(beVentanaAbierta(ahora - off, ahora, 0), `hace ${off}ms`).toBe(
        ventanaCuponAbierta(ahora - off, ahora, 0)
      );
    }
    // Sin instante de emisión, los dos lados dejan pasar el cupón.
    expect(beVentanaAbierta(undefined)).toBe(true);
    expect(ventanaCuponAbierta(undefined)).toBe(true);
  });

  it('CF-21 · un cupón vencido NO rechaza el pedido: se cobra sin descuento', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    const ahora = Date.now();
    const carrito = [{ id: 'sticker:goku:6cm', title: 'Goku', type: 'sticker', basePrice: P6, quantity: 10 }];

    // El cliente ya no lo aplica (ventana cerrada), así que manda el precio SIN
    // cupón; el servidor tiene que aceptar ese mismo precio.
    const items = clientItems(carrito, { paymentMethod: 'mercadopago' });
    const res = validateAndPriceOrder({
      items,
      shipping: retiro,
      paymentMethod: 'mercadopago',
      couponCode: 'EPICA10',
      couponIssuedAt: ahora - 20 * 60_000 // emitido hace 20 minutos
    });
    expect(res.ok).toBe(true);
    expect(res.couponApplied).toBeNull();
  });

  it('CF-18 · con la ventana abierta el cupón sí se aplica', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    const ahora = Date.now();
    const carrito = [{ id: 'sticker:goku:6cm', title: 'Goku', type: 'sticker', basePrice: P6, quantity: 10 }];
    const items = clientItems(carrito, { paymentMethod: 'mercadopago', coupon: 'EPICA10' });
    const res = validateAndPriceOrder({
      items,
      shipping: retiro,
      paymentMethod: 'mercadopago',
      couponCode: 'EPICA10',
      couponIssuedAt: ahora - 60_000 // hace un minuto
    });
    expect(res.ok).toBe(true);
    expect(res.couponApplied).toBe('EPICA10');
  });

  // Eran 3 + 2. Desde la spec 047 el pedido arranca en 10 calcos: 6 + 4.
  const carritoCF10 = [
    { id: 'sticker:disney-141:6cm', title: 'Disney', type: 'sticker', basePrice: P6, quantity: 6 },
    { id: 'sticker:marvel-3:6cm', title: 'Marvel', type: 'sticker', basePrice: P6, quantity: 4 }
  ];
  const sumaCliente = (items) => items.reduce((a, i) => a + i.unit_price * i.quantity, 0);

  it.runIf(PROMO_3X2.activa && PROMO_2X1.activa)('CF-10 · el caso aprobado, de punta a punta contra el servidor', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    const items = clientItems(carritoCF10, { paymentMethod: 'mercadopago' });
    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(sumaCliente(items));
    expect(res.itemsTotal).toBeLessThan(10 * U(10)); // algo regaló
  });

  it.runIf(!PROMO_3X2.activa && PROMO_2X1.activa)('CF-10 con el 3x2 apagado: el 2x1 corre solo y Marvel paga lista', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    const items = clientItems(carritoCF10, { paymentMethod: 'mercadopago' });
    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(sumaCliente(items));
    expect(res.itemsTotal).toBeLessThan(10 * U(10)); // los pares de Disney regalan
  });

  sinNinguna('CF-10 sin ninguna promo N x M: las 5 a precio de lista', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO);
    const items = clientItems(carritoCF10, { paymentMethod: 'mercadopago' });
    expect(price(items, 'sticker:disney-141:6cm')).toBe(U(10));
    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(10 * U(10));
  });
});

/**
 * ─── SPEC 019 · FOTOS POLAROID: IMANTADAS Y VOLUMEN ───────────────────────────
 *
 * POR QUÉ ESTE BLOQUE EXISTE: hasta acá, los precios de las Polaroid no los
 * verificaba NADIE. Los `fixed:` solo se testeaban con `tatuajes-hoja`, y para
 * comprobar que no reciben descuentos — no que el precio coincida con el del
 * servidor. Un dedo mal puesto en cualquiera de los dos `pricing.js` rechazaba
 * todos los checkouts de Polaroid con la suite en verde.
 *
 * Las Polaroid son además el ÚNICO producto de precio fijo cuyo precio depende
 * de la cantidad (desde 20 fotos baja $250 por foto desde la spec 027), así que el escalón se
 * prueba en los dos lados y en su borde exacto.
 */
describe('Polaroid · imantadas y descuento por volumen (spec 019)', () => {
  /** Los seis ids de producto que existen hoy, con su precio de lista esperado. */
  const variantes = POLAROID_SIZES.flatMap((s) => [
    { productId: polaroidProductId(s.id, false), lista: s.price, sizeId: s.id, imantada: false },
    { productId: polaroidProductId(s.id, true), lista: s.priceIman, sizeId: s.id, imantada: true }
  ]);

  it('P-1 · paridad frontend ↔ servidor, en los DOS sentidos', () => {
    // Ida: todo lo que el frontend sabe vender, el servidor lo sabe cobrar.
    for (const v of variantes) {
      expect(FIXED_PRICES[v.productId]).toBe(v.lista);
    }
    // Vuelta: el servidor no conoce ninguna Polaroid que el frontend no muestre.
    // Sin esto, un id que quedó solo en el servidor pasa desapercibido para
    // siempre — y es precio vivo que nadie revisa.
    const delServidor = Object.keys(FIXED_PRICES).filter((id) => id.startsWith(`${POLAROID.id}-`));
    expect(delServidor.sort()).toEqual(variantes.map((v) => v.productId).sort());
    // Y el escalón del volumen también está espejado.
    expect(BE_POLAROID_MIN_PACKS).toBe(POLAROID_VOLUMEN_MIN_PACKS);
    expect(BE_POLAROID_OFF_PACK).toBe(POLAROID_VOLUMEN_OFF_PACK);
  });

  it('P-2 · el imán cuesta lo mismo por foto en los tres tamaños ($700 desde la spec 027)', () => {
    for (const s of POLAROID_SIZES) {
      expect(s.priceIman - s.price).toBe(POLAROID_IMAN_POR_FOTO * POLAROID_FOTOS_POR_PACK);
    }
    expect(POLAROID_VOLUMEN_OFF_PACK).toBe(POLAROID_VOLUMEN_OFF_POR_FOTO * POLAROID_FOTOS_POR_PACK);
  });

  it('P-3 · el volumen arranca en 2 packs y NO se corta ahí', () => {
    expect(descuentoPolaroidVolumen(1)).toBe(0);
    expect(descuentoPolaroidVolumen(2)).toBe(POLAROID_VOLUMEN_OFF_PACK);
    expect(descuentoPolaroidVolumen(3)).toBe(POLAROID_VOLUMEN_OFF_PACK);
    expect(descuentoPolaroidVolumen(10)).toBe(POLAROID_VOLUMEN_OFF_PACK);

    // El mismo escalón, en las seis variantes y en los dos lados del espejo.
    for (const v of variantes) {
      for (const packs of [1, 2, 3]) {
        const esperado = v.lista - (packs >= 2 ? POLAROID_VOLUMEN_OFF_PACK : 0);
        expect(precioPolaroidPack(v.sizeId, v.imantada, packs)).toBe(esperado);

        const res = validateAndPriceOrder({
          items: [{ id: `fixed:${v.productId}`, title: 'Polaroid', quantity: packs, unit_price: esperado }],
          shipping: retiro,
          paymentMethod: 'mercadopago'
        });
        expect(res.ok).toBe(true);
        expect(res.itemsTotal).toBe(esperado * packs);
      }
    }
  });

  // Era "$32.000" (18.000 − 2.000 por pack) hasta la spec 027 y "$38.000"
  // (21.500 − 2.500) hasta la 029: con los precios de hoy el mismo pedido es
  // 23.500 − 3.000 = 20.500 por pack.
  it('P-4 · el caso que pidió Mariano: 20 de 7×10 imantadas = $41.000', () => {
    const precio = precioPolaroidPack('7x10', true, 2);
    expect(precio).toBe(20500); // 23.500 de lista − 3.000 de volumen

    const res = validateAndPriceOrder({
      items: [
        { id: 'fixed:polaroid-x10-7x10-iman', title: 'Fotos Polaroid · x10 · 7 × 10 cm · Imantadas', quantity: 2, unit_price: precio }
      ],
      shipping: retiro,
      paymentMethod: 'mercadopago'
    });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(41000);

    // Las comunes del mismo tamaño, por las dudas: el volumen las alcanza también.
    expect(precioPolaroidPack('7x10', false, 2) * 2).toBe(26000);
    // Y 30 imantadas siguen con el descuento: $61.500, no $70.500.
    expect(precioPolaroidPack('7x10', true, 3) * 3).toBe(61500);
  });

  it('P-5 · las Polaroid siguen FUERA de cupones y promos N x M; la transferencia SÍ (spec 027)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(DURING_PROMO); // 3x2 y 2x1 vivas
    const lista = precioPolaroidLista('polaroid-x10-7x10-iman');
    // EPI50 es exclusivo: anula todo, también la transferencia — y a la Polaroid no la alcanza.
    const res = validateAndPriceOrder({
      items: [{ id: 'fixed:polaroid-x10-7x10-iman', title: 'Polaroid', quantity: 1, unit_price: lista }],
      shipping: retiro,
      paymentMethod: 'transferencia',
      couponCode: 'EPI50'
    });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(lista); // ni el 50 %, ni la transferencia, ni el N x M

    // Sin cupón, por transferencia: el %, encima del volumen si corre.
    const dos = precioPolaroidPack('7x10', true, 2);
    const conTransferencia = validateAndPriceOrder({
      items: [{ id: 'fixed:polaroid-x10-7x10-iman', title: 'Polaroid', quantity: 2, unit_price: round(dos * (1 - T)) }],
      shipping: retiro,
      paymentMethod: 'transferencia'
    });
    expect(conTransferencia.ok).toBe(true);
  });

  it('P-6 · precioVidrieraLinea muestra el volumen y no toca a los demás', () => {
    vi.useFakeTimers();
    vi.setSystemTime(SIN_PROMOS);

    // Con archivos adjuntos el id lleva `:{ts}` al final — la forma que arma
    // `addFixed` en el caso normal de Polaroid. Tiene que reconocerse igual.
    const conArchivos = { id: 'fixed:polaroid-x10-7x10-iman:1757800000000', basePrice: 23500, quantity: 2 };
    expect(esPolaroid(conArchivos.id)).toBe(true);
    expect(precioVidrieraLinea(conArchivos)).toBe(20500);

    const unPack = { id: 'fixed:polaroid-x10-7x10-iman', basePrice: 23500, quantity: 1 };
    expect(precioVidrieraLinea(unPack)).toBe(23500);

    // Un carrito guardado ANTES de la spec: la línea existe, el precio baja y
    // el servidor espera exactamente ese número (nunca sube: nadie se encuentra
    // con un precio más caro que el que dejó en el carrito).
    const guardada = { id: 'fixed:polaroid-x10-7x10', basePrice: 16000, quantity: 2 };
    const visto = precioVidrieraLinea(guardada);
    expect(visto).toBe(13000);
    const res = validateAndPriceOrder({
      items: [{ id: guardada.id, title: 'Polaroid', quantity: 2, unit_price: visto }],
      shipping: retiro,
      paymentMethod: 'mercadopago'
    });
    expect(res.ok).toBe(true);

    // Y nada que no sea Polaroid cambia de precio por tener cantidad.
    for (const l of [
      { id: 'fixed:tatuajes-hoja', basePrice: TATUAJES.price, quantity: 5 },
      { id: 'negocio:1', basePrice: NEGOCIO.price, quantity: 2 },
      { id: 'digital:pack-stickers', basePrice: IMPRIMIBLE_PRINCIPAL.price, quantity: 1 }
    ]) {
      expect(esPolaroid(l.id)).toBe(false);
      expect(precioVidrieraLinea(l)).toBe(l.basePrice);
    }
  });

  it('P-7 · los tatuajes NO heredan el descuento por cantidad', () => {
    const res = validateAndPriceOrder({
      items: [{ id: 'fixed:tatuajes-hoja', title: 'Tatuajes', quantity: 5, unit_price: TATUAJES.price }],
      shipping: retiro,
      paymentMethod: 'mercadopago'
    });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(TATUAJES.price * 5);
  });

  it('P-8 · cada variante tiene SKU de catálogo o sus eventos matchean mal en Meta', () => {
    for (const v of variantes) {
      expect(FIXED_SKU[v.productId]).toBe(FIXED_SKU[polaroidProductId('7x10', false)]);
      expect(FIXED_SKU[v.productId]).toBeTruthy();
    }
  });

  it('P-9 · un precio adulterado se rechaza con price_mismatch', () => {
    const res = validateAndPriceOrder({
      // El precio de las comunes para un pedido de imantadas: el intento obvio.
      items: [{ id: 'fixed:polaroid-x10-7x10-iman', title: 'Polaroid', quantity: 2, unit_price: 12000 }],
      shipping: retiro,
      paymentMethod: 'mercadopago'
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('price_mismatch');
  });
});
