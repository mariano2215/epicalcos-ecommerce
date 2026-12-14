# Design — Escalera de packs: mínimo 10 calcos y precio por cantidad

| | |
|---|---|
| **Spec** | `047-escalera-de-packs` |
| **Requirements** | [`requirements.md`](requirements.md) |
| **Fecha** | 14/12/2026 |
| **Estado** | `APPROVED` (14/12/2026) — no autoriza la implementación |

> Escrito con las decisiones de `requirements.md` §0, aprobadas por Mariano el
> 14/12/2026 tal como estaban recomendadas (P-1 = B, P-2 = A, P-3 = A,
> P-4 = B, P-5 = B, P-6 = B, P-7 = B, P-9 = A). La marca **⇄ P-n** dice qué
> decisión sostiene cada punto: si algún día se revisa una, ahí está lo que
> cambia.

---

## 0. Hallazgos del discovery

Leído sobre `origin/main` (`8033d01f`, 14/12/2026). La carpeta principal está 15
commits atrás y tiene trabajo sin commitear de la spec 030 (`netlify.toml`,
`index.css`, `Reveal.jsx`, `docs/analytics.md`): esta spec se escribió en un
worktree aparte para no tocarlo.

| Pregunta | Hallazgo |
|---|---|
| ¿Ya existe algo parecido? | **Sí, en partes.** La 032 tiene una escala con la misma lógica de tope ("pedís 240, te llevás 250", `precioVolumen`), pero desde 100 y por línea. `/armar-pack` ya arma packs x10/x20/x50 emitiendo calcos sueltas (`PackBuilder emit="stickers"`), despublicado desde el 26/8 (`HIDDEN_SECTIONS`). `order.minimumCalcos` existe en `config/site.js` (vale 1) y **nadie lo lee**. `calcosDeLinea()` ya cuenta las calcos de cada tipo de línea, de los dos lados (`lib/plazoProduccion.js`) |
| ¿Qué choca? | La rama `feat/034-b2b-conversion` (25 commits, PR sin mergear: cotizador, /mayorista por escala). Las specs 040, 041 y 043 (otras ofertas de cantidad). La regla de `envio.test.js` que mantiene al x100 debajo del umbral nacional |
| ¿Toca el camino de precios? | **Entero.** Los dos lados del espejo, `CartContext`, `precioVidrieraLinea`, `precioVigente`, el configurador de personalizados, el envío y el % por transferencia |
| ¿Qué hay en vivo hoy? (14/12, 375 px) | Banner "100 CALCOS A $52.999" + tira (envío / garantía / 10 %); hero POR MENOR "Desde 1 calco · $1.600 c/u" / POR MAYOR "Desde 100 calcos · $530 c/u"; footer con una "E" en un cuadrado (`Footer.jsx`, no usa el logo); "Los más elegidos" = 4 diseños al azar; FAQ con 23 preguntas, todas a la vista. El checkout ya calcula el envío sobre el subtotal descontado (`Checkout.jsx`, `physicalSubtotal`), igual que el servidor |
| ¿Tests que lo cubren? | 942 casos aprox. **18 archivos de test** tienen precios de calcos escritos ($1.600, $2.100, $2.650, $52.999): `reparto`, `transferencia`, `epicyber`, `promoPricing`, `escalaVolumen`, `precioPersonalizados`, `avisoPedido`, `webhookMercadoPago`, `envioAviso`, `analyticsEpicyber`, `ofertasSimultaneas`, `carritoAbandonado`, entre otros |
| ¿Comentarios que explican por qué? | `promo3x2` / `repartoPromos`: se descartó una regla porque "agregar un calco baja el total" (→ P-1). `CYBER`: un pack a precio cerrado existe porque dividir el total por la cantidad da centavos (→ acá no pasa: los unitarios de la escalera son enteros). `envio.test.js`: el x100 tenía que quedar debajo de $55.000 (→ RF-E3 lo revierte a propósito). `precioVidrieraLinea`: el precio no se persiste nunca (→ se mantiene) |
| ¿Carritos guardados? | `epicalcos.cart.v2` puede tener `sticker:`, `custom:`, `pack:mayorista`, `pack:mayorista100`, `pack:personalizados`, `pack:cyber`, `negocio:` (3 formas), `volumen:`, `fixed:material-holografico`, Polaroid, tatuajes y digitales. Ver §3.2 |
| Tipografía | Montserrat + Inter por variables CSS (`--fuente-titulos`, `--fuente-base`). Helvetica descartada el 3/9/2026 |
| Categorías | `CATEGORY_COUNT = 72` (generado por `build-catalog.mjs`): "+72" sale de ahí |

