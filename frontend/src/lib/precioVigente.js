/**
 * Precio de LISTA vigente de una línea del carrito, recalculado desde su id
 * (spec 027). Función PURA, sin React.
 *
 * POR QUÉ EXISTE: cada línea guarda su `basePrice` en localStorage
 * (`epicalcos.cart.v2`) y nada lo refrescaba. El día que suben los precios, un
 * carrito armado el día anterior manda el precio viejo, el servidor espera el
 * nuevo y rechaza el checkout con `price_mismatch`: la persona no puede
 * comprar, y "recargá la página" no lo arregla porque el precio viejo sigue
 * guardado. El CartContext pasa cada línea por acá al hidratar.
 *
 * DESDE LA SPEC 047 las líneas de calcos (sticker, custom, packs, negocio,
 * volumen, relleno) no tienen precio propio: lo pone la escalera según el
 * carrito ENTERO, en `derived` del CartContext, en cada render. Acá quedan con
 * el del Pack Inicial como referencia — nunca es lo que se cobra. Lo que sí
 * tiene precio propio son los productos fijos y los digitales.
 *
 * Si el id no se reconoce, devuelve el `basePrice` guardado: mejor no tocar lo
 * que no se entiende que inventarle un precio.
 */
import {
  ESCALERA,
  TAMANOS_ESCALERA,
  TATUAJES,
  IMPRIMIBLES,
  calcosPorUnidad,
  tamanoDeLinea,
  precioCalcoLinea,
  precioPolaroidLista
} from '../config/pricing.js';

/** @returns {number} el precio de lista vigente, o el `basePrice` guardado si el id no se reconoce */
export function precioBaseVigente(line) {
  const guardado = line?.basePrice;
  const id = String(line?.id ?? '');
  const parts = id.split(':');

  if (calcosPorUnidad(id) > 0) {
    // Un tamaño que ya no existe (9 cm) lo saca `purgarLineasRetiradas`.
    if (!TAMANOS_ESCALERA.includes(tamanoDeLinea(id))) return guardado;
    return precioCalcoLinea(id, ESCALERA[0].unitario);
  }

  switch (parts[0]) {
    case 'fixed':
      if (parts[1] === TATUAJES.id) return TATUAJES.price;
      return precioPolaroidLista(parts[1]) ?? guardado;
    case 'digital':
      return IMPRIMIBLES.find((p) => p.id === parts[1])?.price ?? guardado;
    default:
      return guardado;
  }
}

/** La línea con su `basePrice` al día (la misma línea si no cambió). */
export function conPrecioVigente(line) {
  const base = precioBaseVigente(line);
  return base === line?.basePrice ? line : { ...line, basePrice: base };
}
