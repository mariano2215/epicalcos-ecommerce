import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  SIZES,
  TATUAJES,
  IMPRIMIBLES,
  POLAROID_SIZES,
  POLAROID_VOLUMEN_OFF_PACK,
  POLAROID_IMAN_POR_FOTO,
  POLAROID_FOTOS_POR_PACK,
  TRANSFER_DISCOUNT,
  TRANSFER_MIN_SUBTOTAL,
  PROMO_3X2,
  PACKS_TARJETAS,
  cotizarCalcos,
  round
} from '../config/pricing.js';
import { shipping } from '../config/site.js';
import { precioBaseVigente, conPrecioVigente } from './precioVigente.js';
import { validateAndPriceOrder } from '../../../netlify/functions/lib/pricing.js';

// Los casos del 3x2 se saltean mientras esté apagado (desde el 1/10/2026) y
// vuelven a correr solos al prenderlo — ver `con3x2` en promoPricing.test.js.
const con3x2 = it.runIf(PROMO_3X2.activa);

/**
 * Transferencia contra el servidor real. Spec 029 (1/10/2026): sobre TODO
 * producto; 10 % desde el 5/10/2026. Spec 047 (14/12/2026): desde un pedido de
 * $29.900 a precio de vidriera (el Pack Termo), y ya no "desde 1 calco".
 *
 * Hasta el 14/12/2026 este archivo verificaba la tabla de precios de la 029;
 * la escalera de la 047 la reemplazó (ver escalera.test.js).
 */

/** Sin promos por fecha vivas (3x2/2x1/mayorista arrancan el 7/9/2026). */
const SIN_PROMOS = new Date('2026-08-29T12:00:00-03:00');
const T = TRANSFER_DISCOUNT;
const retiro = { methodValue: 'retiro' };
const conT = (precio) => round(precio * (1 - T));
/** Precio por calco de un carrito de `n` calcos (spec 047). */
const U = (n) => cotizarCalcos(n).unitario;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(SIN_PROMOS);
});
afterEach(() => vi.useRealTimers());

describe('AC-1 · los precios de la spec 047 (requirements §9.1)', () => {
  it('las calcos de 4 y 6 cm valen lo mismo, y el 9 cm salió de la web', () => {
    expect(Object.fromEntries(SIZES.map((s) => [s.id, s.price]))).toEqual({ '4cm': 1690, '6cm': 1690 });
  });

  it('los cinco packs de las tarjetas, con su precio por transferencia', () => {
    expect(PACKS_TARJETAS.map((p) => [p.desde, cotizarCalcos(p.desde).total])).toEqual([
      [10, 16900],
      [25, 29900],
      [50, 42900],
      [100, 55900],
      [250, 112500]
    ]);
    // Redondeo POR CALCO, igual que el checkout (requirements §9.1).
    expect([25, 50, 100, 250].map((n) => n * conT(U(n)))).toEqual([26900, 38600, 50300, 101250]);
  });

  it('tatuajes e imprimibles no cambian', () => {
    expect(TATUAJES.price).toBe(16000);
    expect(IMPRIMIBLES.find((p) => p.id === 'pack-stickers')).toMatchObject({ price: 12999 });
  });

  it('Polaroid y su descuento por volumen', () => {
    expect(POLAROID_SIZES.map((s) => [s.id, s.price, s.priceIman])).toEqual([
      ['5x8', 12000, 19500],
      ['7x10', 16000, 23500],
      ['9x13', 20000, 27500]
    ]);
    expect(POLAROID_VOLUMEN_OFF_PACK).toBe(3000);
  });

  it('el recargo por imantar es el mismo en los tres tamaños ($750 por foto)', () => {
    // Por esto la 5×8 imantada es $19.500 y no los $20.000 del redondeo: la
    // página dice UN recargo por foto, y tiene que ser cierto en los tres.
    for (const s of POLAROID_SIZES) {
      expect(s.priceIman - s.price, s.id).toBe(POLAROID_IMAN_POR_FOTO * POLAROID_FOTOS_POR_PACK);
    }
    expect(POLAROID_IMAN_POR_FOTO).toBe(750);
  });

  it('los costos de envío NO cambian; el umbral nacional sube a $55.000 (enmienda del 1/10/2026)', () => {
    expect(shipping.freeShippingThresholdRosario).toBe(35000);
    expect(shipping.freeShippingThresholdNational).toBe(55000);
    expect([shipping.costRosario, shipping.costNearby, shipping.costInterior]).toEqual([4500, 6500, 8500]);
  });
});

