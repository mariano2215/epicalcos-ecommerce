import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  CYBER,
  CYBER_START_MS,
  CYBER_END_MS,
  TRANSFER_DISCOUNT,
  isCyberActive,
  packsCyberVigentes,
  packCyberDeLinea,
  precioHabitualPack,
  precioPackCyber,
  precioVidrieraLinea,
  priceForSize,
  round,
  setCyberPreview
} from '../config/pricing.js';
import {
  CYBER as SERVIDOR,
  isCyberActive as isCyberActiveServidor,
  precioHabitualPack as precioHabitualServidor,
  precioPackCyber as precioPackServidor,
  validateAndPriceOrder,
  cotizarCalcos as cotizarServidor
} from '../../../netlify/functions/lib/pricing.js';
import { calcosDeLinea, esPedidoVolumen } from './plazoProduccion.js';
import { calcosDeLinea as calcosServidor } from '../../../netlify/functions/lib/plazoProduccion.js';
import { precioBaseVigente } from './precioVigente.js';
import {
  CONDICIONES_CYBER,
  EPICYBER_COPY,
  RANGO_FECHAS,
  rangoFechas,
  separarPacks,
  sugerenciaCyber,
  textoBanner
} from '../config/epicyber.js';

/**
 * Spec 036. Los interruptores vienen apagados: acá se prenden LOS DOS objetos
 * del espejo y se prueba la vidriera.
 *
 * ⚠️ DESDE LA SPEC 047 (14/12/2026) el servidor ya NO cobra el precio de
 * campaña: una línea `pack:cyber:{t}:{n}:{ts}` se cobra como n calcos de la
 * escalera, igual que cualquier carrito guardado. Por eso se borraron los casos
 * que compraban a precio Cyber contra `validateAndPriceOrder`: probaban una rama
 * que ya no existe. Volver a hacer una EPICYBER pide reponer esa rama en el
 * servidor y sus tests, no solo prender `activa`.
 *
 * ⚠️ Los costos viven SOLO acá: `config/pricing.js` se publica en el bundle.
 * Fórmula de Mariano (30/10/2026), con el fijo una vez por pedido.
 */
const costo = (qty) => 5000 + 119 * qty;

/** Los montos salen de la tabla: escritos a mano, cada precio aprobado rompía este archivo. */
const P = (qty) => CYBER.packs.find((p) => p.qty === qty).price;

const MARTES = '2026-11-03T12:00:00-03:00';
const retiro = { methodValue: 'retiro' };
const rosario = { methodValue: 'envio', city: 'Rosario', province: 'Santa Fe' };
const interior = { methodValue: 'envio', city: 'Córdoba', province: 'Córdoba' };
const linea = (qty, size = '4cm', ts = 1) => `pack:cyber:${size}:${qty}:${ts}`;
const orden = (id, unit_price, extra = {}) => ({
  items: [{ id, title: 'Pack Cyber', quantity: 1, unit_price }],
  shipping: retiro,
  ...extra
});

const original = {
  front: JSON.parse(JSON.stringify(CYBER)),
  server: JSON.parse(JSON.stringify(SERVIDOR))
};

/** Prende los dos lados del espejo. `sinAprobar` deja esas cantidades como candidatas. */
function prender({ sinAprobar = [] } = {}) {
  CYBER.activa = true;
  SERVIDOR.activa = true;
  for (const p of CYBER.packs) {
    p.aprobado = !sinAprobar.includes(p.qty);
    SERVIDOR.packs[p.qty].aprobado = p.aprobado;
  }
}

const enFecha = (fecha) => vi.setSystemTime(new Date(fecha));

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  vi.useRealTimers();
  setCyberPreview(false);
  CYBER.activa = original.front.activa;
  SERVIDOR.activa = original.server.activa;
  CYBER.packs.forEach((p, i) => {
    p.aprobado = original.front.packs[i].aprobado;
    SERVIDOR.packs[p.qty].aprobado = original.server.packs[p.qty].aprobado;
  });
});