---

## 1. Arquitectura propuesta

**La escalera es una regla de precio del carrito, no un producto.** El cliente
sigue agregando calcos (de catálogo o propias) como hoy; el precio de cada una
lo decide la cantidad total. Los "packs" del Home son **metas**: abren el
armador con una cantidad objetivo, pero lo que se cobra lo decide la escalera
sobre lo que haya en el carrito.

```
línea del carrito ──► calcosDeLinea(id, qty) ──┐
                                               ├─► total de calcos ─► cotizarCalcos(n)
                                               │        { escalon, unitario, cobradas, relleno, siguiente }
                                               ▼
precio base de cada línea de calcos = unitario × calcosPorUnidad (+ recargo tornasolado)
        │
        ├─► + línea `relleno:{tamano}` × relleno           (si el pack siguiente costaba ≤)
        ├─► cupón %  (EPICA10: calcos de catálogo y relleno; EPI50 + personalizadas)
        └─► transferencia 10 %  si subtotalVidriera ≥ TRANSFER_MIN_SUBTOTAL
                                         │
                      envío: umbral sobre el subtotal FÍSICO de vidriera (P-4 = B)
                      mínimo: 0 < calcos < MINIMO_CALCOS → bloqueo / rechazo
```

Las mismas funciones, escritas dos veces: `frontend/src/config/pricing.js` y
`netlify/functions/lib/pricing.js`. El servidor no lee del cliente ni el
escalón, ni el relleno, ni el mínimo, ni el envío: los recalcula y rechaza lo que
no coincide.

| Decisión | Alternativa descartada | Por qué |
|---|---|---|
| Precio por calco según el **total del carrito** | Una línea `pack:x25` de cantidad exacta (como `mayorista100` / `pack:cyber`) | El pedido es combinar libremente y cobrar por el total. Una línea por pack obliga a elegir el pack antes y no deja sumar una calco suelta a lo que ya se armó |
| Unitarios **enteros** por escalón | Un % de descuento sobre el precio por tamaño | Con un %, 25 × $2.100 × (1 − x) no da $29.900 exactos. Con unitarios enteros los totales del pack son exactos sin redondeo (RF-P2) |
| **Relleno** como línea explícita (`relleno:{tamano}`) | Cobrar el pack siguiente sin entregar más calcos, o prorratear el total entre las calcos | Prorratear da centavos ($29.900 / 18 = $1.661,1) y Mercado Pago cobra por ítem entero. Cobrar 25 y mandar 18 es peor para el cliente. Con la línea, 25 × $1.196 = $29.900 exactos y el pedido dice cuántas sorpresa van |
| `calcosDeLinea` se **muda a `pricing.js`** (los dos lados) | Importarla desde `lib/plazoProduccion.js` | `plazoProduccion` importa de `config/pricing.js`: el import inverso arma un ciclo. Pasa a vivir donde se usa para cobrar y `plazoProduccion` la importa |
| Las líneas viejas (`pack:mayorista100`, `negocio:`, `volumen:`…) **se siguen aceptando**, cobradas por escalera | Migrarlas a calcos sueltas o borrarlas | Sus ids ya dicen cuántas calcos son, y su detalle de diseños viaja en `comments`. Recotizarlas no pierde nada; borrarlas le vacía el carrito a alguien que ya eligió 100 diseños |
| **Sin interruptor** para volver al esquema viejo | `ESCALERA_ACTIVA` en los dos lados | Mantener dos motores de precio vivos duplica el espejo. La vuelta atrás es `git revert` del merge (§9) |
| `TRANSFER_MIN_SUBTOTAL` sobre vidriera de **todos** los productos | Solo calcos | Es lo que promete la tira ("desde $29.900") ⇄ **P-3** (con B se contarían calcos, `calcos >= 25`) |