// Desde el 5/10/2026 la transferencia es 10 % (era 20 % con la spec 029).
// Desde la spec 047, desde $29.900 a precio de vidriera (antes, desde 1 calco).
describe('10 % por transferencia desde $29.900, sobre todo producto, sin tocar el envío', () => {
  const calcos = (n, unit_price, id = 'sticker:marvel-1:6cm') => ({ id, title: 'M', quantity: n, unit_price });
  const porTransferencia = (items, extra = {}) =>
    validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'transferencia', ...extra });

  it('el umbral es el Pack Termo', () => {
    expect(TRANSFER_DISCOUNT).toBe(0.1);
    expect(TRANSFER_MIN_SUBTOTAL).toBe(29900);
    expect(TRANSFER_MIN_SUBTOTAL).toBe(cotizarCalcos(25).total);
  });

  it('con 17 calcos (vidriera $28.730) no corre, ni aunque se pague por transferencia', () => {
    // 17 y no 24: de 18 a 24 el tope ya cobra el Pack Termo con relleno.
    expect(cotizarCalcos(17).relleno).toBe(0);
    expect(17 * U(17)).toBeLessThan(TRANSFER_MIN_SUBTOTAL);
    expect(porTransferencia([calcos(17, U(17))]).ok).toBe(true);
    expect(porTransferencia([calcos(17, conT(U(17)))]).error).toBe('price_mismatch');
  });

  it('con 25 calcos ($29.900 justos) corre: $26.900', () => {
    const res = porTransferencia([calcos(25, conT(U(25)))]);
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(26900);
  });

  it('el umbral mira el pedido ENTERO: calcos + tatuajes pasan los $29.900 aunque las calcos solas no', () => {
    // 10 calcos ($16.900) + 1 hoja de tatuajes ($16.000) = $32.900.
    const res = porTransferencia([
      calcos(10, conT(U(10))),
      { id: 'fixed:tatuajes-hoja', title: 'T', quantity: 1, unit_price: conT(TATUAJES.price) }
    ]);
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
  });

  it('alcanza a packs guardados, Polaroid, tatuajes, imprimibles y personalizados: −10 %', () => {
    const iman7x10 = POLAROID_SIZES.find((s) => s.id === '7x10').priceIman;
    // 100 + 10 + 5 = 115 calcos: escalón x100.
    const u = U(115);
    const lineas = [
      { id: 'pack:mayorista:6cm:1', quantity: 100, base: u },
      { id: 'pack:personalizados:6cm:1', quantity: 10, base: u },
      { id: 'fixed:tatuajes-hoja', quantity: 1, base: TATUAJES.price },
      { id: 'fixed:polaroid-x10-7x10-iman', quantity: 2, base: iman7x10 - POLAROID_VOLUMEN_OFF_PACK },
      { id: 'custom:6cm:silueta:vinilo-blanco:f1', quantity: 5, base: u },
      { id: `digital:${IMPRIMIBLES[0].id}`, quantity: 1, base: IMPRIMIBLES[0].price }
    ];
    const res = porTransferencia(lineas.map((l) => ({ id: l.id, title: l.id, quantity: l.quantity, unit_price: conT(l.base) })));
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
    expect(res.itemsTotal).toBe(lineas.reduce((a, l) => a + conT(l.base) * l.quantity, 0));
  });

  it('un pedido de solo archivos ($12.999) no llega al umbral', () => {
    const digital = IMPRIMIBLES[0];
    const linea = (unit_price) => [{ id: `digital:${digital.id}`, title: 'x', quantity: 1, unit_price }];
    expect(porTransferencia(linea(digital.price)).ok).toBe(true);
    expect(porTransferencia(linea(conT(digital.price))).error).toBe('price_mismatch');
  });

  it('con Mercado Pago, ninguno de esos tiene descuento', () => {
    const res = validateAndPriceOrder({
      items: [calcos(25, conT(U(25)))],
      shipping: retiro,
      paymentMethod: 'mercadopago'
    });
    expect(res.error).toBe('price_mismatch');
  });

  it('el envío se cobra entero', () => {
    const res = validateAndPriceOrder({
      items: [calcos(25, conT(U(25)))],
      shipping: { methodValue: 'envio', name: 'A', address: 'B', zip: '2000', city: 'Rosario', province: 'Santa Fe' },
      paymentMethod: 'transferencia'
    });
    expect(res.ok).toBe(true);
    expect(res.shippingCost).toBe(shipping.costRosario);
  });
});

