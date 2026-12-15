import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fe from '../config/pricing.js';
import { shipping } from '../config/site.js';
import { TARJETAS_PACKS } from './tarjetasPacks.js';
import * as be from '../../../netlify/functions/lib/pricing.js';
import { packTexto, resumenPack } from '../../../netlify/functions/lib/notify.js';
import { buildCrmOrder } from '../../../netlify/functions/lib/crmWebhook.js';

/**
 * Spec 047 — la escalera de packs, de punta a punta.
 *
 * El cliente calcula lo que muestra y el servidor revalida y RECHAZA lo que no
 * coincide (`price_mismatch`). Este archivo prueba las dos puntas con la misma
 * cuenta para 1 a 1.000 calcos: si alguien toca un escalón de un lado solo,
 * cae acá antes de que caiga un checkout.
 *
 * Los IDs (AC-…, ANF-…) son los de specs/047-escalera-de-packs/acceptance.md.
 */

/** Sin promos por fecha vivas: la escalera sola. */
const SIN_PROMOS = new Date('2026-12-20T12:00:00-03:00');
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(SIN_PROMOS);
});
afterEach(() => vi.useRealTimers());

const retiro = { methodValue: 'retiro' };
const envioA = (city, province) => ({ methodValue: 'envio', name: 'A', address: 'B', zip: '1000', city, province });
const rosario = envioA('Rosario', 'Santa Fe');
const cordoba = envioA('Córdoba', 'Córdoba');

/**
 * Arma el payload tal como lo arma el carrito: el precio por calco de la
 * escalera con el % que corresponda, y la línea de relleno si hace falta.
 */
function pedido(lineas, { rate = 0 } = {}) {
  const calcos = lineas.reduce((a, l) => a + fe.calcosDeLinea(l), 0);
  const cot = fe.cotizarCalcos(calcos);
  const precio = (id) =>
    fe.round(fe.precioCalcoLinea(id, cot.unitario) * (1 - rate));
  const items = lineas.map((l) => ({
    id: l.id,
    title: l.id,
    quantity: l.quantity,
    unit_price: l.precio ?? precio(l.id)
  }));
  if (cot.relleno > 0) {
    const id = `relleno:${fe.tamanoRelleno(lineas)}`;
    items.push({ id, title: 'Calcos sorpresa', quantity: cot.relleno, unit_price: precio(id) });
  }
  return { items, cot };
}
const calcos = (n, tamano = '6cm') => [{ id: `sticker:goku-1:${tamano}`, quantity: n }];
const total = (items) => items.reduce((a, i) => a + i.unit_price * i.quantity, 0);
const validar = (items, extra = {}) =>
  be.validateAndPriceOrder({ items, shipping: retiro, paymentMethod: 'mercadopago', ...extra });

describe('las promos N x M siguen apagadas (requirements §3, fuera de scope)', () => {
  it('3x2 y 2x1 apagados de los dos lados', () => {
    // ⚠️ Desde el 14/12/2026 NO alcanza con prender estos interruptores. Un
    // 3x2 sobre $858 c/u es otra promo, y prenderla encima de la escalera
    // necesita su propia spec (requirements.md de la 047, "Fuera de scope").
    // La maquinaria sigue en los dos lados, pero los precios de la escalera
    // se probaron con las promos apagadas: con una prendida, decenas de tests
    // de este repo dejan de describir lo que se cobra. Este test frena el
    // deploy antes de que eso llegue a la tienda.
    expect(fe.PROMO_3X2.activa, '3x2 prendido: escribí la spec antes').toBe(false);
    expect(be.PROMO_ACTIVA, '3x2 prendido en el servidor: escribí la spec antes').toBe(false);
    expect(fe.PROMO_2X1.activa, '2x1 prendido: escribí la spec antes').toBe(false);
    expect(be.PROMO_2X1_ACTIVA, '2x1 prendido en el servidor: escribí la spec antes').toBe(false);
  });
});

