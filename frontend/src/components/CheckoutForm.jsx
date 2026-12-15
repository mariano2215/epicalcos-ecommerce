import { useState, useEffect } from 'react';
import { leerMailRegalo } from '../lib/popupEstado.js';
import {
  shippingMethods,
  shipping as shippingCfg,
  provinces,
  shippingZone,
  shippingMethodLabel,
  contact
} from '../config/site.js';
import { TRANSFER_PCT, TRANSFER_MIN_SUBTOTAL, MINIMO_CALCOS } from '../config/pricing.js';
import { formatPrice } from '../lib/formato.js';
import { trackMinimoBloqueado } from '../lib/analytics.js';
import AvisoNavidad from './AvisoNavidad.jsx';
import { zonaNavidad } from '../lib/navidad.js';

const paymentMethods = [
  { value: 'mercadopago', label: 'Mercado Pago', icon: '💳', blurb: 'Tarjetas, dinero en cuenta, Rapipago o Pago Fácil.' },
  // Con su condición (spec 047, P-3 = A): nunca "10% off" a secas.
  { value: 'transferencia', label: 'Transferencia bancaria', icon: '🏦', blurb: `${TRANSFER_PCT}% OFF desde ${formatPrice(TRANSFER_MIN_SUBTOTAL)}.` }
];

const initial = {
  name: '',
  email: '',
  phone: '',
  address: '',
  city: 'Rosario',
  province: 'Santa Fe',
  zipCode: '',
  shippingMethod: 'envio',
  paymentMethod: 'mercadopago',
  comments: ''
};

/**
 * `digitalOnly` = el pedido son solo archivos imprimibles: no hay entrega, así
 * que no se pide (ni se valida) ninguna dirección. El mail deja de ser un dato
 * de contacto y pasa a ser el lugar donde se entrega el producto.
 */
function validate(form, digitalOnly = false) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Ingresá tu nombre';
  if (!/^\S+@\S+\.\S+$/.test(form.email)) errors.email = 'Email inválido';
  if (!form.phone.trim() || form.phone.replace(/\D/g, '').length < 8) errors.phone = 'Teléfono incompleto';
  const needsAddress = !digitalOnly && form.shippingMethod !== 'retiro';
  if (needsAddress) {
    if (!form.address.trim()) errors.address = 'Dirección requerida';
    if (!form.city.trim()) errors.city = 'Ciudad requerida';
    if (!form.zipCode.trim()) errors.zipCode = 'Código postal requerido';
  }
  return errors;
}

/**
 * `percentBlocked` = hay un cupón que anula todo (bundle o exclusivo) aplicado,
 * que NO se acumula con el % por transferencia: con eso en true no se promete
 * ningún % acá adentro.
 *
 * `digitalOnly` = el pedido son solo archivos imprimibles. Desaparece toda la
 * sección de entrega (método, dirección, ciudad, CP y plazos): no hay nada que
 * despachar y pedir una dirección para mandar un mail es fricción pura. El
 * método que viaja al backend pasa a ser 'digital' (ver `isDigitalOnly` en
 * netlify/functions/lib/pricing.js, que además lo re-decide del lado del server).
 *
 * `faltaTransferencia` = cuánto falta para el % por transferencia (0 si ya
 * corre). `bloqueadoPorMinimo` / `faltanMinimo` (spec 047): debajo de las 10
 * calcos el botón se deshabilita y dice por qué, SIN tocar lo tipeado.
 */
