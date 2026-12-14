/**
 * Configurador de calcos personalizados — ÚNICA fuente de verdad del frontend.
 *
 * Modelo de precio (spec 047): un calco personalizado vale lo MISMO que una del
 * catálogo, y el precio sale de la escalera de packs con TODAS las calcos del
 * carrito (catálogo + personalizadas). 4 y 6 cm valen lo mismo; el 9 cm se
 * pide por WhatsApp. El pedido mínimo de la tienda es de 10 calcos en total.
 *
 * MATERIAL (enmienda 22/9/2026, spec 023 §7.9): Vinilo Blanco y DTF UV no
 * cambian el precio. Vinilo Holográfico (tornasolado) suma
 * `RECARGO_HOLOGRAFICO.porCalco` a CADA calco y solo se puede pedir con
 * `RECARGO_HOLOGRAFICO.minimo` calcos o más en el pedido (spec 047, P-8).
 * Hasta la 047 iba en packs de 100 a precio de Negocio + un recargo fijo.
 *
 * ⚠️ ESPEJO OBLIGATORIO: la escalera, el recargo y su mínimo viven en
 * `config/pricing.js` y en `netlify/functions/lib/pricing.js`. El test
 * `src/lib/precioPersonalizados.test.js` verifica el configurador contra el
 * servidor.
 */
import { SIZES, RECARGO_TORNASOLADO_POR_CALCO, TORNASOLADO_MINIMO_CALCOS } from './pricing.js';

/**
 * Tamaños: se derivan de SIZES (`config/pricing.js`) para no duplicar la lista de
 * precios. Cambiar un precio allá reajusta toda la grilla del configurador.
 * `cm` se usa para recomendar la resolución mínima del archivo.
 */
export const TAMANOS = SIZES.map((s) => ({
  id: s.id,
  label: s.label,
  cm: parseFloat(s.id),
  precio: s.price
}));

/** Cortes: especificación pura, no cambian el precio. */
export const CORTES = [
  { id: 'silueta', label: 'Silueta', descripcion: 'Cortado siguiendo el contorno del diseño.' },
  { id: 'cuadrado', label: 'Cuadrado', descripcion: 'Borde recto con margen parejo.' },
  { id: 'circulo', label: 'Círculo', descripcion: 'Recorte circular.' }
];

/**
 * Materiales (enmienda 22/9/2026, spec 023 §7.9). Vinilo Blanco y DTF UV NO
 * cambian el precio; Vinilo Holográfico suma `RECARGO_HOLOGRAFICO.porCalco` por
 * calco, desde `RECARGO_HOLOGRAFICO.minimo` calcos en el pedido (spec 047).
 *
 * Los tres ids son una allowlist que el servidor valida contra el id de la
 * línea `custom:` — un id de material que no esté acá el servidor lo rechaza.
 */
export const MATERIALES = [
  { id: 'vinilo-blanco', label: 'Vinilo Blanco', descripcion: 'El clásico. Resistente al agua y al sol.' },
  { id: 'dtf-uv', label: 'DTF UV', descripcion: 'Con relieve y terminación premium.' },
  { id: 'vinilo-holografico', label: 'Vinilo Holográfico', descripcion: 'Brillo tornasolado que cambia con la luz.' }
];

export const MATERIAL_POR_DEFECTO = 'vinilo-blanco';

/** Corte de las calcos de /negocio: un logo se corta siguiendo su forma. */
export const CORTE_NEGOCIO = 'silueta';
export const MATERIAL_HOLOGRAFICO_ID = 'vinilo-holografico';

/**
 * Recargo del Vinilo Holográfico (tornasolado). Desde la spec 047 va POR CALCO,
 * dentro de la misma línea `custom:` (el servidor lo suma por el material del
 * id), y solo con `minimo` calcos o más en el pedido.
 *
 * `id` es el de la línea fija que se usaba hasta la 047
 * (`fixed:material-holografico:{ts}`, $20.000 por pack): ya no se crea, pero el
 * CartContext lo usa para sacarla de los carritos guardados.
 */
export const RECARGO_HOLOGRAFICO = {
  id: 'material-holografico',
  porCalco: RECARGO_TORNASOLADO_POR_CALCO,
  minimo: TORNASOLADO_MINIMO_CALCOS
};

/**
 * Imagen de la línea del recargo en el carrito, el checkout y /carrito: un
 * degradé tornasolado. Sin imagen, esas tres pantallas dibujaban un `<img>`
 * roto con el nombre como texto alternativo (pasaba desde el 22/9/2026 con el
 * recargo del configurador; arreglado el 16/10/2026, spec 033). Los carritos
 * guardados antes de eso siguen sin imagen hasta que se vacían.
 */
export const IMAGEN_HOLOGRAFICO =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><defs><linearGradient id='h' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#a5f3fc'/><stop offset='.35' stop-color='#f0abfc'/><stop offset='.7' stop-color='#fde68a'/><stop offset='1' stop-color='#a7f3d0'/></linearGradient></defs><rect width='200' height='200' rx='24' fill='url(#h)'/></svg>`
  );

/**
 * Tamaños en los que se hace el holográfico (enmienda 26/9/2026). Desde la
 * spec 047 son los dos de la web; se deja la lista por si vuelve un tamaño que
 * no lo admita.
 */
export const TAMANOS_HOLOGRAFICO = ['4cm', '6cm'];