describe('cómo se combina', () => {
  it('EPICA10 + transferencia = 20 %', () => {
    const res = validateAndPriceOrder({
      items: [{ id: 'sticker:marvel-1:6cm', title: 'M', quantity: 25, unit_price: round(U(25) * 0.8) }],
      shipping: retiro,
      paymentMethod: 'transferencia',
      couponCode: 'EPICA10',
      couponIssuedAt: Date.now()
    });
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
  });

  it('EPICA10 abajo del umbral: solo el cupón', () => {
    const res = validateAndPriceOrder({
      items: [{ id: 'sticker:marvel-1:6cm', title: 'M', quantity: 10, unit_price: round(U(10) * 0.9) }],
      shipping: retiro,
      paymentMethod: 'transferencia',
      couponCode: 'EPICA10',
      couponIssuedAt: Date.now()
    });
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
  });

  // Con 10 % de transferencia, transferencia + EPICA10 suman 20 %: el tope de
  // 30 % ya no muerde, pero se sigue verificando que los dos entren enteros.
  con3x2('con el 3x2, EPICA10 + transferencia = 20 % encima (bajo el tope de 30 %)', () => {
    vi.setSystemTime(new Date('2026-09-10T12:00:00-03:00'));
    expect(PROMO_3X2.percentCap).toBe(0.3);
    const unit = round(U(30) * (2 / 3) * 0.8);
    const res = validateAndPriceOrder({
      items: [{ id: 'sticker:marvel-1:6cm', title: 'M', quantity: 30, unit_price: unit }],
      shipping: retiro,
      paymentMethod: 'transferencia',
      couponCode: 'EPICA10',
      couponIssuedAt: Date.now()
    });
    expect(res.ok).toBe(true);
  });

  it('EPI50 + transferencia: ningún 10 %, en ninguna línea', () => {
    const res = validateAndPriceOrder({
      items: [
        { id: 'sticker:marvel-1:6cm', title: 'M', quantity: 25, unit_price: round(U(25) * 0.5) },
        { id: 'fixed:tatuajes-hoja', title: 'T', quantity: 1, unit_price: TATUAJES.price }
      ],
      shipping: retiro,
      paymentMethod: 'transferencia',
      couponCode: 'EPI50'
    });
    expect(res.ok).toBe(true);
  });

  // Argentina venció el 19/8/2026; el caso queda por si se reactiva (sumaría
  // 50 % + 10 % = 60 %).
  it('Argentina + transferencia = 60 %', () => {
    vi.setSystemTime(new Date('2026-08-18T12:00:00-03:00')); // promo Argentina viva
    const res = validateAndPriceOrder({
      items: [{ id: 'sticker:argentina-72:6cm', title: 'A', quantity: 25, unit_price: round(U(25) * 0.4) }],
      shipping: retiro,
      paymentMethod: 'transferencia'
    });
    expect(res.ok).toBe(true);
  });
});

describe('AC-9 · un carrito guardado con los precios de antes se cobra al precio nuevo', () => {
  /**
   * Líneas tal como pueden haber quedado en localStorage antes de la spec 047,
   * con los `basePrice` de la 029. Las de calcos ya no guardan un precio que
   * sirva: lo pone la escalera con el carrito entero.
   */
  const guardado = [
    { id: 'sticker:goku-1:6cm', type: 'sticker', basePrice: 2100, quantity: 2 },
    { id: 'custom:4cm:silueta:vinilo-blanco:f1', type: 'custom', basePrice: 1600, quantity: 3 },
    { id: 'pack:mayorista:6cm:1', type: 'pack', basePrice: 1050, quantity: 100 },
    { id: 'pack:personalizados:6cm:2', type: 'pack', basePrice: 1890, quantity: 10 },
    { id: 'negocio:3', type: 'negocio', basePrice: 52999, quantity: 1 },
    { id: 'pack:mayorista100:4cm:1', type: 'pack', basePrice: 52999, quantity: 1 },
    { id: 'fixed:tatuajes-hoja', type: 'fixed', basePrice: 14500, quantity: 1 },
    { id: 'fixed:polaroid-x10-9x13-iman:1757', type: 'fixed', basePrice: 25000, quantity: 1 },
    { id: 'digital:pack-stickers', type: 'digital', basePrice: 11999, quantity: 1 }
  ];

  it('precioBaseVigente: las calcos al Pack Inicial (referencia) y los fijos a su lista', () => {
    expect(guardado.map(precioBaseVigente)).toEqual([
      1690,
      1690,
      1690,
      1690,
      100 * 1690, // negocio: 100 calcos
      100 * 1690, // pack x100: 100 calcos
      16000,
      27500,
      12999
    ]);
  });

  it('un id que no se reconoce conserva su precio guardado', () => {
    const rara = { id: 'algo:nuevo', basePrice: 123 };
    expect(precioBaseVigente(rara)).toBe(123);
    expect(conPrecioVigente(rara)).toBe(rara); // la misma línea, sin copiar
  });

  it('el carrito guardado, re-cotizado por la escalera, pasa el checkout del servidor', () => {
    // 2 + 3 + 100 + 10 + 100 + 100 = 315 calcos: escalón x250 ($450).
    const u = U(315);
    const items = guardado.map(conPrecioVigente).map((l) => {
      const n = l.id.startsWith('negocio:') || l.id.startsWith('pack:mayorista100') ? 100 : 1;
      const esCalco = /^(sticker|custom|pack|negocio):/.test(l.id);
      return { id: l.id, title: l.id, quantity: l.quantity, unit_price: esCalco ? n * u : l.basePrice };
    });
    const res = validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);

    // Y el mismo carrito con los precios guardados, sin re-cotizar, se rechaza.
    const viejo = guardado.map((l) => ({ id: l.id, title: l.id, quantity: l.quantity, unit_price: l.basePrice }));
    expect(validateAndPriceOrder({ items: viejo, shipping: retiro, paymentMethod: 'mercadopago' }).error).toBe('price_mismatch');
  });
});
