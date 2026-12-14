import { describe, it, expect, vi, afterEach } from 'vitest';
// Frontend: lo que ve el cliente en el resumen del checkout.
import { calculateShipping as feShipping, shipping } from '../config/site.js';
// Backend: el que se cobra de verdad (ignora el shipping.cost del cliente).
import {
  calculateShipping as beShipping,
  FREE_SHIPPING_THRESHOLD_ROSARIO as BE_UMBRAL_ROSARIO,
  FREE_SHIPPING_THRESHOLD_NATIONAL as BE_UMBRAL_NACIONAL,
  validateAndPriceOrder
} from '../../../netlify/functions/lib/pricing.js';
import { cotizarCalcos } from '../config/pricing.js';

const UMBRAL_ROSARIO = shipping.freeShippingThresholdRosario;
const UMBRAL_NACIONAL = shipping.freeShippingThresholdNational;

const rosario = { city: 'Rosario', province: 'Santa Fe' };
const funes = { city: 'Funes', province: 'Santa Fe' };
const interior = { city: 'Córdoba', province: 'Córdoba' };

/** Ambas puntas tienen que devolver lo mismo, siempre. */
const both = (args) => {
  const fe = feShipping(args);
  const be = beShipping(args);
  expect(fe).toBe(be);
  return fe;
};

describe('costo de envío — paridad frontend ↔ backend', () => {
  it('retiro siempre gratis', () => {
    expect(both({ method: 'retiro', subtotal: 0, ...interior })).toBe(0);
  });

  it('Rosario: se cobra bajo el umbral y es gratis desde el umbral', () => {
    expect(both({ method: 'envio', subtotal: UMBRAL_ROSARIO - 1, ...rosario })).toBe(shipping.costRosario);
    expect(both({ method: 'envio', subtotal: UMBRAL_ROSARIO, ...rosario })).toBe(0);
  });

  it('resto del país: gratis desde el umbral nacional (ciudades próximas e interior)', () => {
    // Debajo del umbral, cada zona paga su costo.
    expect(both({ method: 'envio', subtotal: UMBRAL_NACIONAL - 1, ...funes })).toBe(shipping.costNearby);
    expect(both({ method: 'envio', subtotal: UMBRAL_NACIONAL - 1, ...interior })).toBe(shipping.costInterior);
    // Desde el umbral nacional, gratis a todo el país.
    expect(both({ method: 'envio', subtotal: UMBRAL_NACIONAL, ...funes })).toBe(0);
    expect(both({ method: 'envio', subtotal: UMBRAL_NACIONAL, ...interior })).toBe(0);
    expect(both({ method: 'envio', subtotal: UMBRAL_NACIONAL * 2, ...interior })).toBe(0);
  });

  it('el umbral nacional NO le sube el piso a Rosario', () => {
    // Entre los dos umbrales, Rosario ya viaja gratis.
    const entreLosDos = Math.floor((UMBRAL_ROSARIO + UMBRAL_NACIONAL) / 2);
    expect(entreLosDos).toBeGreaterThanOrEqual(UMBRAL_ROSARIO);
    expect(entreLosDos).toBeLessThan(UMBRAL_NACIONAL);
    expect(both({ method: 'envio', subtotal: entreLosDos, ...rosario })).toBe(0);
  });

  it('los umbrales del config están espejados frontend ↔ backend', () => {
    expect(UMBRAL_ROSARIO).toBe(BE_UMBRAL_ROSARIO);
    expect(UMBRAL_NACIONAL).toBe(BE_UMBRAL_NACIONAL);
    // El de Rosario tiene que ser el más bajo: si se invierten, `calculateShipping`
    // le cobra el envío a Rosario en el tramo en que el interior ya viaja gratis.
    expect(UMBRAL_ROSARIO).toBeLessThan(UMBRAL_NACIONAL);
  });

  it('los umbrales son los que decidió el negocio', () => {
    // Este test es el candado: los umbrales son una decisión comercial, no un
    // número que se toca de paso. Si alguien los cambia, tiene que cambiarlos
    // acá también — y ahí se entera de que está moviendo la oferta.
    expect(UMBRAL_ROSARIO).toBe(35000);
    expect(UMBRAL_NACIONAL).toBe(55000); // $50.000 hasta el 1/10/2026 (spec 029, enmienda)
  });
});