describe('ANF-7 · la escalera es la misma de los dos lados', () => {
  it('escalones, mínimo, umbral de transferencia y tornasolado espejados', () => {
    expect(fe.ESCALERA.map(({ desde, unitario }) => ({ desde, unitario }))).toEqual(be.ESCALERA);
    expect(fe.MINIMO_CALCOS).toBe(be.MINIMO_CALCOS);
    expect(fe.TRANSFER_MIN_SUBTOTAL).toBe(be.TRANSFER_MIN_SUBTOTAL);
    expect(fe.RECARGO_TORNASOLADO_POR_CALCO).toBe(be.RECARGO_TORNASOLADO_POR_CALCO);
    expect(fe.TORNASOLADO_MINIMO_CALCOS).toBe(be.TORNASOLADO_MINIMO_CALCOS);
    expect(fe.TAMANOS_ESCALERA).toEqual(be.TAMANOS_ESCALERA);
  });

  it('cotizarCalcos da lo mismo en el cliente y en el servidor, de 0 a 1.000', () => {
    for (let n = 0; n <= 1000; n++) {
      const a = fe.cotizarCalcos(n);
      const b = be.cotizarCalcos(n);
      expect({ n, ...a, escalon: a.escalon.desde }).toEqual({ n, ...b, escalon: b.escalon.desde });
    }
  });

  it('lo que arma el carrito pasa el servidor de 10 a 1.000: MP, transferencia y con EPICA10', () => {
    const issued = Date.now();
    for (let n = fe.MINIMO_CALCOS; n <= 1000; n++) {
      const vidriera = fe.cotizarCalcos(n).total;
      const t = vidriera >= fe.TRANSFER_MIN_SUBTOTAL ? fe.TRANSFER_DISCOUNT : 0;
      const casos = [
        { rate: 0, extra: {} },
        { rate: t, extra: { paymentMethod: 'transferencia' } },
        { rate: 0.1, extra: { couponCode: 'EPICA10', couponIssuedAt: issued } },
        { rate: t + 0.1, extra: { paymentMethod: 'transferencia', couponCode: 'EPICA10', couponIssuedAt: issued } }
      ];
      for (const { rate, extra } of casos) {
        const { items } = pedido(calcos(n), { rate });
        const res = validar(items, extra);
        if (!res.ok) throw new Error(`n=${n} ${JSON.stringify(extra)}: ${res.error} ${res.detail || ''}`);
        expect(res.itemsTotal).toBe(total(items));
      }
    }
  });
});

describe('AC-P1 · los cinco packs dan el total exacto', () => {
  const esperados = { 10: 16900, 25: 29900, 50: 42900, 100: 55900, 250: 112500 };

  it.each(Object.entries(esperados))('x%s = $%s, mezclando catálogo y personalizadas', (n, monto) => {
    const mitad = Math.floor(Number(n) / 2);
    const lineas = [
      { id: 'sticker:goku-1:6cm', quantity: mitad },
      { id: 'custom:4cm:silueta:vinilo-blanco:1765000000000', quantity: Number(n) - mitad }
    ];
    const { items, cot } = pedido(lineas);
    expect(cot.total).toBe(monto);
    expect(cot.relleno).toBe(0);
    const res = validar(items);
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
    expect(res.itemsTotal).toBe(monto);
  });

  it('las tarjetas del Home muestran esos totales, el % y la transferencia (AC-S1, AC-T3)', () => {
    expect(
      TARJETAS_PACKS.map((t) => [t.calcos, t.total, t.unitario, t.ahorroPct, t.transferencia, t.envioGratis])
    ).toEqual([
      [10, 16900, 1690, 0, null, null],
      [25, 29900, 1196, 29, 26900, null],
      [50, 42900, 858, 49, 38600, 'rosario'],
      [100, 55900, 559, 67, 50300, 'pais'],
      [250, 112500, 450, 73, 101250, 'pais']
    ]);
    expect(fe.AHORRO_MAXIMO_TARJETAS).toBe(73);
  });

  it('lo que dice la tarjeta del x50 con transferencia es lo que cobra el servidor', () => {
    const { items } = pedido(calcos(50), { rate: fe.TRANSFER_DISCOUNT });
    const res = validar(items, { paymentMethod: 'transferencia' });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(TARJETAS_PACKS.find((t) => t.calcos === 50).transferencia);
  });
});