---

## 2. Componentes afectados

### 2.1 Motor de precios (espejo)

| Archivo | Cambio | Riesgo |
|---|---|---|
| `frontend/src/config/pricing.js` | Nuevo: `ESCALERA`, `MINIMO_CALCOS`, `TRANSFER_MIN_SUBTOTAL`, `RECARGO_TORNASOLADO_POR_CALCO`, `calcosDeLinea`, `calcosPorUnidad`, `cotizarCalcos`, `tamanoRelleno`. `SIZES` queda con `4cm` y `6cm` sin `price` ⇄ **P-2**. `priceForSize()` devuelve el unitario del Pack Inicial (lo que se ve con el carrito vacío). `PROMO_MAYORISTA_100.activa = false`. `CATALOG_PACKS` sale de `ESCALERA`. Se borran `WHOLESALE_*`, `PERSONALIZADOS_*`, `ESCALA_*`/`precioVolumen` y el `NEGOCIO.price` de venta (queda `NEGOCIO.qty` para contar líneas viejas) | 🔴 |
| `netlify/functions/lib/pricing.js` | Espejo de lo anterior. `lineBase()` pasa a devolver `{ kind, calcosPorUnidad, material, discountable }` sin `base` para las líneas de calcos; `validateAndPriceOrder()` suma calcos, llama a `cotizarCalcos`, valida mínimo y relleno, aplica el umbral de transferencia y mide el envío sobre vidriera. Rechaza 9 cm ⇄ **P-2**, `fixed:material-holografico` y tornasolado con menos de 100 en total | 🔴 |
| `frontend/src/lib/plazoProduccion.js` · `netlify/functions/lib/plazoProduccion.js` | Importan `calcosDeLinea` de su `pricing.js` en vez de definirla. Cuentan `relleno` | 🟡 |
| `frontend/src/config/site.js` | `order.minimumCalcos = MINIMO_CALCOS`. `anunciosVigentes()`: envío + transferencia con condición (+ Navidad mientras exista); sin garantía (RF-H5). `HIDDEN_SECTIONS` sin `armar-pack`. `navMenu`: "Con tu diseño, desde 10 calcos" | 🟡 |
| `frontend/src/config/personalizados.js` · `lib/precioPersonalizados.js` | Sin "sin mínimo" ni tope a Negocio; el precio es el del carrito; tornasolado solo con 100+ en total y recargo por calco | 🔴 |
| `frontend/src/lib/precioVigente.js` | Las líneas de calcos ya no guardan precio propio: se derivan de la cotización | 🟡 |

**Firmas** (iguales en los dos lados):

