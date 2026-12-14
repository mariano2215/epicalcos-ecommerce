import { describe, it, expect } from 'vitest';
import { cotizarTanda, precioEfectivoTanda } from './precioPersonalizados.js';
import { construirLineas } from './borradorPersonalizado.js';
import {
  TAMANOS,
  CORTES,
  CANTIDAD,
  ARCHIVO,
  clampCantidad,
  formatosLegibles,
  MATERIALES,
  MATERIAL_POR_DEFECTO,
  MATERIAL_HOLOGRAFICO_ID,
  RECARGO_HOLOGRAFICO,
  TAMANOS_HOLOGRAFICO,
  tamanoPermitido
} from '../config/personalizados.js';
import {
  ESCALERA,
  MINIMO_CALCOS,
  RECARGO_TORNASOLADO_POR_CALCO,
  TORNASOLADO_MINIMO_CALCOS,
  cotizarCalcos,
  tamanoRelleno
} from '../config/pricing.js';
import { esCustomViejo, esCustomHolografico, purgarLineasRetiradas } from '../context/CartContext.jsx';
// Espejo del backend: la fuente de verdad del servidor que re-precia el checkout.
import {
  SIZE_PRICES,
  RECARGO_TORNASOLADO_POR_CALCO as RECARGO_SERVIDOR,
  TORNASOLADO_MINIMO_CALCOS as MINIMO_TORNASOLADO_SERVIDOR,
  validateAndPriceOrder
} from '../../../netlify/functions/lib/pricing.js';

/**
 * Configurador de /personalizados con la escalera de la spec 047. Lo que
 * importa es la paridad: el total que muestra el configurador tiene que ser
 * el que el servidor cobra por las líneas que arma el borrador (con las
 * calcos sorpresa del carrito, cuando las hay), o el checkout se rechaza.
 */

const U = (n) => cotizarCalcos(n).unitario;
const retiro = { methodValue: 'retiro' };

/** Una tanda del borrador, lista para `construirLineas`. */
const tanda = ({ tamano = '6cm', material = MATERIAL_POR_DEFECTO, copias = 1, disenos = 1, instrucciones = '' } = {}) => ({
  tamano,
  corte: 'silueta',
  material,
  copias,
  instrucciones,
  disenos: Array.from({ length: disenos }, (_, i) => ({
    id: `fabc${i}`,
    nombre: `d${i}.png`,
    extSubida: 'png',
    pesoMB: 1,
    url: `https://res.cloudinary.com/x/d${i}.png`,
    estado: 'listo'
  }))
});

/**
 * Lo que el carrito manda al servidor por una tanda sola: sus líneas al
 * unitario de la escalera (+ recargo) y, si cae en un tope, la línea de
 * calcos sorpresa — igual que el `derived` del CartContext.
 */
function payloadDeTanda(e) {
  const lineas = construirLineas(e);
  const calcos = lineas.reduce((a, l) => a + l.quantity, 0);
  const cot = cotizarCalcos(calcos);
  const recargo = e.material === MATERIAL_HOLOGRAFICO_ID ? RECARGO_HOLOGRAFICO.porCalco : 0;
  const items = lineas.map((l) => ({ id: l.id, title: l.name, quantity: l.quantity, unit_price: cot.unitario + recargo }));
  if (cot.relleno > 0) {
    items.push({ id: `relleno:${tamanoRelleno(lineas)}`, title: 'Calcos sorpresa', quantity: cot.relleno, unit_price: cot.unitario });
  }
  return items;
}