describe('AC-P2 / AC-P3 · relleno sorpresa y total que nunca baja', () => {
  it('con 18 calcos se cobra el x25 y van 7 de regalo; con 17, $28.730', () => {
    const c18 = fe.cotizarCalcos(18);
    expect([c18.total, c18.relleno, c18.escalon.desde]).toEqual([29900, 7, 25]);
    expect(fe.cotizarCalcos(25).total).toBe(29900);
    const c17 = fe.cotizarCalcos(17);
    expect([c17.total, c17.relleno]).toEqual([28730, 0]);
  });

  it('el relleno solo aparece cuando el pack siguiente sale igual o más barato', () => {
    for (let n = 1; n <= 1000; n++) {
      const c = fe.cotizarCalcos(n);
      if (c.relleno > 0) {
        // Comprar las que tiene al precio de su escalón saldría más caro.
        const propio = [...fe.ESCALERA].reverse().find((e) => n >= e.desde) || fe.ESCALERA[0];
        expect(n * propio.unitario, `n=${n}`).toBeGreaterThanOrEqual(c.total);
        expect(c.cobradas).toBe(c.escalon.desde);
      }
    }
  });

  it('sumar una calco nunca baja el total, de 1 a 1.000', () => {
    let anterior = 0;
    for (let n = 1; n <= 1000; n++) {
      const t = fe.cotizarCalcos(n).total;
      expect(t, `n=${n}`).toBeGreaterThanOrEqual(anterior);
      anterior = t;
    }
  });

  it('el relleno va en el tamaño que más hay; empate → 6 cm', () => {
    expect(fe.tamanoRelleno([{ id: 'sticker:a-1:4cm', quantity: 9 }, { id: 'sticker:a-2:6cm', quantity: 9 }])).toBe('6cm');
    expect(fe.tamanoRelleno([{ id: 'sticker:a-1:4cm', quantity: 12 }, { id: 'sticker:a-2:6cm', quantity: 6 }])).toBe('4cm');
    for (const mezcla of [[9, 9], [12, 6], [3, 15]]) {
      const lineas = [
        { id: 'sticker:a-1:4cm', quantity: mezcla[0] },
        { id: 'sticker:a-2:6cm', quantity: mezcla[1] }
      ];
      expect(be.tamanoRelleno(lineas)).toBe(fe.tamanoRelleno(lineas));
      const { items } = pedido(lineas);
      expect(validar(items).ok).toBe(true);
    }
  });

  it('un relleno inventado (8 en vez de 7, o sin relleno) se rechaza con relleno_invalido', () => {
    const { items } = pedido(calcos(18));
    const ocho = items.map((i) => (i.id.startsWith('relleno:') ? { ...i, quantity: 8 } : i));
    expect(validar(ocho).error).toBe('relleno_invalido');
    const sin = items.filter((i) => !i.id.startsWith('relleno:'));
    expect(validar(sin).error).toBe('relleno_invalido');
    // Relleno en un pedido que no lo necesita.
    const diez = pedido(calcos(10)).items.concat({ id: 'relleno:6cm', title: 'x', quantity: 2, unit_price: 1690 });
    expect(validar(diez).error).toBe('relleno_invalido');
  });

  it('el relleno no cuenta para el mínimo: 9 calcos + 1 de relleno se rechazan', () => {
    const items = [
      { id: 'sticker:a-1:6cm', title: 'a', quantity: 9, unit_price: 1690 },
      { id: 'relleno:6cm', title: 'x', quantity: 1, unit_price: 1690 }
    ];
    expect(validar(items).error).toBe('below_minimum');
  });
});

describe('AC-P9 · Polaroid y tatuajes no suman calcos', () => {
  it('2 packs de Polaroid + 10 calcos: Polaroid a su precio y escalón x10', () => {
    // Con 2 packs corre el descuento por volumen de Polaroid (spec 019), igual
    // que antes de la 047: −$300 por foto.
    const precioPolaroid = 16000 - fe.POLAROID_VOLUMEN_OFF_PACK;
    const polaroid = { id: 'fixed:polaroid-x10-7x10', quantity: 2, precio: precioPolaroid };
    const { items, cot } = pedido([...calcos(10), polaroid]);
    expect(cot.escalon.desde).toBe(10);
    expect(cot.unitario).toBe(1690);
    const res = validar(items);
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
    expect(res.itemsTotal).toBe(16900 + 2 * precioPolaroid);
  });

  it('Polaroid no completa el mínimo: 9 calcos + Polaroid se rechazan', () => {
    const { items } = pedido([...calcos(9), { id: 'fixed:polaroid-x10-7x10', quantity: 3, precio: 16000 }]);
    expect(validar(items).error).toBe('below_minimum');
  });
});

