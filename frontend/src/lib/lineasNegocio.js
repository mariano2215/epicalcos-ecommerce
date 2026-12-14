import { MINIMO_CALCOS } from '../config/pricing.js';
import {
  MATERIAL_POR_DEFECTO,
  MATERIAL_HOLOGRAFICO_ID,
  RECARGO_HOLOGRAFICO,
  CORTE_NEGOCIO,
  getMaterial,
  getTamano,
  getCorte
} from '../config/personalizados.js';

/** Tamaño de las calcos de /negocio: el de los logos, como siempre. */
export const TAMANO_NEGOCIO = '6cm';

/** Las cantidades que ofrece /negocio (spec 047): los packs de marca de la escalera. */
export const CANTIDADES_NEGOCIO = [50, 100, 250];

/**
 * La línea de carrito de /negocio: N calcos de 6 cm con el logo del cliente,
 * en vinilo común o tornasoladas.
 *
 * Desde la spec 047 es una línea `custom:` como las del configurador de
 * /personalizados —`custom:6cm:silueta:{material}:{ts}`—, con la cantidad que
 * eligió el cliente (50 / 100 / 250 u otra desde 10). El precio lo pone la
 * escalera con el carrito entero. Hasta la 047 era una línea `negocio:{ts}` a
 * precio fijo por 100, más un recargo `fixed:material-holografico:{ts}` si iba
 * tornasolada: dos líneas atadas por el `ts`, que el servidor rechazaba si
 * llegaba una sin la otra.
 *
 * El nombre del negocio viaja en `meta.business`: `resumenPedido.js` lo pone
 * al frente del renglón del pedido, que es lo que lee el taller.
 *
 * El tornasolado necesita 100 calcos en el PEDIDO (no en esta línea): eso lo
 * frena el formulario con el total del carrito, y el servidor lo revalida.
 *
 * @returns {object|null} la línea, o `null` si la cantidad no es válida
 */
export function lineaNegocio({ business, archivos = [], tornasolado = false, cantidad = 100, ts = Date.now(), imagen = null }) {
  const n = Math.floor(Number(cantidad) || 0);
  if (n < 1) return null;
  const nombre = String(business || '').trim();
  const material = getMaterial(tornasolado ? MATERIAL_HOLOGRAFICO_ID : MATERIAL_POR_DEFECTO);
  const tam = getTamano(TAMANO_NEGOCIO);
  const corte = getCorte(CORTE_NEGOCIO);
  return {
    id: `custom:${tam.id}:${corte.id}:${material.id}:${ts}`,
    name: `Negocio · ${nombre} · ${tam.label}${tornasolado ? ' · Tornasolado' : ''}`,
    categoryLabel: 'Negocio',
    image: imagen,
    quantity: n,
    meta: {
      tipo: 'calcos',
      business: nombre,
      tamano: tam.id,
      tamanoLabel: tam.label,
      corte: corte.id,
      corteLabel: corte.label,
      material: material.id,
      materialLabel: material.label,
      cantidad: n,
      instrucciones: null,
      archivos: archivos.length ? archivos : []
    }
  };
}

/** Lo que el formulario necesita saber antes de dejar agregar (los mismos límites que el servidor). */
export function validarNegocio({ cantidad, tornasolado, calcosEnCarrito = 0 }) {
  const n = Math.floor(Number(cantidad) || 0);
  if (n < 1) return { ok: false, motivo: 'cantidad' };
  const pedido = n + Math.max(0, Math.floor(Number(calcosEnCarrito) || 0));
  if (tornasolado && pedido < RECARGO_HOLOGRAFICO.minimo) {
    return { ok: false, motivo: 'tornasolado', faltan: RECARGO_HOLOGRAFICO.minimo - pedido };
  }
  return { ok: true, faltanMinimo: Math.max(0, MINIMO_CALCOS - pedido) };
}