```js
// Los dos primeros campos son el espejo; el resto es copy (solo frontend).
export const ESCALERA = [
  { desde: 10,   unitario: 1690, id: 'inicial',     nombre: 'Pack Inicial',          enTarjetas: true },
  { desde: 25,   unitario: 1196, id: 'termo',       nombre: 'Pack Termo / Regalo',   enTarjetas: true },
  { desde: 50,   unitario: 858,  id: 'epico',       nombre: 'Pack Épico',            enTarjetas: true, destacado: true },
  { desde: 100,  unitario: 559,  id: 'mayorista',   nombre: 'Pack Mayorista / Marca', enTarjetas: true },
  { desde: 250,  unitario: 450,  id: 'negocio-pro', nombre: 'Pack Negocio Pro',      enTarjetas: true },
  { desde: 500,  unitario: 424 },   // ⇄ P-7
  { desde: 1000, unitario: 371 }    // ⇄ P-7
];
export const MINIMO_CALCOS = ESCALERA[0].desde;           // 10
export const TRANSFER_MIN_SUBTOTAL = 29900;
export const RECARGO_TORNASOLADO_POR_CALCO = 200;          // ⇄ P-8

/**
 * @returns {{ calcos, cobradas, relleno, escalon, unitario, total,
 *             faltanMinimo, siguiente: null | { desde, unitario, faltan } }}
 * Con 1 a 9 calcos devuelve el unitario del Pack Inicial y `faltanMinimo > 0`:
 * la pantalla puede mostrar un precio, pero el pedido no se puede pagar.
 * Si `ESCALERA[i+1].desde × ESCALERA[i+1].unitario ≤ calcos × unitario`, cotiza
 * el pack siguiente: `cobradas = ESCALERA[i+1].desde`, `relleno = cobradas − calcos`.
 */
export function cotizarCalcos(calcos) {}

/** El tamaño de las sorpresa: el que más calcos tiene; empate → '6cm'. */
export function tamanoRelleno(items) {}
```

### 2.2 Carrito y checkout

| Archivo | Cambio | Riesgo |
|---|---|---|
| `frontend/src/context/CartContext.jsx` | `derived` suma `calcos`, `cotizacion`, `lineaRelleno` (derivada, **nunca** guardada en el estado) y el precio de cada línea desde la cotización. `pricedItems()` agrega la línea de relleno, aplica cupón y transferencia con umbral. `purgarLineasRetiradas()` saca 9 cm ⇄ **P-2** y `fixed:material-holografico`, y avisa qué sacó. Nuevos `useAvisoDesbloqueo('escalon_25' …)`. Expone `usePrecioCalco()` | 🔴 |
| `frontend/src/components/ProgresoPack.jsx` (nuevo) | Escalón actual, cuánto falta para el siguiente, aviso de mínimo y aviso de relleno con "elegilas". Variante `compacto` para el drawer | 🟡 |
| `frontend/src/components/DesglosePack.jsx` (nuevo) | Calcos y escalón, precio por calco, subtotal, ahorro vs. Pack Inicial ⇄ **P-5**, total con transferencia o cuánto falta | 🟡 |
| `frontend/src/components/FreeShippingProgress.jsx` | Dos metas (Rosario / país) sin zona elegida; una con zona. Sobre vidriera ⇄ **P-4** | 🟡 |
| `frontend/src/components/CartDrawer.jsx` · `routes/Cart.jsx` | `ProgresoPack` + botón deshabilitado con `aria-describedby` al motivo. El drawer muestra solo el progreso compacto (RF-C6) | 🟡 |
| `frontend/src/routes/Checkout.jsx` · `components/CheckoutForm.jsx` | Bloqueo por mínimo sin perder lo tipeado; opción transferencia "10 % OFF desde $29.900 (te faltan $X)"; muestra el `detail` de `below_minimum` / `relleno_invalido`; el envío del resumen sobre vidriera | 🔴 |
| `netlify/functions/create-preference.js` · `create-order-transfer.js` | Sin cambios de forma: ya devuelven `error`/`detail` de `validateAndPriceOrder`. Verificar que la línea `relleno` llega a MP, al CRM y al mail con su título | 🟡 |

### 2.3 Home y header

