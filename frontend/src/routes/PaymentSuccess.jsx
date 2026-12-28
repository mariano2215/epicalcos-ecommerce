import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { trackPurchase } from '../lib/analytics.js';
import { consumePurchase } from '../lib/purchaseTracking.js';
import { registrarCompra } from '../lib/popupEstado.js';
import { CUSTOM_SPEC_STORAGE_KEY } from '../config/pricing.js';
import { contact } from '../config/site.js';
import { useSeo } from '../lib/seo.js';
import { celebrar } from '../motion/vueloDiferido.js';

/** Sustantivo plural según el contenido: solo personalizados → "diseños", solo fotos → "fotos", mezcla → "archivos". */
function designNoun(items) {
  // Los fijos con adjuntos son varios (fotos de Polaroid, diseños de tatuajes): término neutro.
  const hasFixed = items.some((it) => it.tipo === 'fixed');
  return hasFixed ? 'archivos' : 'diseños';
}

/**
 * Nombres de archivo para el mensaje de WhatsApp. Se listan hasta 8: un pedido de
 * 50 fotos generaba un link wa.me de varios KB que WhatsApp corta o rechaza.
 */
const MAX_NOMBRES_WA = 8;
function listaArchivos(files) {
  const nombres = files.map((f) => f.nombre);
  if (nombres.length <= MAX_NOMBRES_WA) return nombres.join(', ');
  return `${nombres.length} archivos — ${nombres.slice(0, MAX_NOMBRES_WA).join(', ')} y ${
    nombres.length - MAX_NOMBRES_WA
  } más`;
}

/** Arma el mensaje de WhatsApp pre-cargado con la spec de los personalizados y/o las fotos. */
function buildWhatsappMessage(spec, orderId) {
  const nombre = (spec.nombre || '').trim();
  const ref = orderId && orderId !== 'unknown' ? ` ${orderId}` : '';
  const noun = designNoun(spec.items);
  const lines = [nombre ? `Hola! Soy ${nombre}, pedido${ref}.` : `Hola! Te escribo por mi pedido${ref}.`];
  let algunoSubido = false;
  spec.items.forEach((it, i) => {
    const files = it.archivos || [];
    if (files.some((f) => f.subido)) algunoSubido = true;
    if (it.tipo === 'fixed') {
      lines.push(`— ${it.nombre}:`);
      lines.push(`• Cantidad: ${it.cantidad}`);
      if (files.length) lines.push(`• Archivos: ${listaArchivos(files)}`);
      return;
    }
    lines.push(spec.items.length > 1 ? `— Calco ${i + 1}:` : 'Configuración:');
    if (it.material) lines.push(`• Material: ${it.material}`);
    lines.push(`• Tamaño: ${it.tamano}`);
    lines.push(`• Corte: ${it.corte}`);
    lines.push(`• Cantidad: ${it.cantidad}`);
    if (files.length) lines.push(`• Diseños: ${listaArchivos(files)}`);
    if (it.instrucciones) lines.push(`• Notas: ${it.instrucciones}`);
  });
  lines.push(algunoSubido ? `Ya subí mis ${noun} con el pedido. 🎨` : `Te adjunto mis ${noun}. 🎨`);
  return encodeURIComponent(lines.join('\n'));
}

