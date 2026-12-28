/**
 * La silueta de una calco, leída de la transparencia de su imagen. La usan el
 * doblez (dónde está la punta) y la línea de corte del simulador.
 *
 * Se mira en una copia chica: para saber dónde termina una calco alcanzan 72 px
 * y se resuelve en un milisegundo.
 */
const LADO = 72;
const cache = new Map();

/**
 * `{ lado, datos }` con el alfa (0-255) de la imagen encajada en un cuadrado
 * (`object-contain`), o null si el navegador no deja leerla.
 */
export function leerAlfa(img, lado = LADO) {
  const clave = `${img.currentSrc || img.src || ''}@${lado}`;
  if (img.src && cache.has(clave)) return cache.get(clave);
  let r = null;
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return null;
    const c = document.createElement('canvas');
    c.width = lado;
    c.height = lado;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const k = Math.min(lado / w, lado / h);
    ctx.drawImage(img, (lado - w * k) / 2, (lado - h * k) / 2, w * k, h * k);
    const px = ctx.getImageData(0, 0, lado, lado).data;
    const datos = new Uint8Array(lado * lado);
    for (let i = 0; i < datos.length; i++) datos[i] = px[i * 4 + 3];
    r = { lado, datos };
  } catch {
    r = null; // imagen de otro origen o sin canvas
  }
  if (cache.size > 200) cache.clear();
  if (img.src) cache.set(clave, r);
  return r;
}

export const _limpiarAlfa = () => cache.clear();
