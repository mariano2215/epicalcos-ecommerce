import { describe, it, expect } from 'vitest';
import { lineaNegocio, validarNegocio, CANTIDADES_NEGOCIO, TAMANO_NEGOCIO } from './lineasNegocio.js';
import { buildDesignSummary } from './resumenPedido.js';
import { nombreParaAnalytics } from './analytics.js';
import { cotizarCalcos, MINIMO_CALCOS, TRANSFER_DISCOUNT, round } from '../config/pricing.js';
import { RECARGO_HOLOGRAFICO } from '../config/personalizados.js';
import { validateAndPriceOrder } from '../../../netlify/functions/lib/pricing.js';

/**
 * /negocio con la escalera (spec 047): una línea `custom:` de 6 cm con la
 * cantidad que elige el cliente, en vinilo común o tornasolada. Lo que importa
 * es la paridad: lo que arma el formulario lo tiene que aceptar el servidor al
 * precio que se mostró, o el checkout se rechaza.
 */
const retiro = { methodValue: 'retiro' };
const archivos = [{ nombre: 'logo.png', pesoMB: 0.3, url: 'https://res.cloudinary.com/x/logo.png' }];
const U = (n) => cotizarCalcos(n).unitario;

/** Lo que el checkout le manda al servidor por la línea. */
const aPayload = (l, unit) => ({ id: l.id, title: l.name, quantity: l.quantity, unit_price: unit });

describe('lineaNegocio — la línea del formulario', () => {
  it('sin tornasolado: custom: de 6 cm en Vinilo Blanco, con la cantidad elegida', () => {
    const l = lineaNegocio({ business: '  Bar La Esquina ', archivos, cantidad: 50, ts: 42 });
    expect(l.id).toBe('custom:6cm:silueta:vinilo-blanco:42');
    expect(l.name).toBe('Negocio · Bar La Esquina · 6 cm');
    expect(l.quantity).toBe(50);
    expect(l.categoryLabel).toBe('Negocio');
    expect(l.meta).toMatchObject({
      business: 'Bar La Esquina',
      tamano: TAMANO_NEGOCIO,
      corte: 'silueta',
      material: 'vinilo-blanco',
      cantidad: 50,
      archivos
    });
    // Sin `basePrice`: el precio lo pone la escalera en el carrito.
    expect(l).not.toHaveProperty('basePrice');
  });

  it('tornasolado: el material va en el id y en meta', () => {
    const l = lineaNegocio({ business: 'Bar', tornasolado: true, cantidad: 100, ts: 7 });
    expect(l.id).toBe('custom:6cm:silueta:vinilo-holografico:7');
    expect(l.name).toBe('Negocio · Bar · 6 cm · Tornasolado');
    expect(l.meta.materialLabel).toBe('Vinilo Holográfico');
  });

  it('sin logo subido, `archivos` va vacío (se coordina por WhatsApp)', () => {
    expect(lineaNegocio({ business: 'Bar', ts: 1 }).meta.archivos).toEqual([]);
  });

  it('con una cantidad inválida no arma nada', () => {
    expect(lineaNegocio({ business: 'Bar', cantidad: 0 })).toBeNull();
  });

  it('las cantidades que ofrece son los packs de marca', () => {
    expect(CANTIDADES_NEGOCIO).toEqual([50, 100, 250]);
  });

  it('el nombre del negocio NO sale a analytics (la línea es custom:)', () => {
    const l = lineaNegocio({ business: 'Bar La Esquina', ts: 1 });
    expect(nombreParaAnalytics(l)).toBe('Personalizado · 6 cm · Silueta');
  });
});

describe('validarNegocio — los mismos límites que el servidor', () => {
  it('tornasolado necesita 100 calcos en el pedido, contando el carrito', () => {
    expect(validarNegocio({ cantidad: 50, tornasolado: true })).toEqual({ ok: false, motivo: 'tornasolado', faltan: 50 });
    expect(validarNegocio({ cantidad: 50, tornasolado: true, calcosEnCarrito: 50 }).ok).toBe(true);
    expect(validarNegocio({ cantidad: 100, tornasolado: true }).ok).toBe(true);
  });

  it('el mínimo de 10 es del pedido: avisa, no bloquea el alta', () => {
    expect(validarNegocio({ cantidad: 5 })).toEqual({ ok: true, faltanMinimo: MINIMO_CALCOS - 5 });
  });
});

describe('paridad con el servidor', () => {
  it('Mercado Pago: cobra la escalera para 50, 100 y 250', () => {
    for (const n of CANTIDADES_NEGOCIO) {
      const l = lineaNegocio({ business: 'Bar', archivos, cantidad: n, ts: n });
      const res = validateAndPriceOrder({ items: [aPayload(l, U(n))], shipping: retiro, paymentMethod: 'mercadopago' });
      expect(res.ok, `${n}: ${res.error} ${res.detail || ''}`).toBe(true);
      expect(res.itemsTotal).toBe(cotizarCalcos(n).total);
    }
  });

  it('tornasolado con 100: escalera + $200 por calco', () => {
    const l = lineaNegocio({ business: 'Bar', tornasolado: true, cantidad: 100, ts: 9 });
    const unit = U(100) + RECARGO_HOLOGRAFICO.porCalco;
    const res = validateAndPriceOrder({ items: [aPayload(l, unit)], shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
    expect(res.itemsTotal).toBe(100 * unit);
  });

  it('tornasolado con 50: el servidor lo rechaza', () => {
    const l = lineaNegocio({ business: 'Bar', tornasolado: true, cantidad: 50, ts: 9 });
    const res = validateAndPriceOrder({
      items: [aPayload(l, U(50) + RECARGO_HOLOGRAFICO.porCalco)],
      shipping: retiro,
      paymentMethod: 'mercadopago'
    });
    expect(res.ok).toBe(false);
  });

  it('transferencia: acepta la línea con el 10 % aplicado', () => {
    const l = lineaNegocio({ business: 'Bar', cantidad: 100, ts: 3 });
    const unit = round(U(100) * (1 - TRANSFER_DISCOUNT));
    const res = validateAndPriceOrder({ items: [aPayload(l, unit)], shipping: retiro, paymentMethod: 'transferencia' });
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
    expect(res.itemsTotal).toBe(100 * unit);
  });
});

describe('nota del pedido', () => {
  it('dice el negocio, el material, el tamaño, la cantidad y el logo', () => {
    const l = lineaNegocio({ business: 'Bar', archivos, tornasolado: true, cantidad: 100, ts: 5 });
    expect(buildDesignSummary([{ ...l, type: 'custom' }])).toBe(
      'PEDIDO: Negocio "Bar": Personalizado Vinilo Holográfico (6 cm, corte Silueta, x100) | diseños (1): https://res.cloudinary.com/x/logo.png (x100)'
    );
  });

  it('sin logo, dice que llega por WhatsApp', () => {
    const l = lineaNegocio({ business: 'Bar', cantidad: 50, ts: 5 });
    expect(buildDesignSummary([{ ...l, type: 'custom' }])).toBe(
      'PEDIDO: Negocio "Bar": Personalizado Vinilo Blanco (6 cm, corte Silueta, x50) | diseños: se envían por WhatsApp'
    );
  });
});