| Archivo | Cambio | Riesgo |
|---|---|---|
| `frontend/src/config/selectorCompra.js` · `components/HeroSelector.jsx` | H1 y subtítulo nuevos; los dos botones de dos pasos se reemplazan por **dos tarjetas-link** (Pack Mixto → `/armar-pack?n=10`; Negocios → `/negocio`). Se mantiene `trackSelectorCompra` para no cortar la serie | 🟡 |
| `frontend/src/components/SeccionPacks.jsx` (nuevo) | Las 5 tarjetas desde `ESCALERA.filter(enTarjetas)`. A 375 px: carrusel horizontal con `scroll-snap` y la x50 primero a la vista, o columna (se decide en la vista previa con capturas). CTA → `/armar-pack?n={desde}`; x100 y x250 con segundo link "con tu logo" → `/negocio?n=…` | 🟡 |
| `frontend/src/routes/Home.jsx` | Orden: hero → packs → buscador → "Los más elegidos" → … Sale `OfertaPrincipal` (era la promo x100); queda en el repo sin montar | 🟡 |
| `frontend/src/components/Header.jsx` · `PromoBanner.jsx` | Con la promo x100 apagada, la cadena de banners queda vacía: **verificar** que no quede contenedor ni alto reservado | 🟢 |
| `frontend/src/components/AnnouncementBar.jsx` | Sin cambios de mecánica; el texto sale de `anunciosVigentes()` | 🟢 |
| `frontend/src/components/Footer.jsx` | `<img src="/favicon.png" width="36" height="36" alt="">` + el nombre en texto (el `alt` va vacío porque el nombre está al lado) | 🟢 |
| `frontend/src/components/FeaturedStickers.jsx` | 8 diseños (2 por categoría de las 4, o 1 de 8 categorías); botón "+ Sumar al pack" con `addSticker(…, tamanoElegido(), 1)` y el aviso de siempre. `LISTA_GA4` no cambia | 🟡 |
| `frontend/src/components/FAQ.jsx` | Lista `PRINCIPALES` (6 preguntas); estado `verTodas`; en "Todas" se ven 6 + botón; en las otras pestañas, todas. El JSON-LD sigue con todas. Respuestas nuevas (RF-L4) | 🟢 |

### 2.4 Armador, negocio y fichas

| Archivo | Cambio | Riesgo |
|---|---|---|
| `frontend/src/routes/ArmaTuPack.jsx` · `components/PackBuilder.jsx` | Escalones de `ESCALERA`, `emit="stickers"`, `allowCustom` (las propias suben como `custom:`). El precio que muestra sale de `cotizarCalcos(target)`. Se borran `ocultarDurantePromo` y la rama de la promo x100 | 🔴 |
| `frontend/src/routes/Mayorista.jsx` | Armador con meta 100 (y acceso a 250), sin promo ni `pack:` | 🟡 |
| `frontend/src/components/NegocioForm.jsx` · `routes/Negocio.jsx` · `config/negocios.js` | Cantidad 50 / 100 / 250 (u otra ≥ 10); emite `custom:6cm:silueta:{material}:{id}` con esa cantidad. Tornasolado solo desde 100. MUESTRA GRATIS desde 100 como hoy | 🔴 |
| `frontend/src/components/StickerCard.jsx` · `routes/Producto.jsx` · `components/SizePicker.jsx` | Precio = `usePrecioCalco()` + "c/u en tu pack · baja con la cantidad". El selector de tamaño deja de mostrar precio (es el mismo) y sin 9 cm ⇄ **P-2** | 🟡 |
| Personalizados (`components/personalizados/*`, `routes/Personalizados.jsx`, `config/personalizadosLanding.js`) | Sin "sin mínimo"; cantidad mínima sugerida 10; el precio que muestra es el del carrito con esas calcos sumadas | 🟡 |

### 2.5 Textos, SEO y feed