describe('EPICYBER — espejo', () => {
  it('los dos lados tienen la misma tabla, fechas, tamaños e interruptores', () => {
    const delFront = Object.fromEntries(
      CYBER.packs.map((p) => [p.qty, { price: p.price, aprobado: p.aprobado }])
    );
    expect(SERVIDOR.packs).toEqual(delFront);
    expect(SERVIDOR.activa).toBe(CYBER.activa);
    expect(SERVIDOR.sizes).toEqual(CYBER.sizes);
    expect(SERVIDOR.startMs).toBe(CYBER_START_MS);
    expect(SERVIDOR.endMs).toBe(CYBER_END_MS);
  });

  it('el habitual da igual de los dos lados, en cada pack y tamaño', () => {
    for (const { qty } of CYBER.packs) {
      for (const size of CYBER.sizes) {
        expect(precioHabitualServidor({ qty, size })).toBe(precioHabitualPack({ qty, size }));
      }
    }
  });

  it('la ventana es del 2/11 00:00 al 8/11 23:59:59, hora Argentina', () => {
    expect(new Date(CYBER_START_MS).toISOString()).toBe('2026-11-02T03:00:00.000Z');
    expect(new Date(CYBER_END_MS).toISOString()).toBe('2026-11-09T02:59:59.000Z');
  });

  // Barrera del deploy: las fechas que ve el cliente no pueden salir distintas de
  // las de la campaña. Una simulación con fechas movidas tiene que frenar acá.
  it('la barra y las condiciones dicen las fechas reales', () => {
    expect(RANGO_FECHAS).toBe('del 2 al 8 de noviembre');
    expect(EPICYBER_COPY.barra.subtitulo).toBe('Ofertas especiales del 2 al 8 de noviembre');
    expect(CONDICIONES_CYBER).toContain('del 2 al 8 de noviembre');
  });

  it('un rango que cruza de mes nombra los dos meses', () => {
    const inicio = Date.parse('2026-10-30T00:00:00-03:00');
    const fin = Date.parse('2026-11-02T23:59:59-03:00');
    expect(rangoFechas(inicio, fin)).toBe('del 30 de octubre al 2 de noviembre');
  });
});

describe('EPICYBER — ninguna oferta miente', () => {
  it.each(CYBER.packs.map((p) => [p.qty, p.price]))(
    'x%i a $%i: rebaja real y sin vender a pérdida, en 4 y 6 cm',
    (qty, price) => {
      for (const size of CYBER.sizes) {
        expect(price).toBeLessThan(precioHabitualPack({ qty, size }));
      }
      expect(price).toBeGreaterThan(costo(qty));
      expect(round(price * (1 - TRANSFER_DISCOUNT))).toBeGreaterThan(costo(qty));
    }
  );

  it('cuanto más calcos, más sube el total y más baja el precio por calco', () => {
    CYBER.packs.slice(1).forEach((p, i) => {
      const previo = CYBER.packs[i];
      expect(p.price).toBeGreaterThan(previo.price);
      expect(p.price / p.qty).toBeLessThan(previo.price / previo.qty);
    });
  });

  it('el habitual es lo que cobra la escalera (spec 047), con el tope incluido', () => {
    expect(precioHabitualPack({ qty: 10, size: '4cm' })).toBe(16900);
    expect(precioHabitualPack({ qty: 100, size: '4cm' })).toBe(55900);
    // 200 calcos: escalón x100 ($559), todavía abajo del tope (que arranca en 202).
    expect(precioHabitualPack({ qty: 200, size: '6cm' })).toBe(200 * 559);
    expect(precioHabitualPack({ qty: 500, size: '4cm' })).toBe(500 * 424);
    expect(precioHabitualPack({ qty: 30, size: '4cm' })).toBe(precioHabitualServidor({ qty: 30, size: '4cm' }));
  });

  it('el costo no está en el código que se publica', () => {
    expect(JSON.stringify(CYBER)).not.toMatch(/costo|margen/i);
  });
});

/**
 * ⚠️ Este bloque APAGA a mano y no mira cómo vienen los interruptores: `npm test`
 * es una barrera del deploy. Un test que exigiera "campaña apagada" frenaría el
 * push que la prende.
 */
describe('EPICYBER — apagada', () => {
  beforeEach(() => {
    prender();
    CYBER.activa = false;
    SERVIDOR.activa = false;
  });

  it('no hay campaña aunque la fecha y las aprobaciones estén', () => {
    enFecha(MARTES);
    expect(isCyberActive()).toBe(false);
    expect(isCyberActiveServidor()).toBe(false);
    expect(packsCyberVigentes()).toEqual([]);
  });

  it('el servidor no cobra el precio de campaña: cobra la escalera', () => {
    enFecha(MARTES);
    expect(validateAndPriceOrder(orden(linea(10), P(10))).error).toBe('price_mismatch');
    expect(validateAndPriceOrder(orden(linea(10), cotizarServidor(10).total)).ok).toBe(true);
  });
});

describe('EPICYBER — ventana, en los cuatro bordes', () => {
  beforeEach(() => prender());

  it.each([
    ['un ms antes de empezar', CYBER_START_MS - 1, false],
    ['al empezar', CYBER_START_MS, true],
    ['al terminar', CYBER_END_MS, true],
    ['un ms después', CYBER_END_MS + 1, false]
  ])('%s', (_, ms, vigente) => {
    enFecha(ms);
    const esperado = vigente ? P(10) : precioHabitualPack({ qty: 10, size: '4cm' });
    expect(isCyberActive()).toBe(vigente);
    expect(isCyberActiveServidor()).toBe(vigente);
    expect(precioPackCyber({ qty: 10, size: '4cm' })).toBe(esperado);
    expect(precioPackServidor({ qty: 10, size: '4cm' })).toBe(esperado);
  });
});

