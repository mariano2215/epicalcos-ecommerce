import { useState } from 'react';
import { shipping, devoluciones } from '../config/site.js';
import { formatPrice } from '../lib/formato.js';
import {
  ESCALERA,
  MINIMO_CALCOS,
  PACKS_TARJETAS,
  TRANSFER_PCT,
  TRANSFER_MIN_SUBTOTAL
} from '../config/pricing.js';
import { trackFaqVerTodas } from '../lib/analytics.js';

/**
 * Los tramos de la escalera en una frase: "de 10 a 24, $ 1.690 c/u; …". Sale de
 * la escalera para que la respuesta no pueda quedar vieja (spec 047, RF-L4).
 * Los escalones de 500 y 1.000 no tienen tarjeta: se nombran al final.
 */
const tramos = PACKS_TARJETAS.map((p, i) => {
  const siguiente = PACKS_TARJETAS[i + 1];
  const rango = siguiente ? `de ${p.desde} a ${siguiente.desde - 1}` : `${p.desde} o más`;
  return `${rango}, ${formatPrice(p.unitario)} c/u`;
}).join('; ');
const PRIMER_ESCALON_SIN_TARJETA = ESCALERA.find((e) => !e.enTarjetas);
const PACK_X100 = PACKS_TARJETAS.find((p) => p.desde === 100);

/**
 * `principal: true` = una de las 6 que se ven de entrada en "Todas" (spec 047,
 * RF-L3/RF-L5): con 23 preguntas a la vista, la sección era la más larga del
 * Home y las dudas de compra quedaban enterradas. Van primero, en este orden.
 * El JSON-LD sigue llevando TODAS.
 */