export default function PaymentSuccess() {
  const { clear } = useCart();
  const tarjeta = useRef(null);
  const [params] = useSearchParams();
  const orderId = params.get('external_reference') || params.get('preference_id') || 'unknown';
  const [customSpec, setCustomSpec] = useState(null);
  // ¿La compra incluyó archivos imprimibles? Se detecta por el prefijo del id
  // (`digital:`), el mismo criterio que usa el servidor: el pedido guardado no
  // lleva el `type` de la línea, pero sí el id.
  const [tieneDigital, setTieneDigital] = useState(false);

  useSeo({ title: 'Pago recibido', description: 'Tu pago fue aprobado. Gracias por comprar en EPICALCOS.' });

  useEffect(() => {
    // El pedido con los precios REALES lo dejó el checkout en sessionStorage
    // (ver lib/purchaseTracking.js). Antes se usaba el `subtotal` del carrito,
    // que es precio de LISTA: con cupón o 3x2 el value iba inflado y el envío
    // nunca se reportaba. `consumePurchase` lee y borra, así un refresh de esta
    // pantalla no dispara el evento dos veces.
    // Compró: el popup de bienvenida no vuelve a abrirse solo (spec 026). El
    // 10% que ya tenga activo NO se toca: sigue valiendo (P-3).
    registrarCompra();
    const paid = consumePurchase();
    // Se festeja UNA vez y solo un pago confirmado (spec 050): el pedido que dejó
    // el checkout —que se lee y se borra— y el "approved" con el que vuelve
    // Mercado Pago. Abrir la URL a mano o refrescar no festeja nada.
    if (paid && [params.get('status'), params.get('collection_status')].includes('approved')) {
      setTimeout(() => celebrar(tarjeta.current), 350);
    }
    if (paid) {
      setTieneDigital(paid.items.some((i) => String(i.id).startsWith('digital:')));
      trackPurchase({
        // El external_reference de la URL manda: es el id que usa la API de
        // conversiones para deduplicar contra este mismo evento.
        orderId: orderId !== 'unknown' ? orderId : paid.orderId,
        items: paid.items,
        total: paid.total,
        shipping: paid.shippingCost,
        coupon: paid.coupon,
        paymentMethod: paid.paymentMethod
      });
    }
    // Recuperamos la spec de los personalizados (sobrevive al redirect de MP) para el CTA de WhatsApp.
    try {
      const raw = sessionStorage.getItem(CUSTOM_SPEC_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.items?.length) setCustomSpec(parsed);
      }
    } catch {
      /* ignore */
    }
    clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const waHref = customSpec
    ? `${contact.whatsappUrl}?text=${buildWhatsappMessage(customSpec, orderId)}`
    : null;
  const specNoun = customSpec ? designNoun(customSpec.items) : 'diseños';

  return (
    <div className="hero-gradient min-h-screen grid place-items-center">
      <div className="container-app py-20">
        <div ref={tarjeta} className="card-glass p-10 max-w-xl mx-auto text-center">
          <div className="text-6xl mb-4">🎉</div>
          <h1 className="font-display font-extrabold text-3xl md:text-4xl">Pago recibido</h1>

          {/* Archivos imprimibles: lo único que tiene que hacer ahora es ir a
              su casilla. Va arriba de todo, y convive con el CTA de WhatsApp de
              los personalizados si el pedido tenía las dos cosas. */}
          {tieneDigital && (
            <div className="mt-5 rounded-xl p-4 border border-emerald-400/30 bg-emerald-400/10 text-left text-sm text-white/80">
              📩 <strong className="text-white">Revisá tu mail:</strong> ahí te mandamos tus archivos
              imprimibles. Si no lo ves, fijate en spam o promociones — y si no está, escribinos por{' '}
              <a href={contact.whatsappUrl} target="_blank" rel="noreferrer" className="text-brand-fuchsia font-semibold">
                WhatsApp
              </a>{' '}
              con tu número de pedido y te lo reenviamos.
            </div>
          )}

          {customSpec ? (
            <>
              <p className="text-white/70 mt-3">
                ¡Gracias! Ya registramos tu pedido. Para arrancar, <strong>mandanos tus {specNoun} por WhatsApp</strong> con
                un toque — el mensaje ya lleva toda tu configuración cargada.
              </p>
              <div className="mt-6 rounded-xl p-4 border border-white/10 bg-white/5 text-left text-sm">
                <div className="font-semibold text-white mb-2">Tu configuración</div>
                <ul className="space-y-2">
                  {customSpec.items.map((it, i) => (
                    <li key={i} className="text-white/70">
                      {it.tipo === 'fixed' ? (
                        <>
                          {it.nombre} · <strong>x{it.cantidad}</strong>
                          {it.archivos?.length > 0 && (
                            <span className="text-white/40"> · {it.archivos.length} foto{it.archivos.length > 1 ? 's' : ''}</span>
                          )}
                        </>
                      ) : (
                        <>
                          {[it.material, it.tamano, `corte ${it.corte}`].filter(Boolean).join(' · ')} · <strong>x{it.cantidad}</strong>
                          {it.archivos?.length > 0 && (
                            <span className="text-white/40"> · {it.archivos.length} diseño{it.archivos.length > 1 ? 's' : ''}</span>
                          )}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
                <a href={waHref} target="_blank" rel="noreferrer" className="btn-primary">
                  📎 Enviar mis {specNoun} por WhatsApp
                </a>
                <Link to="/" className="btn-secondary">Volver al inicio</Link>
              </div>
              <p className="text-white/40 text-xs mt-4">
                Revisamos tu archivo y lo producimos con el tamaño y el corte que elegiste. Si algo no da, te
                escribimos por WhatsApp.
              </p>
            </>
          ) : (
            <>
              <p className="text-white/70 mt-3">
                Gracias por comprar en EPICALCOS. Ya recibimos tu pedido y te vamos a contactar por WhatsApp para
                coordinar producción y entrega.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
                <Link to="/" className="btn-secondary">Volver al inicio</Link>
                <Link to="/productos" className="btn-primary">Ver más productos</Link>
              </div>
            </>
          )}

          {orderId !== 'unknown' && (
            <p className="text-white/40 text-xs mt-5 font-mono">N° de pedido: {orderId}</p>
          )}
        </div>
      </div>
    </div>
  );
}