/**
 * Copias de cada diseño. El mínimo de 10 es del PEDIDO entero (spec 047), no de
 * cada diseño: 1 copia de un logo + 9 calcos del catálogo es un pedido válido.
 * Por eso arranca en 10 —lo que alcanza solo—, pero se puede bajar. El tope
 * espeja MAX_QTY_PER_LINE del backend.
 */
export const CANTIDAD = { min: 1, max: 1000, default: 10 };

/**
 * Reglas de validación del archivo (cliente).
 *
 * `maxArchivos` es un tope anti-abuso, no una regla comercial: hay clientes que
 * suben 50 fotos propias, así que el límite vive alto (100). Si se toca, ojo con
 * los links que viajan en `shipping.comments` hasta el mail/CRM: las Netlify
 * Functions recortan ese texto (ver MAX_COMMENTS en create-preference.js).
 */
const FORMATOS_CLOUDINARY = ['png', 'jpg', 'jpeg', 'pdf', 'svg', 'ai'];

/**
 * Formatos que el navegador convierte ANTES de subir (spec 023). El preset de
 * Cloudinary solo acepta `FORMATOS_CLOUDINARY` y editarlo requiere el API secret,
 * que no está en el repo ni en Netlify. Un WEBP se pasa a PNG —no a JPEG: los
 * WEBP de stickers traen transparencia, y la silueta depende del alfa.
 */
const FORMATOS_CONVERTIBLES = ['webp'];

export const ARCHIVO = {
  /**
   * Lo que acepta Cloudinary. ⚠️ Lo usan también Polaroid, Negocio y el armador
   * mayorista a través de `SubidaArchivo`: sumar acá un formato que Cloudinary
   * rechaza haría que esas páginas acepten un archivo que después no sube.
   */
  formatos: FORMATOS_CLOUDINARY,
  formatosConvertibles: FORMATOS_CONVERTIBLES,
  /**
   * Lo que acepta la zona de subida de /personalizados: lo de Cloudinary más lo
   * que se convierte en el navegador. El orden es el del texto de ayuda (JPG
   * primero: es lo que tiene casi todo el mundo en el celular).
   */
  formatosEntrada: ['jpg', 'jpeg', 'png', ...FORMATOS_CONVERTIBLES, 'pdf', 'svg', 'ai'],
  /** Formatos raster a los que se les puede medir la resolución en px. */
  formatosRaster: ['png', 'jpg', 'jpeg'],
  pesoMaximoMB: 10,
  resolucionMinimaDPI: 150,
  maxArchivos: 100,
  /** Subidas simultáneas a Cloudinary: con 50+ archivos, todas juntas se cuelgan. */
  subidasEnParalelo: 4
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Los formatos aceptados, escritos para que los lea una persona:
 * `['png','jpg','jpeg','pdf','svg','ai']` → `"PNG, JPG, PDF, SVG o AI"`.
 *
 * POR QUÉ EXISTE: el texto de ayuda de la zona de subida estaba escrito a mano
 * ("PNG, JPG o PDF") mientras el validador aceptaba seis extensiones. O sea que
 * el sitio le decía al cliente que su .svg no servía y después se lo aceptaba
 * igual. Ahora la lista SALE de `formatos`, así que agregar o sacar una
 * extensión reescribe el texto solo y no pueden desincronizarse.
 *
 * `jpeg` no se lista aparte a propósito: es la misma extensión que `jpg` y en
 * un texto de ayuda sólo agrega ruido. Se sigue aceptando.
 */
export function formatosLegibles(formatos = ARCHIVO.formatos) {
  const nombres = formatos.filter((f) => f !== 'jpeg').map((f) => f.toUpperCase());
  if (nombres.length <= 1) return nombres.join('');
  return `${nombres.slice(0, -1).join(', ')} o ${nombres[nombres.length - 1]}`;
}

/**
 * Los mismos formatos, para la zona de subida grande: `"JPG · PNG · WEBP · …"`.
 * Sale de la misma lista que `formatosLegibles` por el mismo motivo.
 */
export function formatosCortos(formatos = ARCHIVO.formatosEntrada) {
  return formatos.filter((f) => f !== 'jpeg').map((f) => f.toUpperCase()).join(' · ');
}

/** Extensión en minúscula de un nombre de archivo (`''` si no tiene). */
export const extension = (nombre) => {
  const partes = String(nombre || '').split('.');
  return partes.length > 1 ? partes.pop().toLowerCase() : '';
};

export const getTamano = (id) => TAMANOS.find((t) => t.id === id) || null;
export const getCorte = (id) => CORTES.find((c) => c.id === id) || null;
export const getMaterial = (id) => MATERIALES.find((m) => m.id === id) || null;

/** ¿Se puede pedir este tamaño en este material? El holográfico, solo 4 y 6 cm. */
export const tamanoPermitido = (tamano, material) =>
  Boolean(getTamano(tamano)) && (material !== MATERIAL_HOLOGRAFICO_ID || TAMANOS_HOLOGRAFICO.includes(tamano));

/** Cantidad saneada dentro de los límites (entero, sin mínimo comercial). */
export const clampCantidad = (n) =>
  Math.min(CANTIDAD.max, Math.max(CANTIDAD.min, Math.floor(Number(n) || CANTIDAD.min)));

/** Resolución mínima recomendada (px) para un tamaño en cm, a la DPI configurada. */
export const recomendacionPx = (cm) => Math.round((cm / 2.54) * ARCHIVO.resolucionMinimaDPI);

/** Mapa derivado para el test de paridad contra el espejo del backend (SIZE_PRICES). */
export const SIZE_PRICE_MAP = Object.fromEntries(TAMANOS.map((t) => [t.id, t.precio]));