describe('cotizarTanda — precio de la escalera (spec 047)', () => {
  it('sin tamaño la configuración está incompleta y no hay precio', () => {
    const c = cotizarTanda({ tamano: null, unidades: 10 });
    expect(c.configuracionCompleta).toBe(false);
    expect(c.total).toBe(0);
  });

  it('4 y 6 cm valen lo mismo: el unitario es el del escalón alcanzado', () => {
    for (const n of [10, 25, 50, 100, 250]) {
      for (const tamano of ['4cm', '6cm']) {
        const c = cotizarTanda({ tamano, unidades: n });
        expect(c.configuracionCompleta).toBe(true);
        expect(c.unitario).toBe(U(n));
        expect(c.total).toBe(cotizarCalcos(n).total);
      }
    }
  });

  it('los totales de los packs son los aprobados', () => {
    const totales = [10, 25, 50, 100, 250].map((n) => cotizarTanda({ tamano: '6cm', unidades: n }).total);
    expect(totales).toEqual([16900, 29900, 42900, 55900, 112500]);
  });

  it('el 9 cm salió de la web: no hay precio', () => {
    const c = cotizarTanda({ tamano: '9cm', unidades: 10 });
    expect(c.configuracionCompleta).toBe(false);
    expect(c.total).toBe(0);
    expect(TAMANOS.map((t) => t.id)).toEqual(['4cm', '6cm']);
  });

  it('con menos del mínimo dice cuántas faltan, contando las del carrito', () => {
    expect(cotizarTanda({ tamano: '6cm', unidades: 3 }).faltanMinimo).toBe(MINIMO_CALCOS - 3);
    expect(cotizarTanda({ tamano: '6cm', unidades: 3, calcosEnCarrito: 7 }).faltanMinimo).toBe(0);
  });

  it('el precio cuenta las calcos que ya hay en el carrito', () => {
    const sola = cotizarTanda({ tamano: '6cm', unidades: 10 });
    const conCarrito = cotizarTanda({ tamano: '6cm', unidades: 10, calcosEnCarrito: 40 });
    expect(sola.unitario).toBe(U(10));
    expect(conCarrito.unitario).toBe(U(50));
    expect(conCarrito.calcosPedido).toBe(50);
  });

  it('el "ahorrás" es contra el Pack Inicial y solo aparece con ahorro real', () => {
    expect(cotizarTanda({ tamano: '6cm', unidades: 10 }).ahorroPct).toBe(0);
    const c = cotizarTanda({ tamano: '6cm', unidades: 50 });
    expect(c.ahorroPct).toBe(Math.round((1 - U(50) / ESCALERA[0].unitario) * 100));
    expect(c.ahorro).toBe((ESCALERA[0].unitario - U(50)) * 50);
  });

  it('en el tope de un pack el total incluye las calcos sorpresa (20 → pack de 25)', () => {
    const c = cotizarTanda({ tamano: '6cm', unidades: 20 });
    expect(c.relleno).toBe(5);
    expect(c.total).toBe(29900);
  });

  it('sumar una calco nunca baja el total, de 1 a 1.000', () => {
    let anterior = 0;
    for (let n = 1; n <= 1000; n++) {
      const t = cotizarTanda({ tamano: '6cm', unidades: n }).total;
      expect(t, `n=${n}`).toBeGreaterThanOrEqual(anterior);
      anterior = t;
    }
  });

  it('las unidades de la tanda NO se topean en 1.000: son diseños × copias', () => {
    expect(precioEfectivoTanda({ tamano: '6cm', copias: 1000, disenos: 3 }).unidades).toBe(3000);
  });

  it('la cantidad por diseño sí se sanea a los límites (entero, entre min y max)', () => {
    expect(clampCantidad(0)).toBe(CANTIDAD.min);
    expect(clampCantidad(2.7)).toBe(2);
    expect(clampCantidad(5000)).toBe(CANTIDAD.max);
    expect(CANTIDAD.default).toBe(MINIMO_CALCOS);
  });
});