describe('ninguna promo regala el envío: manda el umbral', () => {
  afterEach(() => vi.useRealTimers());

  const datos = (dest) => ({ name: 'A', address: 'B', zip: '1000', ...dest });
  const pack = (n) => cotizarCalcos(n);
  const pedidoDe = (n, dest, extra = {}) =>
    validateAndPriceOrder({
      items: [{ id: 'sticker:goku:6cm', title: 'Goku', quantity: n, unit_price: pack(n).unitario, ...extra.linea }],
      shipping: { methodValue: 'envio', ...datos(dest), ...extra.shipping },
      paymentMethod: 'mercadopago'
    });

  it('RF-E3 (spec 047): el Pack x100 queda ARRIBA del umbral nacional, a propósito', () => {
    // ⚠️ Se invirtió el 14/12/2026. Desde el 1/10 este test exigía lo contrario
    // —la promo x100 y Negocio ($52.999) por DEBAJO de $55.000, para que
    // pagaran envío fuera de Rosario—. La spec 047 decidió que el Pack Mayorista
    // / Marca ($55.900) viaje gratis a todo el país. Si una próxima suba del
    // umbral lo deja abajo, este test lo frena: o se acompaña el umbral, o se
    // decide a propósito (y se cambia acá diciendo por qué).
    expect(pack(100).total).toBe(55900);
    expect(pack(100).total).toBeGreaterThanOrEqual(UMBRAL_NACIONAL);
    // El Pack Épico (x50, $42.900) sí paga envío fuera de Rosario.
    expect(pack(50).total).toBeLessThan(UMBRAL_NACIONAL);
    expect(pack(50).total).toBeGreaterThanOrEqual(UMBRAL_ROSARIO);
  });

  it('el x100 viaja gratis a Buenos Aires y a Córdoba; el x50 paga fuera de Rosario', () => {
    for (const dest of [{ city: 'La Plata', province: 'Buenos Aires' }, interior]) {
      expect(pedidoDe(100, dest).shippingCost).toBe(0);
      expect(pedidoDe(50, dest).shippingCost).toBe(shipping.costInterior);
    }
    expect(pedidoDe(50, rosario).shippingCost).toBe(0);
    expect(pedidoDe(50, funes).shippingCost).toBe(shipping.costNearby);
  });

  it('el umbral se mide a precio de vidriera: el x100 por transferencia ($50.300) sigue viajando gratis', () => {
    // P-4 = B. Medido con el descuento, el Pack x100 por transferencia quedaba
    // abajo de $55.000 y el que paga mejor pagaba envío.
    const unit = Math.round(pack(100).unitario * 0.9);
    const pedido = validateAndPriceOrder({
      items: [{ id: 'sticker:goku:6cm', title: 'Goku', quantity: 100, unit_price: unit }],
      shipping: { methodValue: 'envio', ...datos(interior) },
      paymentMethod: 'transferencia'
    });
    expect(pedido.ok).toBe(true);
    expect(pedido.itemsTotal).toBeLessThan(UMBRAL_NACIONAL);
    expect(pedido.shippingCost).toBe(0);
  });

  it('el flag `envioGratis` del payload no compra nada', () => {
    // Defensa contra un carrito viejo de localStorage (traían el flag) y contra
    // un payload editado a mano: el servidor no lo lee.
    const pedido = pedidoDe(25, interior, { linea: { envioGratis: true }, shipping: { cost: 0, envioGratis: true } });
    expect(pedido.ok).toBe(true);
    expect(pedido.shippingCost).toBe(shipping.costInterior);
  });

  it('calculateShipping no acepta un atajo al umbral, ni en el front ni en el server', () => {
    // Si alguien repone un parámetro tipo `freeShipping`, este test lo caza:
    // pasarlo tiene que ser irrelevante para las dos puntas.
    //
    // El subtotal va por debajo del umbral MÁS BAJO (Rosario, $35.000): si
    // estuviera arriba, el 0 podría venir del umbral y el test pasaría sin
    // probar nada. Se deriva del config para que mover el umbral no lo afloje.
    const bajoTodoUmbral = UMBRAL_ROSARIO - 1;
    for (const dest of [rosario, funes, interior]) {
      expect(both({ method: 'envio', subtotal: bajoTodoUmbral, freeShipping: true, ...dest })).not.toBe(0);
    }
  });
});
