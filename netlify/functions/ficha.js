/**
 * Netlify Function: GET /producto/* y /stickers/* que no existen como archivo.
 *
 * Los links viejos (`/producto/anime/20`) están en anuncios de Meta, en
 * Instagram y en Google. Acá se los manda con un 301 a la URL con nombre,
 * conservando los parámetros de campaña (spec 048, RF-U2/U3). La lógica vive en
 * lib/ficha.js.
 *
 * Por qué una function y no 6.757 líneas en `_redirects`: cada nombre corregido
 * cambiaría la tabla, y Netlify recorre las reglas de a una.
 *
 * ⚠️ NUNCA DEJA A UN CLIENTE AFUERA: ante cualquier falla devuelve index.html y
 * el SPA resuelve la ficha como antes de la spec.
 */
import { resolverFicha } from './lib/ficha.js';

/**
 * Espejo de los headers de seguridad de netlify.toml, que solo aplican a
 * archivos estáticos. Lo verifica frontend/src/lib/fichaRedirect.test.js.
 */
export const HEADERS_SEGURIDAD = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
};

const ESPERA_MS = 4000;

const responder = (statusCode, headers, body = '') => ({
  statusCode,
  headers: { ...HEADERS_SEGURIDAD, ...headers },
  body
});

export const handler = async (event) => {
  if (event.httpMethod !== 'GET' && event.httpMethod !== 'HEAD') {
    return responder(405, { Allow: 'GET, HEAD' }, 'Method Not Allowed');
  }

  // Solo se le pide al propio sitio, y solo rutas armadas con texto ya validado.
  const { origin, pathname } = new URL(event.rawUrl);
  const pedir = async (ruta) => {
    const r = await fetch(`${origin}${ruta}`, { signal: AbortSignal.timeout(ESPERA_MS) });
    if (!r.ok) throw new Error(`${ruta} → ${r.status}`);
    return r;
  };
  const shell = async (motivo) => {
    // Sin query en el log: `fbclid` y `gclid` identifican a quien hizo clic.
    console.warn(`[ficha] shell ${pathname} (${motivo})`);
    try {
      const html = await (await pedir('/index.html')).text();
      return responder(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate' }, html);
    } catch {
      return responder(302, { Location: '/', 'Cache-Control': 'no-store' });
    }
  };

  try {
    const r = await resolverFicha(pathname, async (archivo) => (await pedir(`/data/${archivo}.json`)).json());
    if (r.tipo === 'shell') return shell('falta su archivo');
    if (r.tipo === 'no-esta') return responder(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' }, 'No encontrado');
    console.log(`[ficha] 301 ${pathname} → ${r.destino}`);
    return responder(301, {
      Location: r.destino + (event.rawQuery ? `?${event.rawQuery}` : ''),
      // Una hora y no `immutable`: un nombre se puede corregir.
      'Cache-Control': 'public, max-age=3600'
    });
  } catch (err) {
    return shell(err?.message || 'error');
  }
};