| Archivo | Cambio |
|---|---|
| `AvisoTransferencia.jsx`, `DiscountNote.jsx`, `LandingUso.jsx`, `ArmaTuPack.jsx`, `PackBuilder.jsx`, `CheckoutForm.jsx`, `OfertaPrincipal.jsx`, `FAQ.jsx`, `config/selectorCompra.js`, `config/personalizadosLanding.js`, `config/site.js` (`navMenu`) | "desde 1 calco" / "en cualquier compra" → condición nueva, leída de `TRANSFER_MIN_SUBTOTAL` y `MINIMO_CALCOS` |
| `routes/legal/Terminos.jsx` | "No hay pedido mínimo" → "El pedido mínimo es de 10 calcos, combinables" |
| `frontend/src/lib/seo.js` | JSON-LD `Product.offers`: `price` = unitario del Pack Inicial y `eligibleQuantity: { '@type': 'QuantitativeValue', minValue: 10 }` ⇄ **P-14** |
| `scripts/build-meta-feed.mjs` + `public/data/meta-catalog.csv` | Precio por diseño = unitario del Pack Inicial; la descripción suma "Packs desde 10 calcos, combinables". Se regenera el CSV ⇄ **P-14** |
| `netlify/functions/lib/notify.js` | Revisar el texto del mail al cliente y del aviso interno: la línea de relleno dice "Calcos sorpresa para completar tu Pack x25 (las elige EPICALCOS)" |
| `index.html` | El meta description no tiene precios: sin cambios (verificado) |

### ⚠️ Módulos compartidos

| Módulo | ¿Se toca? | Quién lo importa (sin tests) |
|---|---|---|
| `frontend/src/config/pricing.js` | **Sí — el corazón del cambio** | ~57 archivos: componentes de precio, carrito, checkout, armadores, configurador, landings, SEO, feed, `site.js`, `selectorCompra.js` |
| `frontend/src/config/site.js` | Sí: mínimo, anuncios, `HIDDEN_SECTIONS`, `navMenu` | ~47 archivos (header, footer, menú, checkout, FAQ, envíos, Navidad) |
| `frontend/src/context/CartContext.jsx` | **Sí** | ~30 archivos (todo lo que agrega al carrito o muestra totales) |
| `netlify/functions/lib/pricing.js` | **Sí** | `create-preference.js`, `create-order-transfer.js` + 10 tests |
| `frontend/src/lib/analytics.js` | Sí: 5 funciones nuevas | ~51 archivos; no se toca nada existente |

---

## 3. Datos

### 3.1 Líneas del carrito

| Línea | Hoy | Con la 047 |
|---|---|---|
| `sticker:{id}:{tamano}` | precio por tamaño | unitario del escalón × 1 |
| `custom:{tamano}:{corte}[:{material}]:{id}` | precio por tamaño | unitario × 1 (+ recargo si tornasolado) |
| `relleno:{tamano}` | — (nueva) | **derivada**, `quantity` = relleno, unitario del escalón. No se guarda en `localStorage`: se recalcula en cada render |
| `pack:mayorista`, `pack:personalizados` | 50 % / 10 % | **solo lectura**: cuentan `quantity` calcos, se cobran por escalera |
| `pack:mayorista100`, `negocio:{…}` | $52.999 | solo lectura: 100 calcos × unitario |
| `negocio:vinilo-holografico:{t}:{ts}` | $52.999 + recargo aparte | solo lectura: 100 × (unitario + recargo) |
| `fixed:material-holografico:{ts}` | $20.000 | **se saca** del carrito (el recargo ahora va en la calco) |
| `volumen:{t}:{m}:{n}:{ts}`, `pack:cyber:{t}:{n}:{ts}` | escala / campaña | solo lectura: n calcos × unitario |
| `sticker:…:9cm`, `custom:9cm:…` | $2.650 | **se saca** con aviso ⇄ **P-2** |
| `fixed:` Polaroid / tatuajes, `digital:` | sin cambios | sin cambios; no cuentan calcos |

"Solo lectura" = ninguna pantalla las crea; si están en un carrito guardado,
se cobran por escalera y se pueden borrar.

### 3.2 Persistencia

| Dónde | Qué | Ref. |
|---|---|---|
| `localStorage` `epicalcos.cart.v2` | **Sin cambio de forma.** Las líneas no guardan precio de calcos (ya era el criterio de `precioVidrieraLinea`) | `docs/database.md` §3 |
| Netlify Blobs `orders` | Las líneas guardadas del pedido incluyen `relleno` con su título | `docs/database.md` §1 |
| Notion CRM | Mismas líneas; el detalle de diseños sigue en `comments` | `docs/integrations.md` |

