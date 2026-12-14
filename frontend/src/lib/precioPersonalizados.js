/**
 * Precio de una tanda del configurador de /personalizados. Función PURA (sin React).
 *
 * Una "tanda" son los diseños que el cliente tiene cargados en el configurador,
 * todos del mismo tamaño: `unidades` = diseños × copias de cada uno.
 *
 * DESDE LA SPEC 047 el precio sale de la escalera de packs con el carrito
 * ENTERO: las calcos que ya están en el carrito + las de la tanda. Es la misma
 * cuenta que hace el CartContext al sumarlas (y el servidor al cobrarlas), así
 * que lo que el configurador muestra es lo que el carrito va a decir.
 *
 * Calcos sorpresa: si el pedido cae en el tope de un pack (ej. 20 calcos ya
 * cuestan lo mismo que 25), el carrito cobra el pack y suma las que faltan de
 * regalo. El total de la tanda las incluye (`relleno`), así el botón dice lo
 * mismo que va a decir el carrito.
 *
 * Se fue todo lo que era propio del configurador: el 3x2 de la tanda sola
 * (apagado desde el 1/10/2026), el tope a la Promo Negocio ("si 38 copias ya
 * cuestan lo que 100, llevate 100") y el pack holográfico de 100 a precio fijo.
 * La escalera ya hace las dos primeras cosas, y el tornasolado pasó a ser un
 * recargo por calco desde 100 calcos en el pedido (P-8).
 *
 * El "ahorrás" se mide contra el Pack Inicial ($1.690 c/u, P-5 = B): es un
 * precio que se puede comprar, no un precio de lista inventado.
 */
import { getTamano, tamanoPermitido, RECARGO_HOLOGRAFICO, MATERIAL_HOLOGRAFICO_ID } from '../config/personalizados.js';
import { ESCALERA, MINIMO_CALCOS, cotizarCalcos, proximoEscalon, ahorroVsInicial } from '../config/pricing.js';

const enteroPositivo = (n) => Math.max(1, Math.floor(Number(n) || 1));
const enteroNoNegativo = (n) => Math.max(0, Math.floor(Number(n) || 0));

/**
 * @param {{ tamano?: string|null, unidades?: number, calcosEnCarrito?: number, material?: string|null }} args
 * @returns {{ configuracionCompleta: boolean, unidades: number, unitarioLista: number,
 *   unitario: number, totalLista: number, total: number, ahorro: number, ahorroPct: number,
 *   recargo: number, relleno: number, escalon: object, calcosPedido: number,
 *   faltanMinimo: number, faltanTornasolado: number, proximo: object|null,
 *   beneficio: 'escalera'|null }}
 */
export function cotizarTanda({ tamano, unidades = 1, calcosEnCarrito = 0, material = null } = {}) {
  const n = enteroPositivo(unidades);
  const enCarrito = enteroNoNegativo(calcosEnCarrito);
  const calcosPedido = enCarrito + n;
  const cot = cotizarCalcos(calcosPedido);
  const esHolografico = material === MATERIAL_HOLOGRAFICO_ID;
  const t = tamanoPermitido(tamano, material) ? getTamano(tamano) : null;
  // Con menos de 100 calcos en el pedido, el tornasolado no se puede pedir.
  const faltanTornasolado = esHolografico ? Math.max(0, RECARGO_HOLOGRAFICO.minimo - cot.cobradas) : 0;
  const recargo = esHolografico ? RECARGO_HOLOGRAFICO.porCalco : 0;

  const base = {
    configuracionCompleta: false,
    unidades: n,
    unitarioLista: 0,
    unitario: 0,
    totalLista: 0,
    total: 0,
    ahorro: 0,
    ahorroPct: 0,
    recargo: 0,
    relleno: cot.relleno,
    escalon: cot.escalon,
    calcosPedido,
    faltanMinimo: Math.max(0, MINIMO_CALCOS - calcosPedido),
    faltanTornasolado,
    proximo: proximoEscalon(calcosPedido),
    beneficio: null
  };
  if (!t) return base;

  const unitarioLista = ESCALERA[0].unitario + recargo;
  const unitario = cot.unitario + recargo;
  const totalLista = unitarioLista * n;
  // Las sorpresa van sin recargo: son del catálogo, no tornasoladas.
  const total = unitario * n + cot.unitario * cot.relleno;
  const ahorro = (ESCALERA[0].unitario - cot.unitario) * n;
  return {
    ...base,
    configuracionCompleta: faltanTornasolado === 0,
    unitarioLista,
    unitario,
    totalLista,
    total,
    ahorro,
    ahorroPct: ahorro > 0 ? ahorroVsInicial(cot.unitario) : 0,
    recargo,
    beneficio: ahorro > 0 ? 'escalera' : null
  };
}

/**
 * La tanda con N diseños × copias. Conserva los campos que leían los
 * componentes antes de la spec 047 (`esNegocio`, `packsNegocio`, `sueltas`…),
 * siempre en su valor neutro: ya no hay Promo Negocio ni pack holográfico.
 */
export function precioEfectivoTanda({ tamano, copias = 1, disenos = 1, calcosEnCarrito = 0, material = null } = {}) {
  const c = cotizarTanda({
    tamano,
    unidades: enteroPositivo(disenos) * enteroPositivo(copias),
    calcosEnCarrito,
    material
  });
  return {
    ...c,
    esNegocio: false,
    esHolografico: material === MATERIAL_HOLOGRAFICO_ID,
    packsNegocio: 0,
    sueltas: 0,
    unitarioSueltas: 0
  };
}
