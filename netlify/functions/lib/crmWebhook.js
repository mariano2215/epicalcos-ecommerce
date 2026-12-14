/**
 * Adaptador de integración con el CRM (app.epicalcos.com).
 *
 * DESACTIVADO POR DEFECTO: si CRM_WEBHOOK_URL o CRM_WEBHOOK_SECRET no están
 * seteadas, notifyCrm() es un no-op. Nunca lanza y nunca bloquea el checkout
 * (timeout corto). Rollback: borrar las dos env vars.
 *
 * Variables de entorno:
 *   CRM_WEBHOOK_URL     ej: https://app.epicalcos.com/api/webhooks/website-order
 *   CRM_WEBHOOK_SECRET  el MISMO valor que EPICALCOS_WEBHOOK_SECRET en el site del CRM
 *
 * Protocolo (ver docs/website-integration.md en el repo del CRM):
 *   firma HMAC-SHA256 hex de `${timestamp}.${body}` + idempotency key.
 */
import { createHmac, randomUUID } from 'node:crypto';
import { packTexto } from './notify.js';

const TIMEOUT_MS = 3000;

/**
 * Envía un evento de pedido al CRM. `event` es 'order.created', 'order.paid'
 * u 'order.rejected'. `order` sigue el payload de referencia del CRM
 * (importes en PESOS). Nunca lanza: devuelve { sent, status?, error? }.
 */
export async function notifyCrm(event, order) {
  if (!order) return { sent: false, error: 'no_order' };
  return sendCrmEvent(
    event,
    { order },
    `${event}:${order.externalId}:${order.paymentId || randomUUID()}`,
  );
}

/**
 * Envía un lead de newsletter al CRM (evento 'lead.created').
 * `lead` = { email, name?, context? }. El CRM dedupea por email: si el
 * cliente ya existe solo registra la actividad. Nunca lanza.
 */
export async function notifyCrmLead(lead) {
  if (!lead?.email) return { sent: false, error: 'no_email' };
  return sendCrmEvent('lead.created', { lead }, `lead.created:${lead.email}:${randomUUID()}`);
}

async function sendCrmEvent(event, payload, idempotencyKey) {
  const url = process.env.CRM_WEBHOOK_URL;
  const secret = process.env.CRM_WEBHOOK_SECRET;
  if (!url || !secret) return { sent: false, error: 'not_configured' };

  try {
    const body = JSON.stringify({
      event,
      occurredAt: new Date().toISOString(),
      ...payload,
    });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-EPICALCOS-Signature': signature,
        'X-EPICALCOS-Timestamp': timestamp,
        'X-EPICALCOS-Event': event,
        // El reintento del mismo evento sobre el mismo pedido no duplica nada.
        'X-EPICALCOS-Idempotency-Key': idempotencyKey,
      },
      body,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      console.warn('[crm-webhook] respuesta no OK:', res.status);
      return { sent: false, status: res.status };
    }
    return { sent: true, status: res.status };
  } catch (err) {
    console.warn('[crm-webhook] no se pudo notificar al CRM (se continúa):', err.message);
    return { sent: false, error: err.message };
  }
}

/** Arma el payload de pedido del CRM desde el pedido guardado en Blobs. */
export function buildCrmOrder(stored, extra = {}) {
  if (!stored) return null;
  const items = (stored.items || []).filter((i) => i.id !== 'shipping');
  return {
    externalId: stored.orderId,
    source: 'website',
    currency: 'ARS',
    subtotal: stored.itemsTotal ?? 0,
    discount: 0,
    shipping: stored.shipping?.cost ?? 0,
    total: stored.total ?? 0,
    paymentStatus: 'pending',
    deliveryMethod: stored.shipping?.methodValue || stored.shipping?.method || null,
    customer: {
      name: stored.payer?.name || 'Cliente web',
      email: stored.payer?.email || null,
      phone: stored.payer?.phone || null,
      address: stored.payer?.address || null,
      city: stored.shipping?.city || null,
      province: stored.shipping?.province || null,
      zipCode: stored.shipping?.zipCode || null,
    },
    items: items.map((i) => ({
      name: i.title || 'Producto',
      quantity: i.quantity || 1,
      unitPrice: i.unit_price || 0,
    })),
    // Spec 047 (RF-X3): el escalón y las calcos sorpresa, arriba de las notas.
    notes: [packTexto(items), stored.shipping?.comments].filter(Boolean).join(' || ') || null,
    metadata: { preferenceId: stored.preferenceId || null },
    ...extra,
  };
}
