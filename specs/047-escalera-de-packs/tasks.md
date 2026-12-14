# Tasks — Escalera de packs: mínimo 10 calcos y precio por cantidad

| | |
|---|---|
| **Spec** | `047-escalera-de-packs` |
| **Design** | [`design.md`](design.md) |
| **Estado** | `NO INICIADA` |

---

## ⛔ Antes de tocar una sola línea

- [x] Mariano respondió P-1 a P-15 (`requirements.md` §0) y aprobó la tabla de §9.1 — 14/12/2026: "Acepto todas"
- [ ] Mariano dijo **"Implementá la spec 047"**
- [x] Si alguna respuesta difiere de la recomendación: `requirements.md`, `design.md` y esta lista actualizados **antes** de empezar — no aplica: todas iguales a la recomendación
- [x] Decidido cuándo se publica — 14/12/2026: **después del 18/12** (merge a `main` no antes del 19/12, design §9.3)

## Cómo usar esta lista

En orden. Cada paso se marca solo si se cumple tal cual está escrito. Lo que
aparezca fuera de scope va a "Hallazgos" y no se arregla acá (CLAUDE.md regla 8).

---

## Fase 0 — Preparación

- [ ] 0.1 `git fetch` y rama `feat/047-escalera-de-packs` desde `origin/main`, en un worktree (la carpeta principal tiene WIP de la spec 030)
- [ ] 0.2 `npm test` en la rama: anotar la cantidad de tests verdes (línea de base)
- [ ] 0.3 `grep -rnE "1\.600|2\.100|2\.650|52\.999|desde 1 calco|[Ss]in mínimo|pedido mínimo|en cualquier compra" frontend/src netlify scripts frontend/index.html` → guardar la lista en la bitácora: es la lista de cierre de la Fase 6

## Fase 1 — Motor de precios (los dos lados del espejo, en el mismo commit)

- [ ] 1.1 `frontend/src/config/pricing.js`: `ESCALERA`, `MINIMO_CALCOS`, `TRANSFER_MIN_SUBTOTAL`, `RECARGO_TORNASOLADO_POR_CALCO` con los valores aprobados
- [ ] 1.2 `calcosDeLinea` y `calcosPorUnidad` se mudan a `config/pricing.js` (cuentan `relleno`); `lib/plazoProduccion.js` las importa de ahí y sus tests siguen verdes
- [ ] 1.3 `cotizarCalcos(calcos)` y `tamanoRelleno(items)` con las firmas del design §2.1
- [ ] 1.4 `SIZES` sin 9 cm ⇄ P-2 y sin `price`; `priceForSize()` devuelve el unitario del Pack Inicial
- [ ] 1.5 `PROMO_MAYORISTA_100.activa = false`; se borran `WHOLESALE_*`, `PERSONALIZADOS_*`, `ESCALA_*` / `precioVolumen`; `NEGOCIO` queda solo con `qty`
- [ ] 1.6 `netlify/functions/lib/pricing.js`: el espejo de 1.1–1.5 (`MAYORISTA100_ACTIVA = false`)
- [ ] 1.7 `lineBase()` devuelve `calcosPorUnidad` sin `base` para calcos; rechaza 9 cm, `fixed:material-holografico` y `custom:` tornasolado
- [ ] 1.8 `validateAndPriceOrder()` en el orden de design §4: mínimo (`below_minimum`), relleno exacto (`relleno_invalido`), base por escalón, umbral de transferencia sobre `subtotalVidriera`, tornasolado ≥ 100 en total, envío sobre `fisicoVidriera` ⇄ P-4
- [ ] 1.9 `netlify/functions/lib/plazoProduccion.js` importa `calcosDeLinea` de `lib/pricing.js`
- [ ] 1.10 `frontend/src/config/site.js`: `order.minimumCalcos = MINIMO_CALCOS`
- [ ] 1.11 `src/lib/escalera.test.js` (design §10) verde, incluida la paridad de 1 a 1.000

## Fase 2 — Carrito y checkout