describe('EPICYBER — aprobación por pack', () => {
  it('sin aprobar no se muestra ni se cobra, aunque la campaña esté prendida', () => {
    prender({ sinAprobar: [15] });
    enFecha(MARTES);
    expect(packsCyberVigentes().map((p) => p.qty)).not.toContain(15);
    expect(precioPackCyber({ qty: 15, size: '4cm' })).toBe(precioHabitualPack({ qty: 15, size: '4cm' }));
  });

  it('sin ningún pack aprobado no hay campaña', () => {
    prender({ sinAprobar: CYBER.packs.map((p) => p.qty) });
    enFecha(MARTES);
    expect(isCyberActive()).toBe(false);
    expect(isCyberActiveServidor()).toBe(false);
  });
});

describe('EPICYBER — líneas guardadas, cobradas por escalera (spec 047)', () => {
  beforeEach(() => enFecha(MARTES));

  it.each([10, 25, 30, 50, 100, 250])('un pack:cyber de %i se cobra como %i calcos', (qty) => {
    const cot = cotizarServidor(qty);
    expect(cot.relleno).toBe(0);
    const res = validateAndPriceOrder(orden(linea(qty), cot.total));
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(cot.total);
  });

  it('suma con las calcos sueltas para el escalón', () => {
    // 20 del pack + 5 sueltas = 25: Pack Termo, $1.196 c/u.
    const u = cotizarServidor(25).unitario;
    const res = validateAndPriceOrder({
      items: [
        { id: linea(20), title: 'Pack Cyber', quantity: 1, unit_price: 20 * u },
        { id: 'sticker:anime-1:4cm', title: 'Goku', quantity: 5, unit_price: u }
      ],
      shipping: retiro
    });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(25 * u);
  });

  it.each([
    ['9 cm', 'pack:cyber:9cm:10:1', 1],
    ['sin cantidad', 'pack:cyber:4cm', 1],
    ['dos unidades en una línea', 'pack:cyber:4cm:10:1', 2]
  ])('rechaza %s', (_, id, quantity) => {
    const res = validateAndPriceOrder({
      items: [{ id, title: 'x', quantity, unit_price: cotizarServidor(10).total }],
      shipping: retiro
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('item_invalid');
  });
});

describe('EPICYBER — vista previa', () => {
  it('prende la campaña en el navegador y muestra hasta lo sin aprobar', () => {
    enFecha('2026-10-30T12:00:00-03:00');
    setCyberPreview(true);
    expect(isCyberActive()).toBe(true);
    expect(packsCyberVigentes()).toHaveLength(CYBER.packs.length);
  });

  it('el servidor no se entera: el precio Cyber se rechaza igual', () => {
    enFecha('2026-10-30T12:00:00-03:00');
    setCyberPreview(true);
    expect(isCyberActiveServidor()).toBe(false);
    expect(validateAndPriceOrder(orden(linea(10), P(10))).error).toBe('price_mismatch');
  });
});

describe('EPICYBER — plazo de producción', () => {
  it('cuenta las calcos del id, igual de los dos lados', () => {
    const chico = { id: linea(50), quantity: 1 };
    const grande = { id: linea(100), quantity: 1 };
    expect(calcosDeLinea(chico)).toBe(50);
    expect(calcosServidor(chico)).toBe(50);
    expect(calcosDeLinea(grande)).toBe(100);
    expect(calcosServidor(grande)).toBe(100);
    expect(esPedidoVolumen([chico])).toBe(false);
    expect(esPedidoVolumen([grande])).toBe(true);
  });
});

describe('EPICYBER — línea y upsell', () => {
  const packs = CYBER.packs;
  const sticker = (id, size, quantity, price = priceForSize(size)) => ({
    id: `sticker:${id}:${size}`,
    type: 'sticker',
    size,
    name: `${id} · ${size}`,
    image: `/${id}.webp`,
    category: 'anime',
    catalogSku: `sku-${id}`,
    price,
    quantity
  });
  const lineaPack = (qty, price, meta = {}) => ({
    id: linea(qty),
    type: 'pack',
    price,
    quantity: 1,
    meta: { items: [{ id: 'anime-1', name: 'Goku', qty }], customCount: 0, ...meta }
  });

  it('parsea la línea y deja afuera todo lo demás', () => {
    expect(packCyberDeLinea('pack:cyber:6cm:30:123')).toEqual({ size: '6cm', qty: 30 });
    expect(packCyberDeLinea('pack:mayorista100:6cm:1')).toBeNull();
    expect(packCyberDeLinea('sticker:anime-1:6cm')).toBeNull();
  });

  it('separa chicos y mayoristas', () => {
    const { chicos, mayoristas } = separarPacks(packs);
    expect(chicos.map((p) => p.qty)).toEqual([10, 15, 20, 25, 30, 40, 50]);
    expect(mayoristas.map((p) => p.qty)).toEqual([100, 200, 300, 500]);
  });

  it('con un pack en el carrito sugiere el siguiente con la diferencia real', () => {
    const s = sugerenciaCyber([lineaPack(20, P(20))], packs);
    expect(s.pack.qty).toBe(25);
    expect(s.diferencia).toBe(P(25) - P(20));
    expect(s.semilla.reemplazar).toEqual([linea(20)]);
    expect(s.semilla.size).toBe('4cm');
  });

  it('con diseños propios no sugiere: se perderían los archivos', () => {
    expect(sugerenciaCyber([lineaPack(20, P(20), { customCount: 2 })], packs)).toBeNull();
  });

  it('el último pack no tiene siguiente', () => {
    expect(sugerenciaCyber([lineaPack(500, P(500))], packs)).toBeNull();
  });

  it('con 7 calcos de 4 cm, el pack de 10 es más barato y lo dice', () => {
    const s = sugerenciaCyber([sticker('a', '4cm', 4), sticker('b', '4cm', 3)], packs);
    expect(s.pack.qty).toBe(10);
    expect(s.diferencia).toBe(P(10) - 7 * priceForSize('4cm'));
    expect(s.diferencia).toBeLessThan(0);
    expect(s.semilla.size).toBe('4cm');
    expect(s.semilla.items).toHaveLength(2);
    expect(s.semilla.reemplazar).toHaveLength(2);
  });

  it('con 2 calcos, muestra cuánto más sale el pack', () => {
    const s = sugerenciaCyber([sticker('a', '6cm', 2)], packs);
    expect(s.diferencia).toBe(P(10) - 2 * priceForSize('6cm'));
  });

  it('el 9 cm queda afuera y con tamaños mezclados siembra el que más pesa', () => {
    expect(sugerenciaCyber([sticker('a', '9cm', 3)], packs)).toBeNull();
    const s = sugerenciaCyber([sticker('a', '4cm', 1), sticker('b', '6cm', 3)], packs);
    expect(s.semilla.size).toBe('6cm');
    expect(s.semilla.reemplazar).toEqual(['sticker:b:6cm']);
  });

  it('un pack de 100 viejo en el carrito ve el precio Cyber y conserva sus diseños', () => {
    const viejo = {
      id: 'pack:mayorista100:4cm:1',
      type: 'pack',
      size: '4cm',
      price: 52999,
      quantity: 1,
      meta: { items: [{ id: 'anime-1', name: 'Goku', qty: 100 }], customCount: 0 }
    };
    const s = sugerenciaCyber([viejo], packs);
    expect(s.pack.qty).toBe(100);
    expect(s.diferencia).toBe(P(100) - 52999);
    expect(s.texto).toMatch(/te sale .* menos/);
    expect(s.semilla).toMatchObject({ size: '4cm', reemplazar: [viejo.id] });
    expect(s.semilla.items).toHaveLength(1);
  });

  it('un pack de 100 viejo con diseños propios no se toca: se perderían los archivos', () => {
    const viejo = {
      id: 'pack:mayorista100:4cm:1',
      type: 'pack',
      size: '4cm',
      price: 52999,
      quantity: 1,
      meta: { items: [], customCount: 100 }
    };
    expect(sugerenciaCyber([viejo], packs)).toBeNull();
  });

  it('sin el x100 aprobado, el pack viejo no recibe ninguna sugerencia', () => {
    const viejo = {
      id: 'pack:mayorista100:6cm:1',
      type: 'pack',
      size: '6cm',
      price: 52999,
      quantity: 1,
      meta: { items: [], customCount: 0 }
    };
    expect(sugerenciaCyber([viejo], packs.filter((p) => p.qty < 100))).toBeNull();
  });

  it('el banner nombra solo lo que se vende', () => {
    const { chicos } = separarPacks(packs);
    expect(textoBanner(chicos)).not.toMatch(/marca/);
    expect(textoBanner(packs)).toMatch(/packs para tu marca/);
  });

  it('sin packs vigentes no sugiere nada', () => {
    expect(sugerenciaCyber([sticker('a', '4cm', 3)], [])).toBeNull();
  });
});