describe('tornasolado — recargo por calco desde 100 en el pedido (P-8)', () => {
  it('el recargo y su mínimo son espejo del servidor', () => {
    expect(RECARGO_HOLOGRAFICO.porCalco).toBe(RECARGO_TORNASOLADO_POR_CALCO);
    expect(RECARGO_HOLOGRAFICO.minimo).toBe(TORNASOLADO_MINIMO_CALCOS);
    expect(RECARGO_TORNASOLADO_POR_CALCO).toBe(RECARGO_SERVIDOR);
    expect(TORNASOLADO_MINIMO_CALCOS).toBe(MINIMO_TORNASOLADO_SERVIDOR);
  });

  it('con menos de 100 en el pedido no se puede: dice cuántas faltan', () => {
    const c = cotizarTanda({ tamano: '6cm', unidades: 50, material: MATERIAL_HOLOGRAFICO_ID });
    expect(c.configuracionCompleta).toBe(false);
    expect(c.faltanTornasolado).toBe(50);
    // …y las del carrito cuentan.
    expect(cotizarTanda({ tamano: '6cm', unidades: 50, calcosEnCarrito: 50, material: MATERIAL_HOLOGRAFICO_ID }).faltanTornasolado).toBe(0);
  });

  it('con 100 suma $200 a cada calco', () => {
    const c = cotizarTanda({ tamano: '4cm', unidades: 100, material: MATERIAL_HOLOGRAFICO_ID });
    expect(c.configuracionCompleta).toBe(true);
    expect(c.recargo).toBe(RECARGO_HOLOGRAFICO.porCalco);
    expect(c.unitario).toBe(U(100) + RECARGO_HOLOGRAFICO.porCalco);
    expect(c.total).toBe(100 * (U(100) + RECARGO_HOLOGRAFICO.porCalco));
  });

  it('Vinilo Blanco y DTF UV no tienen recargo', () => {
    for (const material of ['vinilo-blanco', 'dtf-uv']) {
      const c = cotizarTanda({ tamano: '6cm', unidades: 25, material });
      expect(c.recargo).toBe(0);
      expect(c.total).toBe(29900);
    }
  });

  it('tamanoPermitido: el holográfico va en los dos tamaños de la web', () => {
    expect(TAMANOS_HOLOGRAFICO).toEqual(['4cm', '6cm']);
    for (const m of MATERIALES) {
      expect(tamanoPermitido('4cm', m.id)).toBe(true);
      expect(tamanoPermitido('6cm', m.id)).toBe(true);
      expect(tamanoPermitido('9cm', m.id)).toBe(false);
    }
  });
});

describe('construirLineas — una custom: por diseño, con el material en el id', () => {
  it('el material viaja en el id (4º segmento) y en meta', () => {
    const [l] = construirLineas(tanda({ material: 'dtf-uv', copias: 12 }));
    expect(l.id).toBe('custom:6cm:silueta:dtf-uv:fabc0');
    expect(l.quantity).toBe(12);
    expect(l.meta).toMatchObject({ material: 'dtf-uv', materialLabel: 'DTF UV', cantidad: 12 });
  });

  it('el holográfico ahora SÍ sale como custom: (el recargo va por calco)', () => {
    const lineas = construirLineas(tanda({ material: MATERIAL_HOLOGRAFICO_ID, copias: 50, disenos: 2 }));
    expect(lineas.map((l) => l.id)).toEqual([
      'custom:6cm:silueta:vinilo-holografico:fabc0',
      'custom:6cm:silueta:vinilo-holografico:fabc1'
    ]);
  });

  it('en 9 cm no arma nada', () => {
    expect(construirLineas(tanda({ tamano: '9cm', copias: 10 }))).toEqual([]);
  });
});