- [ ] 2.1 `CartContext.derived`: `calcos`, `cotizacion`, `lineaRelleno` (derivada, no se guarda en el estado ni en `localStorage`) y precio de cada línea desde la cotización
- [ ] 2.2 `pricedItems()`: agrega `relleno`; cupón; transferencia solo con `subtotalVidriera ≥ TRANSFER_MIN_SUBTOTAL`; `transferSavings` con la misma regla
- [ ] 2.3 `usePrecioCalco()` exportado desde `CartContext`
- [ ] 2.4 `purgarLineasRetiradas()`: saca 9 cm ⇄ P-2 y `fixed:material-holografico` y devuelve qué sacó; el provider muestra un aviso único
- [ ] 2.5 `lib/precioVigente.js` deja de guardar precio en líneas de calcos
- [ ] 2.6 `ProgresoPack.jsx` (escalón, mínimo, relleno con "elegilas") y `DesglosePack.jsx`
- [ ] 2.7 `FreeShippingProgress.jsx`: dos metas sin zona, una con zona; sobre vidriera ⇄ P-4
- [ ] 2.8 `CartDrawer.jsx`: `ProgresoPack compacto`; botón deshabilitado con `aria-describedby` al texto del mínimo; a 375 px el botón queda visible sin scrollear el drawer
- [ ] 2.9 `routes/Cart.jsx`: `ProgresoPack` + `DesglosePack` + bloqueo
- [ ] 2.10 `Checkout.jsx` / `CheckoutForm.jsx`: bloqueo sin perder lo tipeado; opción transferencia con "desde $29.900 (te faltan $X)"; muestra el `message` de `below_minimum` / `relleno_invalido`; envío del resumen sobre vidriera ⇄ P-4
- [ ] 2.11 Vista previa local: carrito con 9, 10, 18, 25, 36, 50, 66, 100 y 250 calcos → los totales de `requirements.md` §9.2 en drawer, /carrito y checkout

## Fase 3 — Home y header

- [ ] 3.1 `anunciosVigentes()`: envío + "10% OFF por transferencia desde $29.900" (+ Navidad mientras exista), sin garantía; `anuncios.test.js` actualizado
- [ ] 3.2 Header sin banner con la promo x100 apagada: sin contenedor vacío ni alto reservado (medir el alto del header antes/después)
- [ ] 3.3 `selectorCompra.js` + `HeroSelector.jsx`: H1, subtítulo y las dos tarjetas-link; `selectorCompra.test.js` actualizado (ningún número a mano)
- [ ] 3.4 `SeccionPacks.jsx` desde `ESCALERA.filter(enTarjetas)`; x50 destacada con el badge de P-15; CTA → `/armar-pack?n={desde}`
- [ ] 3.5 `Home.jsx`: orden hero → packs → buscador → "Los más elegidos" → …; `OfertaPrincipal` desmontada
- [ ] 3.6 `FeaturedStickers.jsx`: 8 diseños, "+ Sumar al pack", `LISTA_GA4` sin cambios
- [ ] 3.7 `FAQ.jsx`: 6 principales + "Ver todas las preguntas"; respuestas de RF-L4; JSON-LD con todas
- [ ] 3.8 `Footer.jsx`: logo real

## Fase 4 — Armador, negocio, fichas y personalizados

- [ ] 4.1 `HIDDEN_SECTIONS` sin `armar-pack` (republicación aprobada en esta spec)
- [ ] 4.2 `ArmaTuPack.jsx` / `PackBuilder.jsx`: escalones de `ESCALERA`, `emit="stickers"`, propias como `custom:`; precio de `cotizarCalcos(target)`; sin `ocultarDurantePromo` ni rama x100
- [ ] 4.3 `Mayorista.jsx`: armador con meta 100 y acceso a 250
- [ ] 4.4 `NegocioForm.jsx` / `Negocio.jsx` / `config/negocios.js`: cantidad 50/100/250 (u otra ≥ 10), emite `custom:`; tornasolado desde 100
- [ ] 4.5 `StickerCard.jsx`, `Producto.jsx`, `SizePicker.jsx`: precio de `usePrecioCalco()` + "c/u en tu pack · baja con la cantidad"; sin 9 cm ⇄ P-2
- [ ] 4.6 Configurador de personalizados y `precioPersonalizados.js`: sin "sin mínimo" ni tope a Negocio; tornasolado ≥ 100 con recargo por calco
- [ ] 4.7 9 cm en fichas y FAQ derivado a WhatsApp con mensaje prearmado ⇄ P-2