export default function CheckoutForm({ onSubmit, onShippingChange, onPaymentMethodChange, onEmailValid, submitting, errorMsg, percentBlocked = false, faltaTransferencia = 0, bloqueadoPorMinimo = false, faltanMinimo = 0, digitalOnly = false, pedidoVolumen = false }) {
  // Con el mail del popup de EPICYBER: comprar con otro es la forma más fácil de
  // quedarse sin el regalo (spec 037, RF-9).
  const [form, setForm] = useState(() => ({ ...initial, email: leerMailRegalo() }));

  // `minimo_bloqueado` desde el checkout: acá no está ProgresoPack, que es el
  // que lo manda en el carrito y el drawer. Una vez por sesión y origen.
  useEffect(() => {
    if (!bloqueadoPorMinimo) return;
    try {
      trackMinimoBloqueado({ calcos: MINIMO_CALCOS - faltanMinimo, faltan: faltanMinimo, origen: 'checkout' });
    } catch {
      /* el tracking nunca rompe la compra */
    }
  }, [bloqueadoPorMinimo, faltanMinimo]);
  const [errors, setErrors] = useState({});
  const shippingMethod = digitalOnly ? 'digital' : form.shippingMethod;

  // Notificar al parent método + destino (ciudad/provincia) para recalcular el envío automático.
  useEffect(() => {
    onShippingChange?.({ method: shippingMethod, city: form.city, province: form.province });
  }, [shippingMethod, form.city, form.province, onShippingChange]);

  // Notificar al parent el medio de pago elegido para recalcular el total (% off por transferencia).
  useEffect(() => {
    onPaymentMethodChange?.(form.paymentMethod);
  }, [form.paymentMethod, onPaymentMethodChange]);

  const change = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const errs = validate(form, digitalOnly);
    setErrors(errs);
    if (Object.keys(errs).length === 0) {
      const methodLabel = shippingMethodLabel(shippingMethod, form.city, form.province);
      onSubmit({
        payer: {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          // Sin entrega no hay dirección: mandar la que quedó tipeada en el
          // estado ensuciaría el mail y el CRM con un domicilio que no se usa.
          address: digitalOnly ? '' : form.address.trim()
        },
        shipping: {
          methodValue: shippingMethod,
          method: methodLabel,
          city: digitalOnly ? '' : form.city.trim(),
          province: digitalOnly ? '' : form.province.trim(),
          zipCode: digitalOnly ? '' : form.zipCode.trim(),
          comments: form.comments.trim() || undefined
        },
        paymentMethod: form.paymentMethod
      });
    }
  };

  const needsAddress = !digitalOnly && form.shippingMethod !== 'retiro';
  const zone = shippingZone(form.city, form.province);
  const isTransfer = form.paymentMethod === 'transferencia';

  return (
    <form onSubmit={submit} className="card-glass p-6 md:p-8 space-y-5">
      <h3 className="font-display font-extrabold text-xl">Datos del comprador</h3>

      {/* `autoComplete` + `inputMode` + `type` en todos los campos: el formulario
          no tenía ninguno, así que en mobile había que tipear nombre, mail,
          teléfono y dirección a mano, con el teclado equivocado. Es la fricción
          más barata de sacar de todo el checkout. */}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm text-white/70 mb-1.5 block">Nombre y Apellido *</span>
          <input
            type="text"
            value={form.name}
            onChange={change('name')}
            placeholder="Juan Pérez"
            autoComplete="name"
            className="input-dark"
          />
          {errors.name && <span className="text-xs text-brand-pink mt-1 block">{errors.name}</span>}
        </label>
        <label className="block">
          <span className="text-sm text-white/70 mb-1.5 block">Email *</span>
          <input
            type="email"
            value={form.email}
            onChange={change('email')}
            // Al salir del campo con un mail válido se registra el carrito para
            // el recordatorio de abandono. En blur y no en cada tecla: mientras
            // tipea, "juan@g" es un mail distinto en cada pulsación.
            onBlur={(e) => {
              const email = e.target.value.trim();
              if (/^\S+@\S+\.\S+$/.test(email)) onEmailValid?.(email, form.name.trim());
            }}
            placeholder="tu@email.com"
            autoComplete="email"
            inputMode="email"
            className="input-dark"
          />
          {errors.email && <span className="text-xs text-brand-pink mt-1 block">{errors.email}</span>}
        </label>
        <label className="block sm:col-span-2">
          <span className="text-sm text-white/70 mb-1.5 block">Teléfono de contacto (WhatsApp) *</span>
          <input
            type="tel"
            value={form.phone}
            onChange={change('phone')}
            placeholder="341 000 0000"
            autoComplete="tel"
            inputMode="tel"
            className="input-dark"
          />
          {errors.phone && <span className="text-xs text-brand-pink mt-1 block">{errors.phone}</span>}
        </label>
      </div>

      <h3 className="font-display font-extrabold text-xl pt-2">Entrega</h3>

      {digitalOnly ? (
        <div className="rounded-xl p-4 text-sm border border-emerald-400/30 bg-emerald-400/10 text-white/80">
          📩 Tu pedido son <strong className="text-white">archivos digitales</strong>: te los mandamos
          al mail que pusiste arriba. No hay envío ni costo de envío.
          <span className="block mt-1 text-white/60">
            Revisá que el mail esté bien escrito — es a donde te llega la descarga.
          </span>
        </div>
      ) : (
        <label className="block">
          <span className="text-sm text-white/70 mb-1.5 block">Método de entrega</span>
          <select value={form.shippingMethod} onChange={change('shippingMethod')} className="input-dark">
            {shippingMethods.map((s) => (
              <option key={s.value} value={s.value} className="bg-bg-deep">{s.label}</option>
            ))}
          </select>
        </label>
      )}

      {!digitalOnly && form.shippingMethod === 'retiro' && (
        <div className="rounded-xl p-3 text-sm border border-brand-pink/40 bg-brand-pink/10 text-white/80">
          📍 El retiro es en la zona de <strong className="text-white">{shippingCfg.pickupZone}</strong>.
          Si no podés acercarte hasta ahí, elegí una opción de envío.
          <span className="block mt-1 text-white/60">{shippingCfg.pickupLabel}. Te contactamos al teléfono que dejes acá.</span>
          <AvisoNavidad zona="retiro" volumen={pedidoVolumen} className="mt-1.5" />
        </div>
      )}

      {needsAddress && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm text-white/70 mb-1.5 block">Dirección *</span>
              <input
                type="text"
                value={form.address}
                onChange={change('address')}
                placeholder="Calle 1234, depto 2B"
                autoComplete="street-address"
                className="input-dark"
              />
              {errors.address && <span className="text-xs text-brand-pink mt-1 block">{errors.address}</span>}
            </label>
            <label className="block">
              <span className="text-sm text-white/70 mb-1.5 block">Ciudad *</span>
              <input
                type="text"
                value={form.city}
                onChange={change('city')}
                autoComplete="address-level2"
                className="input-dark"
              />
              {errors.city && <span className="text-xs text-brand-pink mt-1 block">{errors.city}</span>}
            </label>
            <label className="block">
              <span className="text-sm text-white/70 mb-1.5 block">Provincia *</span>
              <select value={form.province} onChange={change('province')} autoComplete="address-level1" className="input-dark">
                {provinces.map((p) => (
                  <option key={p} value={p} className="bg-bg-deep">{p}</option>
                ))}
              </select>
              {errors.province && <span className="text-xs text-brand-pink mt-1 block">{errors.province}</span>}
            </label>
            <label className="block">
              <span className="text-sm text-white/70 mb-1.5 block">Código postal *</span>
              <input
                type="text"
                value={form.zipCode}
                onChange={change('zipCode')}
                placeholder="2000"
                autoComplete="postal-code"
                inputMode="numeric"
                className="input-dark"
              />
              {errors.zipCode && <span className="text-xs text-brand-pink mt-1 block">{errors.zipCode}</span>}
            </label>
          </div>
          <p className="text-xs text-white/50">
            📦 Calculamos el envío automáticamente según tu ciudad y provincia — lo ves en el resumen del pedido.
          </p>
          {/* Con 100 calcos o más el plazo de producción es otro (spec 031,
              RF-P3) y los totales de entrega del config —armados con el plazo
              corto— dejan de valer: se dice la producción y nada inventado. */}
          {pedidoVolumen ? (
            <p className="text-xs text-white/50">
              ⚡ Producción: <strong className="text-white/70">{shippingCfg.produccionVolumen}</strong> (pedidos
              de {shippingCfg.produccionVolumenDesde} calcos o más) · 🚚 después lo despachamos y te avisamos.
            </p>
          ) : (
            <p className="text-xs text-white/50">
              ⚡ Producción: <strong className="text-white/70">{shippingCfg.production}</strong> · 🚚 entrega estimada:{' '}
              <strong className="text-white/70">
                {zone === 'interior' ? shippingCfg.deliveryInterior : shippingCfg.deliveryRosario}
              </strong>
              {zone === 'interior' && ' (incluye el correo)'}
            </p>
          )}
          {/* Spec 042: la fecha de ESTA zona y ESTE tamaño de pedido. Con la
              ciudad todavía en blanco cae en interior (`shippingZone`), que es
              la fecha más temprana: nunca promete de más. */}
          <AvisoNavidad zona={zonaNavidad(zone, form.shippingMethod)} volumen={pedidoVolumen} />
        </>
      )}

      <h3 className="font-display font-extrabold text-xl pt-2">Forma de pago</h3>

      <div className="grid gap-3 sm:grid-cols-2">
        {paymentMethods.map((m) => {
          const active = form.paymentMethod === m.value;
          return (
            <button
              key={m.value}
              type="button"
              onClick={() => setForm((f) => ({ ...f, paymentMethod: m.value }))}
              className={`text-left rounded-xl p-4 border transition-colors ${
                active
                  ? 'border-brand-fuchsia bg-brand-fuchsia/10'
                  : 'border-white/10 bg-white/[0.03] hover:border-white/25'
              }`}
              aria-pressed={active}
            >
              <div className="flex items-center gap-2 font-semibold">
                <span aria-hidden>{m.icon}</span> {m.label}
              </div>
              {/* En un pedido de solo archivos, lo útil además es CUÁNDO llega
                  cada uno (MP es automático, la transferencia espera el
                  comprobante). El % por transferencia sí aplica desde la spec 027. */}
              <div className="text-xs text-white/50 mt-1">
                {digitalOnly
                  ? m.value === 'transferencia'
                    ? `${m.blurb} Te mandamos los archivos cuando recibimos el comprobante.`
                    : 'Los archivos te llegan apenas se acredita el pago.'
                  : m.blurb}
                {m.value === 'transferencia' && faltaTransferencia > 0 && (
                  <span className="block text-white/60">Te faltan {formatPrice(faltaTransferencia)}.</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {isTransfer && (
        <div className="rounded-xl p-4 border border-white/10 bg-white/5 space-y-2 text-sm">
          {/* Spec 047 (P-3 = A): el % corre desde TRANSFER_MIN_SUBTOTAL en
              productos, a precio de vidriera. Debajo, se puede pagar igual por
              transferencia: solo no hay descuento. */}
          {percentBlocked ? (
            <div className="text-white/60">Ya tenés un cupón aplicado: no se le suma el {TRANSFER_PCT}% por transferencia.</div>
          ) : faltaTransferencia > 0 ? (
            <div className="text-white/70">
              El {TRANSFER_PCT}% OFF por transferencia corre desde {formatPrice(TRANSFER_MIN_SUBTOTAL)}: te faltan{' '}
              <strong className="text-white">{formatPrice(faltaTransferencia)}</strong>.
            </div>
          ) : (
            <div className="text-emerald-400 font-semibold">🎉 Tu pedido tiene {TRANSFER_PCT}% off por transferencia.</div>
          )}
          {/* Acá estaban el CVU, el alias y el titular, con un "Transferí el total
              del pedido a:" arriba. Es la fuga que dejó pedidos sin registrar:
              el cliente leía la instrucción, se iba al homebanking, transfería y
              NUNCA apretaba "Confirmar pedido". La plata entraba al CVU sin
              pedido, sin mail y sin nombre — desde afuera, "pedí y no me
              llegó nada". Los datos ahora se muestran en /pago-transferencia,
              que es después de crear el pedido y de que salga el mail.
              No mover de nuevo para arriba: el dato bancario es la recompensa
              por confirmar, no un paso previo. */}
          <p className="text-white/70">
            Al confirmar el pedido te mostramos el <strong className="text-white">CVU y el alias</strong> para
            transferir, y te llegan también por mail con el resumen.
          </p>
          <p className="text-white/70 pt-1">
            Después enviá el comprobante por WhatsApp al{' '}
            <a href={contact.whatsappUrl} target="_blank" rel="noreferrer" className="text-brand-fuchsia font-semibold">
              {contact.whatsappDisplay}
            </a>{' '}
            {digitalOnly ? 'para que te mandemos los archivos.' : 'para que empecemos a producir.'}
          </p>
        </div>
      )}

      <label className="block">
        <span className="text-sm text-white/70 mb-1.5 block">Notas del pedido (opcional)</span>
        <textarea
          rows={3}
          value={form.comments}
          onChange={change('comments')}
          placeholder="Notas para el pedido, referencias de diseño, horario de entrega…"
          className="input-dark resize-none"
        />
      </label>

      {errorMsg && (
        <div className="rounded-xl p-3 text-sm border border-brand-pink/40 bg-brand-pink/10 text-brand-pink">
          {errorMsg}
        </div>
      )}

      {/* Confianza justo antes de confirmar. Solo afirmaciones verificables:
          MP procesa el pago (nunca vemos la tarjeta), los datos van por HTTPS,
          y el envío a todo el país es real.
          Del 14 al 26/9/2026 la garantía del carrito iba primera acá
          (GarantiaCheckout, spec 021). Mariano la sacó el 26/9/2026: "eso
          SACARLO del checkout". La lógica por tipo de carrito sigue en
          lib/garantia.js por si vuelve. */}
      <ul className="grid grid-cols-2 gap-2 text-xs text-white/60">
        {[
          isTransfer ? '🏦 Transferencia directa' : '🔒 Pago procesado por Mercado Pago',
          '🛡️ No guardamos datos de tarjeta',
          // Prometerle "envíos a todo el país" a quien compra un archivo no
          // suma confianza: lo que le importa es que le llegue al mail.
          digitalOnly ? '📩 Te llega por mail' : '🇦🇷 Envíos a todo el país',
          '💬 Te escribimos por WhatsApp'
        ].map((t) => (
          <li key={t} className="flex items-center gap-1.5 rounded-lg bg-white/[0.04] px-2.5 py-2">
            {t}
          </li>
        ))}
      </ul>

      {bloqueadoPorMinimo && (
        <p id="motivo-minimo-checkout" className="rounded-xl p-3 text-sm border border-brand-yellow/40 bg-brand-yellow/10 text-white/85" role="status">
          {faltanMinimo === 1 ? 'Te falta' : 'Te faltan'}{' '}
          <strong className="text-white">{faltanMinimo} calco{faltanMinimo === 1 ? '' : 's'}</strong> para completar el mínimo de{' '}
          {MINIMO_CALCOS} unidades. {faltanMinimo === 1 ? 'Sumala' : 'Sumalas'} desde las sugeridas de abajo sin perder lo que
          cargaste.
        </p>
      )}
      <button
        type="submit"
        disabled={submitting || bloqueadoPorMinimo}
        aria-describedby={bloqueadoPorMinimo ? 'motivo-minimo-checkout' : undefined}
        className="btn-primary w-full !py-4 text-base disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {submitting
          ? (isTransfer ? 'Confirmando pedido…' : 'Generando pago…')
          : (isTransfer ? '📤 Confirmar pedido por transferencia' : '🔒 Pagar seguro con Mercado Pago')}
      </button>
      <p className="text-xs text-white/50 text-center">
        {isTransfer
          ? 'Confirmamos tu pedido y te esperamos el comprobante por WhatsApp.'
          : digitalOnly
            ? 'Vas a Mercado Pago para pagar. Apenas se acredita, te mandamos los archivos por mail.'
            : 'Vas a ser redirigido a Mercado Pago para completar tu compra de forma segura.'}
      </p>
    </form>
  );
}