---

## 4. APIs

`POST /api/create-preference` y `POST /api/create-order-transfer`: **mismo
payload**. Cambian las respuestas de error de `validateAndPriceOrder()`:

| `error` | Cuándo | `detail` (se muestra tal cual) |
|---|---|---|
| `below_minimum` | 1 a 9 calcos | "El pedido mínimo es de 10 calcos: te faltan N." |
| `relleno_invalido` | la línea `relleno` no es exactamente la que da `cotizarCalcos` (cantidad o tamaño) | "Tu pack cambió — recargá la página." |
| `item_invalid` | 9 cm, `fixed:material-holografico`, tornasolado con menos de 100 en total | el texto de cada caso |
| `price_mismatch` | como hoy | como hoy |

Orden dentro de `validateAndPriceOrder()`:

1. Forma de cada línea (`lineBase`), sin precio todavía.
2. `calcos = Σ calcosDeLinea` **sin** la línea `relleno`.
3. `0 < calcos < MINIMO_CALCOS` → `below_minimum`.
4. `c = cotizarCalcos(calcos)`; la línea `relleno` tiene que valer exactamente
   `c.relleno` en `tamanoRelleno(items)` (o no estar si `c.relleno === 0`).
5. Base de cada línea de calcos = `c.unitario × calcosPorUnidad` (+ recargo).
6. `subtotalVidriera` (todos los productos) y `fisicoVidriera` (sin digitales).
7. `transferRate` = 10 % si transferencia, sin cupón que anule todo y
   `subtotalVidriera ≥ TRANSFER_MIN_SUBTOTAL`.
8. Cupón y transferencia por unidad: `round(base × (1 − rate))`, igual que hoy.
9. Envío con `calculateShipping({ subtotal: fisicoVidriera })` ⇄ **P-4** (con A
   se seguiría midiendo sobre `physicalTotal` ya descontado, como hoy).

---

## 5. Integraciones

| Sistema | Efecto |
|---|---|
| Mercado Pago | Ítems con unitario entero; la línea de relleno es un ítem más. Sin cambios de credenciales |
| Notion CRM / mails (Resend) | Reciben la línea de relleno con su título. El mail dice el escalón (RF-X3) |
| Meta píxel + CAPI | Sin cambios: `value` = lo cobrado |
| Feed de Meta | Precio nuevo por diseño; regenerar `meta-catalog.csv` el mismo día del deploy ⇄ **P-14** |
| GA4 | Eventos de §7 |

---

## 6. Seguridad

- El servidor recalcula calcos, escalón, relleno, mínimo, transferencia y envío.
  Ningún flag del cliente cambia un precio.
- La línea `relleno` no puede usarse para meter calcos baratas: su cantidad
  tiene que ser **exactamente** la que da la cotización, y no suma para el
  mínimo.
- Sin datos nuevos del cliente; sin secretos nuevos.

---

## 7. Analytics

En `frontend/src/lib/analytics.js`, con el `try/catch` de siempre:

| Función | Evento | Dónde se llama |
|---|---|---|
| `trackPackElegido({ id, nombre, origen })` | GA4 `select_promotion` | CTA de `SeccionPacks` y tarjetas del hero |
| `trackMinimoBloqueado({ calcos, faltan, origen })` | `minimo_bloqueado` | `ProgresoPack` al montar con bloqueo (una vez por sesión y origen, `sessionStorage` con fallback en memoria) |
| `useAvisoDesbloqueo('escalon_25' …)` | `promo_unlock` | `CartContext` (una vez por montaje del provider, como `nxm_3x2`) |
| `trackRelleno({ calcos, pack, relleno })` / `trackRellenoElegido` | `relleno_pack` / `relleno_elegido` | `CartContext` al aparecer el relleno / botón "elegilas" |
| `trackFaqVerTodas()` | `faq_ver_todas` | `FAQ` |