describe('AC-M · mínimo de 10 calcos', () => {
  it('el servidor rechaza 9 calcos con below_minimum y un mensaje para el cliente', () => {
    const items = [{ id: 'sticker:a-1:6cm', title: 'a', quantity: 9, unit_price: 1690 }];
    const res = validar(items);
    expect(res.error).toBe('below_minimum');
    expect(res.detail).toMatch(/te falta 1/);
    const seis = validar([{ ...items[0], quantity: 6 }]);
    expect(seis.detail).toMatch(/te faltan 4/);
  });

  it('un carrito solo de tatuajes se paga sin mínimo (AC-M3)', () => {
    const res = validar([{ id: 'fixed:tatuajes-hoja', title: 't', quantity: 1, unit_price: fe.TATUAJES.price }]);
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
  });

  it('el cliente marca lo que falta igual que el servidor', () => {
    expect(fe.cotizarCalcos(6).faltanMinimo).toBe(4);
    expect(fe.cotizarCalcos(9).faltanMinimo).toBe(1);
    expect(fe.cotizarCalcos(10).faltanMinimo).toBe(0);
    expect(fe.cotizarCalcos(0).faltanMinimo).toBe(0);
  });
});

describe('AC-P6 · tornasolado solo con 100+', () => {
  const holo = (n) => [{ id: 'custom:6cm:silueta:vinilo-holografico:1765000000000', quantity: n }];

  it('con 65 no se puede pagar (el pedido es un x50)', () => {
    const { items, cot } = pedido(holo(65));
    expect(cot.cobradas).toBe(65);
    expect(validar(items).error).toBe('item_invalid');
  });

  it('con 99 el pedido ya es un x100 (1 calco sorpresa) y se puede pagar', () => {
    // El mínimo mira las calcos COBRADAS, en el cliente (`faltanTornasolado`)
    // y en el servidor: con 66 a 99 la escalera completa el x100 con
    // sorpresas, y el pedido que se produce es de 100. AC-P6 decía "con 99 no";
    // se escribió antes de que P-1 = B agregara el relleno.
    const { items, cot } = pedido(holo(99));
    expect([cot.cobradas, cot.relleno]).toEqual([100, 1]);
    const res = validar(items);
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
    expect(res.itemsTotal).toBe(99 * (559 + 200) + 559);
  });

  it('con 100 sale $75.900 (100 × ($559 + $200))', () => {
    const { items } = pedido(holo(100));
    const res = validar(items);
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
    expect(res.itemsTotal).toBe(75900);
  });

  it('la línea suelta de holográfico que existía antes se rechaza', () => {
    const items = pedido(calcos(10)).items.concat({
      id: 'fixed:material-holografico',
      title: 'h',
      quantity: 1,
      unit_price: 5000
    });
    expect(validar(items).ok).toBe(false);
  });
});

describe('AC-P8 · carritos guardados de antes se cobran por la escalera', () => {
  it.each([
    ['pack:mayorista100:6cm:1', 1, 55900],
    ['negocio:1765000000000', 1, 55900],
    ['volumen:6cm:vinilo-blanco:250:1765000000000', 1, 112500],
    ['pack:mayorista:4cm:1765000000000', 120, 120 * 559]
  ])('%s ×%s = $%s', (id, quantity, monto) => {
    const { items } = pedido([{ id, quantity }]);
    const res = validar(items);
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
    expect(res.itemsTotal).toBe(monto);
  });
});