## Fase 5 — Analytics

- [ ] 5.1 `analytics.js`: `trackPackElegido`, `trackMinimoBloqueado`, `trackRelleno`, `trackRellenoElegido`, `trackFaqVerTodas`, cada una en `try/catch`
- [ ] 5.2 `useAvisoDesbloqueo('escalon_25' | 'escalon_50' | 'escalon_100' | 'escalon_250')` en `CartContext`
- [ ] 5.3 Verificados en la vista previa con `dataLayer` (uno por acción, sin duplicados)
- [ ] 5.4 `docs/analytics.md` actualizado

## Fase 6 — Textos, SEO y feed

- [ ] 6.1 Cada resultado del grep de 0.3 corregido o justificado (comentario histórico) en la bitácora
- [ ] 6.2 `routes/legal/Terminos.jsx`: mínimo de 10 calcos
- [ ] 6.3 `lib/seo.js`: `offers.price` del Pack Inicial + `eligibleQuantity` ⇄ P-14
- [ ] 6.4 `scripts/build-meta-feed.mjs`: precio y descripción; CSV regenerado ⇄ P-14
- [ ] 6.5 `netlify/functions/lib/notify.js`: escalón y relleno en los dos mails
- [ ] 6.6 Mensajes de WhatsApp prearmados (`lib/whatsapp.js` y usos): ninguno con precios o reglas viejas

## Fase 7 — Tests

- [ ] 7.1 Los 14 archivos de test de design §10 actualizados; `escalaVolumen.test.js` borrado
- [ ] 7.2 `envio.test.js`: regla del x100 invertida (RF-E3) y caso de Buenos Aires intacto
- [ ] 7.3 `npm test` verde con las 4 combinaciones 3x2 / 2x1
- [ ] 7.4 Cantidad final de tests anotada en la bitácora (contra 0.2)

## Fase 8 — Documentación

- [ ] 8.1 `docs/business-rules.md`: §1, §2, §3.2, §4, §5, §6 y §8 con la escalera
- [ ] 8.2 Specs 040, 041 y 043 en `DISCARDED` con el motivo ⇄ P-13
- [ ] 8.3 `CLAUDE.md`: cantidad de tests actualizada

## Fase 9 — Cierre

- [ ] 9.1 PR + vista previa de Netlify; `acceptance.md` recorrido punto por punto con resultado real
- [ ] 9.2 Capturas a 375 px y 1280 px: header, hero, packs, carrito con relleno, checkout bloqueado
- [ ] 9.3 Merge y deploy en la fecha acordada; feed de Meta regenerado el mismo día
- [ ] 9.4 Producción: una preferencia de MP de 10 y de 25 calcos con los totales exactos (sin pagar)
- [ ] 9.5 `requirements.md` → `DONE`

---

## Hallazgos fuera de scope

| Hallazgo | Archivo | Propuesta |
|---|---|---|
| "Los más elegidos" son diseños al azar, no un ranking de ventas (anotado desde la spec 014). Con 8 a la vista la promesa pesa más | `FeaturedStickers.jsx` | Ranking real desde el CRM, o llamarla "Para empezar tu pack" |
| El FAQ dice "No hace falta que nos mandes el archivo perfecto": la regla de copy es no hablar de "archivo perfecto" | `FAQ.jsx` | Corregirlo en la misma pasada del FAQ si Mariano lo autoriza (es copy, no necesita spec) |
| La rama `feat/034-b2b-conversion` vende por la escala de la 032 | rama | Re-planificar sobre la 047 ⇄ P-12 |
| Las promos 3x2 / 2x1 siguen en el código, apagadas, calculadas sobre precio por tamaño | `pricing.js` (los dos) | Si se quieren volver a usar, spec propia sobre la escalera |

## Bitácora

| Fecha | Qué cambió respecto al diseño | Motivo |
|---|---|---|
| | | |