Actualizar `docs/analytics.md`.

---

## 8. Manejo de errores

| Situación | Qué ve el cliente |
|---|---|
| `below_minimum` desde el servidor (carrito desincronizado) | El `detail` arriba del botón y el bloqueo; no se borra lo tipeado |
| `relleno_invalido` / `price_mismatch` | "Tu pack cambió — recargá la página" (el carrito se recotiza solo al recargar) |
| Purga de líneas al cargar el carrito | Aviso único: "Sacamos N calcos de 9 cm: ese tamaño ahora se pide por WhatsApp" con link prearmado |
| El tracking falla | Nada: va en `try/catch` |

---

## 9. Migración, deploy y vuelta atrás

1. Implementación en `feat/047-escalera-de-packs` sobre `main`, con PR y
   **vista previa de Netlify**. La vista previa usa las variables de producción:
   no completar pagos; probar el checkout hasta la preferencia de Mercado Pago y
   la transferencia solo con un mail de prueba (crea pedido en el CRM).
2. **Un solo deploy** con motor y pantallas juntos: medio deploy mostraría
   $1.690 en el Home y cobraría $2.100, o al revés.
3. **Cuándo**: **después del 18/12** — decidido por Mariano el 14/12/2026.
   La fecha de Navidad para Rosario vence el 17/12 y la de retiro el 18/12:
   no se cambian todos los precios en la última semana de regalos. El merge a
   `main` (que es el deploy) no va antes del 19/12; la rama y su vista previa
   pueden estar listas antes.
4. Mismo día: regenerar el feed de Meta (`scripts/build-meta-feed.mjs`).
5. Checkouts abiertos al momento del deploy reciben `price_mismatch` → recargar
   (como en cada cambio de precios).
6. **Vuelta atrás**: `git revert` del merge + regenerar el feed. Los carritos
   guardados no cambian de forma, así que vuelven a cotizar con las reglas
   viejas sin migración.

---

## 10. Tests

| Archivo | Qué |
|---|---|
| `src/lib/escalera.test.js` (nuevo) | Paridad frontend ↔ servidor de `cotizarCalcos` para **cada** cantidad de 1 a 1.000; totales exactos de cada pack; 0 bajadas al sumar una calco; rangos de relleno de §9.2; mínimo; umbral de transferencia en $29.899 / $29.900; envío sobre vidriera; x100 ≥ umbral nacional; tornasolado |
| `src/lib/promoPricing.test.js` | `validateAndPriceOrder` de punta a punta: 9 calcos rechazado; 10 aceptado; 18 + relleno 7 aceptado; 18 sin relleno, relleno 8 o relleno en 4 cm con mayoría de 6 cm rechazados; líneas viejas cobradas por escalera; 9 cm rechazado; EPICA10; transferencia debajo y arriba del umbral |
| `src/lib/envio.test.js` | Se invierte a propósito la regla del x100 (RF-E3); sigue el caso de Buenos Aires de "ninguna promo regala el envío" |
| `escalaVolumen.test.js` | Se borra con la escala (P-11) |
| `transferencia.test.js`, `precioPersonalizados.test.js`, `reparto.test.js`, `epicyber.test.js`, `avisoPedido.test.js`, `webhookMercadoPago.test.js`, `envioAviso.test.js`, `analyticsEpicyber.test.js`, `ofertasSimultaneas.test.js`, `carritoAbandonado.test.js`, `selectorCompra.test.js`, `anuncios.test.js`, `plazoProduccion.test.js`, `lineasNegocio.test.js` | Montos y reglas nuevas. Los que prueban mecánica (3x2, 2x1, cyber) siguen probando la mecánica con unitarios explícitos |
| Suite completa | `npm test` verde con las 4 combinaciones de los interruptores 3x2 / 2x1 |