describe('AC-T · transferencia desde $29.900 a precio de vidriera', () => {
  it('$29.899 en productos no tiene descuento; $29.900 sí (AC-T2)', () => {
    // 10 calcos ($16.900) + el pack de imprimibles ($12.999) = $29.899.
    const imprimible = { id: 'digital:pack-stickers', quantity: 1, precio: 12999 };
    const bajo = pedido([...calcos(10), imprimible]);
    expect(total(bajo.items)).toBe(29899);
    expect(validar(bajo.items, { paymentMethod: 'transferencia' }).ok).toBe(true);
    const conDescuento = pedido([...calcos(10), { ...imprimible, precio: fe.round(12999 * 0.9) }], { rate: 0.1 });
    expect(validar(conDescuento.items, { paymentMethod: 'transferencia' }).error).toBe('price_mismatch');

    const justo = pedido(calcos(25), { rate: 0.1 });
    const res = validar(justo.items, { paymentMethod: 'transferencia' });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(26900);
  });

  it('10 calcos ($16.900) por transferencia: sin descuento (AC-T1)', () => {
    const { items } = pedido(calcos(10));
    const res = validar(items, { paymentMethod: 'transferencia' });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(16900);
  });

  it('10 calcos + 1 hoja de tatuajes ($32.900): 10 % sobre todo', () => {
    const tatu = { id: 'fixed:tatuajes-hoja', quantity: 1, precio: fe.round(fe.TATUAJES.price * 0.9) };
    const { items } = pedido([...calcos(10), tatu], { rate: 0.1 });
    const res = validar(items, { paymentMethod: 'transferencia' });
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
    expect(res.itemsTotal).toBe(fe.round(1690 * 0.9) * 10 + fe.round(16000 * 0.9));
  });
});

describe('AC-E · envío medido a precio de vidriera', () => {
  it('x50 por transferencia a Rosario: envío $0; x100 por transferencia a Córdoba: $0', () => {
    const x50 = pedido(calcos(50), { rate: 0.1 });
    expect(validar(x50.items, { paymentMethod: 'transferencia', shipping: rosario }).shippingCost).toBe(0);
    const x100 = pedido(calcos(100), { rate: 0.1 });
    expect(validar(x100.items, { paymentMethod: 'transferencia', shipping: cordoba }).shippingCost).toBe(0);
  });

  it('x50 a Córdoba paga $8.500; 65 calcos ($55.770) viajan gratis', () => {
    expect(validar(pedido(calcos(50)).items, { shipping: cordoba }).shippingCost).toBe(shipping.costInterior);
    expect(shipping.costInterior).toBe(8500);
    const c65 = pedido(calcos(65));
    expect(total(c65.items)).toBe(55770);
    expect(validar(c65.items, { shipping: cordoba }).shippingCost).toBe(0);
  });

  it('25 calcos + EPICA10 + transferencia a Rosario: 20 % en calcos y envío $4.500', () => {
    const { items } = pedido(calcos(25), { rate: 0.2 });
    const res = validar(items, {
      paymentMethod: 'transferencia',
      couponCode: 'EPICA10',
      couponIssuedAt: Date.now(),
      shipping: rosario
    });
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
    expect(res.itemsTotal).toBe(fe.round(1196 * 0.8) * 25);
    expect(res.shippingCost).toBe(shipping.costRosario);
  });
});

describe('AC-X3 · el mail y el CRM dicen el pack y las sorpresas', () => {
  it('un pedido de 18 calcos dice "Pack x25" y "7 calcos sorpresa"', () => {
    const { items } = pedido(calcos(18));
    expect(resumenPack(items)).toEqual({ escalon: 25, calcos: 25, relleno: 7 });
    const texto = packTexto(items);
    expect(texto).toContain('Pack x25');
    expect(texto).toContain('7 calcos sorpresa');
  });

  it('sin relleno no habla de sorpresas; sin calcos no dice nada', () => {
    expect(packTexto(pedido(calcos(10)).items)).toBe('📦 Pack x10 · 10 calcos');
    expect(packTexto([{ id: 'fixed:tatuajes-hoja', quantity: 1, unit_price: 16000 }])).toBe('');
  });

  it('el CRM lo recibe en las notas, antes del comentario del cliente', () => {
    const { items } = pedido(calcos(24));
    const crm = buildCrmOrder({ orderId: 'X', items, shipping: { comments: 'Hola' } });
    expect(crm.notes).toBe('📦 Pack x25 · 25 calcos (incluye 1 calco sorpresa) || Hola');
  });
});