describe('paridad configurador ↔ servidor (evita price_mismatch en el checkout)', () => {
  it('los precios por tamaño son idénticos a los del servidor (el del Pack Inicial)', () => {
    expect(Object.fromEntries(TAMANOS.map((t) => [t.id, t.precio]))).toEqual(SIZE_PRICES);
    expect(SIZE_PRICES).toEqual({ '4cm': ESCALERA[0].unitario, '6cm': ESCALERA[0].unitario });
  });

  it('para todo tamaño × corte × material × copias × 1 o 3 diseños: el servidor cobra el total mostrado', () => {
    for (const t of TAMANOS) {
      for (const c of CORTES) {
        for (const m of MATERIALES) {
          for (const copias of [4, 10, 17, 20, 25, 34, 40, 50, 70, 100, 137, 250]) {
            for (const disenos of [1, 3]) {
              const e = { ...tanda({ tamano: t.id, material: m.id, copias, disenos }), corte: c.id };
              const cot = cotizarTanda({ tamano: t.id, unidades: copias * disenos, material: m.id });
              const res = validateAndPriceOrder({ items: payloadDeTanda(e), shipping: retiro, paymentMethod: 'mercadopago' });
              const etiqueta = `${t.id} ${c.id} ${m.id} ${copias}×${disenos}`;
              if (cot.faltanMinimo > 0) {
                expect(res.error, etiqueta).toBe('below_minimum');
              } else if (cot.faltanTornasolado > 0) {
                expect(res.ok, etiqueta).toBe(false);
              } else {
                expect(res.ok, `${etiqueta}: ${res.error} ${res.detail || ''}`).toBe(true);
                expect(res.itemsTotal, etiqueta).toBe(cot.total);
              }
            }
          }
        }
      }
    }
  });

  it('el servidor acepta UNA línea por diseño con el tope de archivos lleno', () => {
    // Si MAX_LINES del servidor quedara por debajo, el checkout se caería con too_many_lines.
    const e = tanda({ tamano: '4cm', copias: 1, disenos: ARCHIVO.maxArchivos });
    const res = validateAndPriceOrder({ items: payloadDeTanda(e), shipping: retiro, paymentMethod: 'mercadopago' });
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
    expect(res.itemsTotal).toBe(cotizarTanda({ tamano: '4cm', unidades: ARCHIVO.maxArchivos }).total);
  });

  it('rechaza un tamaño inventado, un precio adulterado o un material desconocido', () => {
    const intento = (id, unit_price = U(10)) =>
      validateAndPriceOrder({ items: [{ id, title: 'X', quantity: 10, unit_price }], shipping: retiro, paymentMethod: 'mercadopago' });
    expect(intento('custom:99cm:silueta:1').ok).toBe(false);
    expect(intento('custom:6cm:silueta:1', 1).error).toBe('price_mismatch');
    expect(intento('custom:6cm:silueta:oro:f1').ok).toBe(false);
  });

  it('una custom: de 4 segmentos (formato de antes del material) sigue valiendo como Vinilo Blanco', () => {
    const res = validateAndPriceOrder({
      items: [{ id: 'custom:6cm:silueta:f1', title: 'X', quantity: 10, unit_price: U(10) }],
      shipping: retiro,
      paymentMethod: 'mercadopago'
    });
    expect(res.ok).toBe(true);
    expect(res.itemsTotal).toBe(16900);
  });

  it('rechaza el recargo fijo de antes de la spec 047', () => {
    const res = validateAndPriceOrder({
      items: [
        { id: 'custom:6cm:silueta:vinilo-holografico:f1', title: 'X', quantity: 100, unit_price: U(100) + RECARGO_HOLOGRAFICO.porCalco },
        { id: 'fixed:material-holografico:f1', title: 'Recargo', quantity: 1, unit_price: 20000 }
      ],
      shipping: retiro,
      paymentMethod: 'mercadopago'
    });
    expect(res.ok).toBe(false);
  });
});

describe('esCustomViejo — migración de material (enmienda 22/9/2026, design.md §8)', () => {
  it('purga los 4 ids de material del modelo viejo (commit 1a32e6c), material PRIMERO', () => {
    for (const materialViejo of ['vinilo-blanco', 'transparente', 'holografico', 'dtf-uv']) {
      expect(esCustomViejo(`custom:${materialViejo}:6cm:silueta:167000000`)).toBe(true);
    }
  });

  it('acepta el formato de 4 segmentos (sin material, default Vinilo Blanco)', () => {
    expect(esCustomViejo('custom:6cm:silueta:f1')).toBe(false);
  });

  it('acepta el formato nuevo de 5 segmentos con material (tamaño sigue en parts[1])', () => {
    expect(esCustomViejo('custom:6cm:silueta:vinilo-holografico:f1')).toBe(false);
    expect(esCustomViejo('custom:4cm:circulo:dtf-uv:f2')).toBe(false);
  });

  it('no toca líneas que no son custom', () => {
    expect(esCustomViejo('sticker:goku-1:6cm')).toBe(false);
    expect(esCustomViejo('fixed:material-holografico:f1')).toBe(false);
  });
});