const faqs = [
  {
    tag: 'general',
    principal: true,
    q: '¿Cuál es el pedido mínimo?',
    // Spec 047: hasta el 14/12/2026 decía "No hay pedido mínimo".
    a:
      `El pedido mínimo es de ${MINIMO_CALCOS} calcos, combinando diseños del catálogo y propios. ` +
      'Podés mezclar categorías, diseños y tamaños: lo que cuenta es el total de calcos del pedido, ' +
      'no cuántas llevás de cada una.'
  },
  {
    tag: 'general',
    principal: true,
    q: '¿Cómo baja el precio con la cantidad?',
    a:
      `Cada calco vale según cuántas tiene el pedido entero: ${tramos}` +
      (PRIMER_ESCALON_SIN_TARJETA ? `, y desde ${PRIMER_ESCALON_SIN_TARJETA.desde} baja todavía más. ` : '. ') +
      '4 y 6 cm valen lo mismo. Si quedás cerca del pack siguiente y te sale igual o más barato, te ' +
      'cobramos ese y te completamos con calcos sorpresa (o las elegís vos, al mismo precio).'
  },
  {
    tag: 'general',
    q: '¿Son resistentes al agua?',
    a: 'Sí, trabajamos con vinilo premium resistente al agua. Podés pegarlos en termo, mate, botellas y objetos de uso diario.'
  },
  {
    tag: 'general',
    q: '¿Resisten el sol?',
    a: 'Sí, están pensadas para uso cotidiano y exposición normal al sol. Para autos y motos también van perfectos.'
  },
  {
    tag: 'general',
    q: '¿Hacen diseños personalizados?',
    a:
      'Sí. En Personalizados elegís tamaño y corte, subís tu diseño (logo, frase o foto) y lo sumás a tu ' +
      `pack: cuenta para el mínimo de ${MINIMO_CALCOS} y para el precio por cantidad, igual que las del ` +
      'catálogo. Lo producimos con el tamaño, el corte y el archivo que elegiste, sin vueltas.'
  },
  {
    tag: 'general',
    principal: true,
    q: '¿Cómo pago?',
    a: `Elegís el medio en el checkout: Mercado Pago (tarjeta de crédito, débito, dinero en cuenta, Rapipago o Pago Fácil) o transferencia bancaria directa. Pagando por transferencia tenés ${TRANSFER_PCT}% OFF en todo el pedido desde ${formatPrice(TRANSFER_MIN_SUBTOTAL)} en productos.`
  },
  {
    tag: 'general',
    q: `¿Cómo funciona exactamente el ${TRANSFER_PCT}% OFF?`,
    // Spec 047 (P-3 = A): desde TRANSFER_MIN_SUBTOTAL a precio de vidriera.
    // Hasta el 14/12/2026 corría "en cualquier compra".
    a: `Se activa cuando elegís pagar por transferencia bancaria y los productos suman ${formatPrice(TRANSFER_MIN_SUBTOTAL)} o más a precio de lista (el envío no cuenta ni se descuenta): calcos, personalizados, packs, Polaroid o tatuajes. Con Mercado Pago el precio es el de vidriera, sin descuento. Lo vas a ver aplicado en el resumen del checkout antes de confirmar nada.`
  },
  {
    tag: 'general',
    q: '¿Qué tamaños hay y cuál me conviene?',
    // P-2: 4 y 6 cm al mismo precio; el 9 cm sale de la web.
    a: 'En la web, dos y al mismo precio: 4 y 6 cm. El de 4 cm va para celular, llavero y objetos chicos. El de 6 cm es el más elegido y el que mejor queda en termo, notebook, botella y mate. Para auto, casco o vidriera hacemos 9 cm: ese se pide por WhatsApp. En cada ficha de producto hay una comparación a escala para que los veas.'
  },
  {
    tag: 'general',
    q: '¿Puedo repetir el mismo diseño varias veces?',
    a: 'Sí, todas las veces que quieras. En la ficha de cada calco elegís la cantidad, y en el armador de packs podés poner el número exacto de copias de cada diseño.'
  },
  {
    tag: 'general',
    q: '¿Se pueden poner en el termo?',
    a: 'Sí, es de los usos más comunes. El vinilo aguanta el agua y el sol, así que podés lavar el termo a mano sin problema. Lo único que no recomendamos es el lavavajillas. El tamaño que mejor le va es el de 6 cm.'
  },
  {
    tag: 'general',
    q: '¿Puedo elegir diseños distintos en el mismo pedido?',
    a: 'Sí. Podés mezclar todos los diseños, categorías y tamaños que quieras en un mismo pedido, sin cantidad mínima por diseño. Todo suma para el precio del pack: lo que se cuenta son las calcos totales, no cuántas llevás de cada una.'
  },
  {
    tag: 'general',
    q: '¿Dónde puedo pegarlas?',
    a: 'En cualquier superficie lisa y no porosa: termo, mate, botella, notebook, celular, casco, auto, moto, valija, cuaderno, heladera, vidriera. Sobre tela, madera sin sellar o paredes con textura no agarran bien. Para el auto y la moto conviene el de 9 cm, que se pide por WhatsApp.'
  },
  {
    tag: 'general',
    q: '¿Cómo aplico una calco para que quede bien?',
    a: 'Limpiá y secá bien la superficie (si podés, pasale alcohol y esperá que evapore). Despegá la calco desde una esquina, apoyala primero de un lado y andá bajándola con el dedo hacia el otro para que no queden burbujas. Presioná unos segundos desde el centro hacia afuera. Dejala 24 horas antes de mojarla: el adhesivo termina de curar en ese tiempo.'
  },
  {
    tag: 'personalizados',
    q: '¿Cómo les envío mi diseño?',
    a: 'En Personalizados elegís tamaño y corte y subís el archivo ahí mismo: arrastrás o tocás para elegirlo, y se sube junto con tu pedido. Aceptamos PNG, JPG, PDF, SVG y AI. Si preferís, también podés mandarlo por WhatsApp después de pagar.'
  },
  {
    tag: 'personalizados',
    q: '¿Qué pasa si mi archivo tiene mala calidad?',
    a: 'No lo imprimimos. Miramos cada diseño antes de producir y, si la resolución no da o hay algo raro con el corte, te escribimos por WhatsApp para resolverlo antes de que se imprima nada. No hace falta que nos mandes el archivo perfecto.'
  },
  {
    tag: 'personalizados',
    q: '¿Qué formatos aceptan?',
    a: 'PNG, JPG, PDF, SVG y AI. Si tenés el vectorial (SVG, AI o PDF), mejor: el corte sale más preciso. Si tu foto pesa mucho, no te preocupes — la optimizamos sola al subirla.'
  },
  {
    tag: 'general',
    principal: true,
    q: '¿Cuánto tarda la producción?',
    // La frase de 100+ sale del config (spec 031, RF-P3): es el mismo plazo que
    // dicen el checkout y el mail de esos pedidos.
    a:
      'En Rosario, 2 a 3 días hábiles desde la confirmación del pago. Al resto del país, 5 a 7 días hábiles incluyendo el tiempo del correo. ' +
      `Los pedidos de ${shipping.produccionVolumenDesde} calcos o más llevan ${shipping.produccionVolumen} de producción desde que se confirma y se abona, más el envío.`
  },
  {
    tag: 'general',
    principal: true,
    q: '¿Hacen envíos?',
    // Costos y umbrales SIEMPRE del config: esta respuesta ya se había quedado
    // vieja una vez y contradecía al checkout.
    a:
      `Sí. En Rosario por motomensajería: ${formatPrice(shipping.costRosario)}, gratis desde ` +
      `${formatPrice(shipping.freeShippingThresholdRosario)}. Ciudades próximas (Funes, Granadero ` +
      `Baigorria, Villa Gobernador Gálvez): ${formatPrice(shipping.costNearby)}. Al resto del país por ` +
      `Correo Argentino: ${formatPrice(shipping.costInterior)} — y gratis a todo el país desde ` +
      `${formatPrice(shipping.freeShippingThresholdNational)}. También podés retirar en mano sin costo, ` +
      'coordinamos por WhatsApp.'
  },
  {
    tag: 'general',
    principal: true,
    q: '¿Puedo cambiar o devolver el pedido?',
    // Hasta el 14/9/2026 esta respuesta decía "no aceptamos cambios ni
    // devoluciones". Los días salen del config porque la tira de arriba promete
    // el mismo plazo en todas las páginas (spec 020): escrito a mano, el día que
    // cambie uno el sitio se contradice solo.
    a:
      `Sí. Tenés ${devoluciones.dias} días desde que lo recibís para devolverlo por cualquier motivo, ` +
      'con las calcos sin pegar. Lo que se hace con tu archivo o tus fotos (personalizados, Negocio, ' +
      'Polaroid y tatuajes) se cambia solo si viene con una falla de fábrica. Todo el detalle está en ' +
      'Cambios y devoluciones, al pie de la página.'
  },
  {
    tag: 'general',
    q: '¿Qué pasa después de pagar?',
    a: 'Con Mercado Pago recibimos el aviso automático. Con transferencia bancaria, necesitamos que nos envíes el comprobante por WhatsApp al 341 680-6675 para confirmar el pedido. En los dos casos te escribimos por WhatsApp para coordinar diseño (si corresponde), producción y entrega.'
  },
  {
    tag: 'mayorista',
    q: '¿Cuál es el pedido mínimo para mayorista?',
    // Spec 047: el mayorista es un escalón más de la escalera, no una promo aparte.
    a:
      `El mismo de toda la tienda, ${MINIMO_CALCOS} calcos: no hay una lista mayorista aparte, el precio ` +
      `baja solo con la cantidad. El Pack Mayorista / Marca es de ${PACK_X100.desde} calcos a ` +
      `${formatPrice(PACK_X100.desde * PACK_X100.unitario)} (${formatPrice(PACK_X100.unitario)} c/u), del ` +
      'catálogo o con tu logo. Para pedidos más grandes cotizamos por WhatsApp sin compromiso.'
  },
  {
    tag: 'mayorista',
    q: '¿Aceptan archivo con mi logo en cualquier formato?',
    a: 'Sí. Aceptamos PNG, JPG, SVG, AI y PDF. Si el archivo tiene fondo transparente, mejor. Si no, te ayudamos a adaptarlo antes de producir.'
  },
  {
    tag: 'mayorista',
    q: '¿Cuánto tarda un pedido de 100+ calcos?',
    a: `La producción de un pedido de ${shipping.produccionVolumenDesde} calcos o más lleva ${shipping.produccionVolumen} desde que se confirma y se abona. Para volúmenes mayores coordinamos tiempos con anticipación.`
  },
  {
    tag: 'mayorista',
    q: '¿Hacen descuento por recompra para negocios?',
    a: 'Sí, los clientes que repiten pedido tienen condiciones especiales. Hablanos por WhatsApp y te armamos una propuesta a medida.'
  }
];

