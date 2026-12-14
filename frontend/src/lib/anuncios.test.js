import { describe, it, expect } from 'vitest';
import { anunciosVigentes, shipping, devoluciones } from '../config/site.js';
import {
  MINIMO_CALCOS,
  TRANSFER_PCT,
  TRANSFER_MIN_SUBTOTAL,
  PROMO_2X1_START_MS,
  esCategoriaEn2x1,
  isArgentinaPromoActive
} from '../config/pricing.js';
import { formatPrice } from './formato.js';

/**
 * La tira de arriba del sitio (spec 014 → spec 020).
 *
 * Hasta el 4/9/2026 arrastraba SIETE promesas a la vez; la spec 014 la dejó en
 * dos y la spec 020 la llevó a cuatro, todas respuestas a una duda de compra.
 * Estos tests son el guardarraíl de esas decisiones: si alguien vuelve a colgar
 * ahí "+5.000 clientes" o "pagá seguro", escribe un monto a mano o anuncia una
 * promo que no está viva, la suite lo frena antes del deploy.
 */

// Instantes FIJOS alrededor del arranque del 2x1, no `Date.now()`: si mañana
// alguien apaga el 2x1 con su interruptor, estos tests tienen que seguir
// verificando lo mismo —que la tira acompaña a la promo— sin reescribirse.
const ANTES_DEL_2X1 = PROMO_2X1_START_MS - 60_000;
const CON_EL_2X1 = PROMO_2X1_START_MS + 60_000;
const INSTANTES = [ANTES_DEL_2X1, CON_EL_2X1, Date.now()];

describe('tira de anuncios', () => {
  it('lleva entre uno y cinco mensajes', () => {
    for (const now of INSTANTES) {
      const n = anunciosVigentes(now).length;
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThanOrEqual(5);
    }
  });

  it('sólo responde dudas de compra — nada de métricas de marca ni de servicio', () => {
    // Lo que se fue de la barra tiene su propia sección: MetricasConfianza
    // (clientes, calcos, producción) y Beneficios (material, resistencia).
    const prohibido = [
      'clientes',
      'calcos vendidas',
      'producción',
      'produccion',
      'personalizados',
      'mercado pago',
      'seguro',
      'mayorista'
    ];
    for (const texto of anunciosVigentes(CON_EL_2X1)) {
      const t = texto.toLowerCase();
      for (const p of prohibido) {
        expect(t.includes(p), `"${texto}" mezcla "${p}" con las dudas de compra`).toBe(false);
      }
    }
  });

  it('el envío gratis dice LOS DOS umbrales, salidos del config', () => {
    const envio = anunciosVigentes().find((t) => t.toLowerCase().includes('envío gratis'));
    expect(envio).toBeTruthy();
    expect(envio).toContain(formatPrice(shipping.freeShippingThresholdRosario));
    expect(envio).toContain(formatPrice(shipping.freeShippingThresholdNational));
    expect(envio.toLowerCase()).toContain('rosario');
  });

  // Hasta el 26/9/2026 el 10 % era "desde 10 calcos" y este test exigía las dos
  // condiciones (transferencia y el mínimo). Desde la spec 027 no hay mínimo, así
  // que la condición que no puede faltar es una sola: que es pagando por
  // transferencia. El % sale de TRANSFER_PCT (10 % desde el 5/10/2026): con el
  // número escrito acá, el test quedaba buscando un % que la tira ya no decía y
  // pasaba sin verificar nada.
  it('el % por transferencia nunca se anuncia sin su condición', () => {
    const transferencia = anunciosVigentes().find((t) => t.includes(`${TRANSFER_PCT}%`));
    if (!transferencia) return; // el mensaje es opcional; si está, tiene que estar completo
    expect(transferencia.toLowerCase()).toContain('transferencia');
  });

  it('"desde 100 unidades" solo en las páginas de negocio (spec 031, RF-N5), y primero', () => {
    const tienda = anunciosVigentes();
    const negocio = anunciosVigentes(Date.now(), { negocio: true });
    expect(tienda.some((t) => /desde \d+ unidades/.test(t))).toBe(false);
    // Spec 047: el mínimo es el de toda la tienda (10), también con logo.
    expect(negocio[0]).toBe(`🏷️ Calcos con tu logo desde ${MINIMO_CALCOS} unidades`);
    // Lo demás no cambia: envío gratis y transferencia siguen ahí.
    expect(negocio.slice(1)).toEqual(tienda);
  });

  it('el 2x1 de Argentina se anuncia solo mientras está vivo', () => {
    const anuncia2x1 = (now) =>
      anunciosVigentes(now).some((t) => t.includes('2x1') && /argentina/i.test(t));

    // Antes de que arranque la promo, nunca — sin importar el interruptor.
    expect(anuncia2x1(ANTES_DEL_2X1)).toBe(false);
    // Después, exactamente cuando el motor de precios lo aplica.
    for (const now of INSTANTES) {
      expect(anuncia2x1(now)).toBe(esCategoriaEn2x1('argentina', now));
    }
  });

  it('Argentina nunca se anuncia con un % mientras la promo del 50 % esté vencida', () => {
    // El pedido original decía "calcos argentinas al 50% OFF", y ese 50 % venció
    // el 19/8/2026. Lo vivo es el 2x1: prometer un % sería prometer un precio
    // que el checkout no cobra.
    for (const now of INSTANTES) {
      if (isArgentinaPromoActive(now)) continue;
      for (const t of anunciosVigentes(now)) {
        if (!/argentina/i.test(t)) continue;
        expect(t, `"${t}" promete un % en Argentina`).not.toMatch(/%/);
      }
    }
  });

  // Spec 047 (RF-H5): la garantía SALE de la tira —sigue en Beneficios, la
  // ficha, el footer y el FAQ—. La tira es una sola línea: envío + transferencia.
  it('la garantía ya no va en la tira (spec 047, RF-H5)', () => {
    for (const t of anunciosVigentes()) {
      expect(t.toLowerCase()).not.toContain('garantía');
      expect(t).not.toContain(`${devoluciones.dias} días`);
    }
  });

  it('la tira de la spec 047: envío gratis + 10% OFF desde $29.900, sin fechas vencidas (RF-H2, RF-H3)', () => {
    const tira = anunciosVigentes(Date.parse('2026-12-26T12:00:00-03:00'));
    expect(tira).toEqual([
      // El formato de precio es el de todo el sitio (`formatPrice`: "$ 35.000").
      `🚚 Envío gratis desde ${formatPrice(35000)} en Rosario y ${formatPrice(55000)} al resto del país`,
      `💸 ${TRANSFER_PCT}% OFF por transferencia desde ${formatPrice(TRANSFER_MIN_SUBTOTAL)}`
    ]);
  });
});