describe('purgarLineasRetiradas — carritos guardados (spec 047)', () => {
  const linea = (id, quantity = 1) => ({ id, quantity });

  it('esCustomHolografico sigue reconociendo la custom: holográfica (ahora es válida)', () => {
    expect(esCustomHolografico('custom:6cm:silueta:vinilo-holografico:f1')).toBe(true);
    expect(esCustomHolografico('custom:6cm:silueta:vinilo-blanco:f1')).toBe(false);
    expect(esCustomHolografico('custom:6cm:silueta:f1')).toBe(false);
  });

  it('saca el recargo fijo y el 9 cm; deja la custom: holográfica y los packs guardados', () => {
    const guardado = [
      linea('custom:6cm:silueta:vinilo-holografico:f1', 100),
      linea('fixed:material-holografico:f1'),
      linea('custom:4cm:circulo:vinilo-blanco:f2'),
      linea('custom:9cm:circulo:vinilo-blanco:f3'),
      linea('negocio:vinilo-holografico:4cm:888'),
      linea('fixed:material-holografico:888'),
      linea('fixed:tatuajes-hoja'),
      linea('sticker:goku-1:9cm'),
      linea('sticker:goku-1:6cm')
    ];
    expect(purgarLineasRetiradas(guardado).map((i) => i.id)).toEqual([
      'custom:6cm:silueta:vinilo-holografico:f1',
      'custom:4cm:circulo:vinilo-blanco:f2',
      'negocio:vinilo-holografico:4cm:888',
      'fixed:tatuajes-hoja',
      'sticker:goku-1:6cm'
    ]);
  });

  it('sigue sacando las líneas del configurador viejo (esCustomViejo)', () => {
    expect(purgarLineasRetiradas([linea('custom:holografico:6cm:silueta:1'), linea('custom:6cm:silueta:f1')]).map((i) => i.id)).toEqual([
      'custom:6cm:silueta:f1'
    ]);
  });

  it('un localStorage roto no rompe la hidratación', () => {
    expect(purgarLineasRetiradas(null)).toEqual([]);
    expect(purgarLineasRetiradas({})).toEqual([]);
  });

  it('lo que queda, el servidor lo acepta por escalera', () => {
    const quedan = purgarLineasRetiradas([
      linea('custom:6cm:silueta:vinilo-blanco:f1', 30),
      linea('fixed:material-holografico:f1'),
      linea('negocio:vinilo-holografico:6cm:9'),
      linea('fixed:material-holografico:9')
    ]);
    // 30 + 100 del pack guardado = 130 calcos → x100 ($559); el pack holográfico guardado lleva su recargo.
    const u = cotizarCalcos(130).unitario;
    const res = validateAndPriceOrder({
      items: quedan.map((i) => ({
        id: i.id,
        title: i.id,
        quantity: i.quantity,
        unit_price: i.id.startsWith('negocio:') ? 100 * (u + RECARGO_HOLOGRAFICO.porCalco) : u
      })),
      shipping: { methodValue: 'retiro' },
      paymentMethod: 'mercadopago'
    });
    expect(res.ok, `${res.error} ${res.detail || ''}`).toBe(true);
    expect(res.itemsTotal).toBe(30 * u + 100 * (u + RECARGO_HOLOGRAFICO.porCalco));
  });
});

describe('formatosLegibles — el texto de ayuda no puede contradecir al validador', () => {
  /**
   * POR QUÉ ESTE TEST: la zona de subida anunciaba "PNG, JPG o PDF" escrito a
   * mano mientras `ARCHIVO.formatos` aceptaba además SVG y AI. El sitio le
   * negaba al cliente un formato que después le aceptaba igual. Ahora el texto
   * se deriva de la lista, y esto lo mantiene atado.
   */
  it('nombra TODOS los formatos que el validador acepta', () => {
    const texto = formatosLegibles();
    for (const f of ARCHIVO.formatos) {
      if (f === 'jpeg') continue; // se acepta, pero se lista como JPG
      expect(texto, `falta ${f} en "${texto}"`).toContain(f.toUpperCase());
    }
  });

  it('no nombra ningún formato que el validador rechace', () => {
    const aceptados = ARCHIVO.formatos.map((f) => f.toUpperCase());
    for (const nombre of formatosLegibles().split(/,\s*|\s+o\s+/)) {
      expect(aceptados, `${nombre} no está en ARCHIVO.formatos`).toContain(nombre);
    }
  });

  it('no lista JPEG aparte de JPG (es la misma extensión)', () => {
    expect(formatosLegibles()).not.toContain('JPEG');
    expect(ARCHIVO.formatos).toContain('jpeg'); // pero se sigue aceptando
  });

  it('respeta una lista restringida (ej. las fotos Polaroid: sin PDF ni vectoriales)', () => {
    expect(formatosLegibles(['png', 'jpg', 'jpeg'])).toBe('PNG o JPG');
  });

  it('arma la enumeración en castellano, con "o" antes del último', () => {
    expect(formatosLegibles(['png', 'jpg', 'pdf'])).toBe('PNG, JPG o PDF');
    expect(formatosLegibles(['png'])).toBe('PNG');
  });
});