const TABS = [
  { key: 'all', label: 'Todas' },
  { key: 'general', label: 'General' },
  { key: 'personalizados', label: 'Personalizados' },
  { key: 'mayorista', label: 'Mayorista' }
];

/** En "Todas", las principales primero y en su orden; después el resto. */
const PRINCIPALES = faqs.filter((f) => f.principal);
const ORDENADAS = [...PRINCIPALES, ...faqs.filter((f) => !f.principal)];

export default function FAQ() {
  const [open, setOpen] = useState(0);
  const [tab, setTab] = useState('all');
  // RF-L3: en "Todas" se ven las 6 principales hasta que se pide el resto. En
  // las otras pestañas, todas las de esa pestaña.
  const [verTodas, setVerTodas] = useState(false);

  const visible =
    tab === 'all' ? (verTodas ? ORDENADAS : PRINCIPALES) : faqs.filter((f) => f.tag === tab);
  const quedanOcultas = tab === 'all' && !verTodas;

  return (
    <section id="faq" className="seccion scroll-mt-24">
      <div className="container-app">
        <div className="seccion-encabezado text-center">
          <h2 className="font-display font-extrabold text-3xl md:text-5xl">Lo que suelen preguntar</h2>
        </div>

        {/* Tabs de filtro.
            `flex-wrap`: los cuatro en una sola línea miden 396 px y desbordaban
            la página a 375 px — la Home entera tenía scroll horizontal por estos
            cuatro botones. */}
        <div className="flex flex-wrap justify-center gap-2 mb-8">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => { setTab(t.key); setOpen(-1); }}
              className={`px-4 min-h-[44px] inline-flex items-center justify-center rounded-full text-sm border transition-colors ${
                tab === t.key
                  ? 'border-brand-fuchsia bg-brand-fuchsia/15 text-white'
                  : 'border-white/10 text-white/60 hover:border-white/25'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="max-w-3xl mx-auto space-y-3">
          {visible.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className="card-glass overflow-hidden">
                <button
                  onClick={() => setOpen(isOpen ? -1 : i)}
                  className="w-full p-5 flex items-center justify-between text-left"
                  aria-expanded={isOpen}
                >
                  <span className="font-semibold">{f.q}</span>
                  <span className={`text-xl transition-transform ${isOpen ? 'rotate-45' : ''}`} aria-hidden>+</span>
                </button>
                {isOpen && <div className="px-5 pb-5 text-white/70">{f.a}</div>}
              </div>
            );
          })}
        </div>

        {quedanOcultas && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => {
                setVerTodas(true);
                trackFaqVerTodas();
              }}
              className="btn-ghost min-h-[44px]"
              aria-controls="faq"
            >
              Ver todas las preguntas ({ORDENADAS.length})
            </button>
          </div>
        )}

        {/* JSON-LD FAQPage */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: faqs.map((f) => ({
                '@type': 'Question',
                name: f.q,
                acceptedAnswer: { '@type': 'Answer', text: f.a }
              }))
            })
          }}
        />
      </div>
    </section>
  );
}
