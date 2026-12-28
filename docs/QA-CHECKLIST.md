# QA CHECKLIST — EPICALCOS

Pruebas ejecutadas sobre la fase **P0** (8/8/2026).
Entorno: `npm run dev` en `localhost:5173`, navegador a 375×667 y 375×812, y
desktop. Build de producción verificado aparte.

> **Sincronizado el 21/8/2026.** Los umbrales de envío gratis bajaron a
> **$35.000** en Rosario y **$50.000** en el resto del país, así que todos los
> montos esperados que dependían de ellos se recalcularon contra el código vivo
> (`config/pricing.js` + `netlify/functions/lib/pricing.js`). Las filas tocadas
> dicen `recalculado 21/8`; el resto sigue siendo el resultado de la corrida del
> 8/8 y **no** se volvió a ejecutar a mano.

> ⚠️ **Antes de correr la sección de precios, mirá si hay una promo por fecha
> viva.** La 3x2 (`PROMO_3X2`) cambia todos los unitarios mientras corre, así
> que los casos de §3 y §5b traen las dos columnas: con promo y sin promo. Si
> las mezclás vas a perseguir fallas que no existen.
> ```bash
> node -e "import('./frontend/src/config/pricing.js').then(m=>console.log('promo 3x2:', m.isPromoActive()))"
> ```

---

## 1. Build y tests automáticos

| Prueba | Resultado |
|---|---|
| `npm test --prefix frontend` | ✅ **243/243** (14 archivos) · *actualizado 21/8* |
| `npm run build --prefix frontend` | ✅ sin errores ni warnings |
| Paridad de precios frontend ↔ functions (`promoPricing.test.js`) | ✅ intacta |

> El test de paridad es la red de seguridad del checkout: si un precio cambia de
> un solo lado del espejo, el server responde `price_mismatch` y **nadie puede
> comprar**. No romperlo nunca.

---

## 2. Analytics — verificado leyendo el `dataLayer` real

| Prueba | Resultado |
|---|---|
| `view_item_list` al entrar a `/categoria/anime` | ✅ 1 evento, 30 items, `item_list_id: anime` |
| Duplicado por StrictMode en `view_item_list` | ✅ eliminado con guard por slug |
| `select_item` al clickear de la grilla a la ficha | ✅ con `item_list_name: Anime` |
| Cadena `view_item_list → select_item → view_item → add_to_cart` | ✅ en orden, sin repetidos |
| `begin_checkout` al entrar a `/checkout` | ✅ **1 solo** (antes salía duplicado) |
| `add_shipping_info` al montar | ✅ **no dispara** (antes sí) |
| `add_payment_info` al montar | ✅ **no dispara** |
| `add_payment_info` al elegir transferencia | ✅ `payment_type: transferencia` |
| `purchase` con precio pagado | ✅ ver abajo |
| `purchase` duplicado al refrescar la pantalla de gracias | ✅ **0 eventos** |
| `shipping_calculated` al usar la calculadora | ✅ |

### Caso de prueba del `purchase`

10 calcos de 6 cm ($1.600 lista) por transferencia (−10 %), envío a Rosario:

```
value:          18900   ← antes 16000 (lista, sin envío)
shipping:        4500   ← antes 0
items[0].price:  1440   ← antes 1600
payment_method: "transferencia"
transaction_id: "EPI-TEST-123"
```

---

## 3. Precios y envío

Umbrales vigentes: **$35.000** Rosario · **$55.000** resto del país (desde el
1/10/2026; las filas "recalculado 21/8" de abajo usan los $50.000 de entonces).

| Caso | Esperado | Resultado |
|---|---|---|
| Calculadora, Rosario / Santa Fe | $4.500 · 2 a 3 días · faltan $35.000 | ✅ recalculado 21/8 |
| Calculadora, Córdoba / Córdoba | $8.500 · 5 a 7 días · faltan $50.000 | ✅ recalculado 21/8 |
| Calculadora vs. checkout | mismo número | ✅ |

### Carrito de 12 calcos de 6 cm, envío a Rosario

Los unitarios cambian según la promo. Las dos columnas salen del código vivo.

| Medio de pago | Sin promo | Con la 3x2 corriendo |
|---|---|---|
| Mercado Pago | $1.600/u · subtotal $19.200 · envío $4.500 · **total $23.700** | $1.067/u · subtotal $12.804 · envío $4.500 · **total $17.304** |
| Transferencia | $1.440/u · subtotal $17.280 · envío $4.500 · **total $21.780** | $960/u · subtotal $11.520 · envío $4.500 · **total $16.020** |
| Gap en el checkout (transferencia) | "Sumá $17.720" | "Sumá $23.480" |

*Recalculado 21/8.* Con transferencia y la promo activa el descuento en % queda
topeado en `percentCap` (10 %) y el cupón **no** suma: la promo se combina solo
con el 10 % por transferencia.

---

## 4. Mobile

Desborde horizontal medido con `scrollWidth − innerWidth` a 375 px en:
`/` · `/categorias` · `/categoria/anime` · `/producto/anime/1` · `/carrito` ·
`/checkout` · `/mayorista` · `/personalizados` · `/negocio`

**Resultado: 0 px de desborde en las 9 rutas.** ✅

| Prueba | Resultado |
|---|---|
| Barra sticky visible al scrollear la ficha | ✅ |
| Botón de WhatsApp tapando el CTA sticky | ✅ corregido (se eleva en `/producto/*`) |
| Colchón para que la barra no tape el final de la página | ✅ |
| `TrustBadges` legibles sobre el campo de stickers | ✅ corregido (fondo opaco + blur) |
| `IntentSelector` — 3 cards apiladas en mobile, 3 columnas en desktop | ✅ |
| "Packs y servicios" sin huecos tras sacar `personalizados` | ✅ se reacomoda a 3 columnas |

### Targets táctiles

| Elemento | Antes | Ahora |
|---|---|---|
| CTA barra sticky (`+ Carrito` / `Comprar`) | 36–38 px | ✅ 44 px |
| Links del footer | 17 px | ✅ 44 px |
| Botones carrito / menú del header | 40–42 px | ✅ 44 px |
| Anterior / Siguiente en la ficha | 36 px | ✅ 44 px |
| Toggle de `SizeGuide` | 20 px | ✅ 44 px |
| Cuadrado de 4 cm en `SizeGuide` | 32 px | ✅ 44 px de área |
| "Calculá tu envío" | 36 px | ✅ 44 px |

**Aceptados por debajo de 44 px, a propósito:**

- **Breadcrumbs** (16 px) — hacerlos de 44 px rompe el rastro visual.
- **Links dentro de una oración** (ej. "Cambios y devoluciones", 15 px) — no se
  pueden agrandar sin romper el renglón.
- **Banner de promo del header** (34 px de alto, 278 px de ancho) — el área de
  toque es toda la barra.

---

## 5. Formulario de checkout

| Campo | `type` | `autocomplete` | `inputmode` |
|---|---|---|---|
| Nombre | text | `name` | — |
| Email | email | `email` | email |
| Teléfono | **tel** | `tel` | tel |
| Dirección | text | `street-address` | — |
| Ciudad | text | `address-level2` | — |
| Provincia | select | `address-level1` | — |
| Código postal | text | `postal-code` | numeric |

✅ Los 7 campos personales tienen `autocomplete`. Antes: **cero en todo el repo**.

Trust box: ✅ se adapta al medio de pago (Mercado Pago / transferencia directa).

---

## 5b. Fase P1 — armador de packs y carrito

Verificado en navegador a 375 px (8/8/2026).

| Prueba | Resultado |
|---|---|
| `/armar-pack` — precios de las 4 tarjetas | ✅ todos derivados de `config/pricing.js` |
| x100 con promo: monto y % coherentes | ✅ $120.001 = **75%** (antes decía 10%) |
| x50 muestra "envío gratis" ($72.000 ≥ $50.000: gratis en TODO el país) | ✅ recalculado 21/8 |
| Pack mayorista x100: los tres tamaños cruzan el umbral nacional | ✅ recalculado 21/8 · 4 cm $60.000 · 6 cm $80.000 · 9 cm $100.000, todos ≥ $50.000 |
| `?n=100` redirige a `/mayorista` | ✅ |
| Armador x10: elegir 3 diseños + "Completar" | ✅ 10/10 |
| Total del armador == total del carrito | ✅ $16.000 en los dos |
| Precio de transferencia con su condición | ✅ "$14.400 · elegís el medio de pago en el checkout" |

### Líneas que llegan al carrito desde un pack x10

```
sticker:anime-1:6cm  x1   basePrice 1600   sku 000001
sticker:anime-2:6cm  x1   basePrice 1600   sku 000002
sticker:anime-3:6cm  x8   basePrice 1600   sku 000003
```

✅ Gramática de id **sin cambios** → el servidor las valida con la regla
`sticker:` de siempre. SKUs de Meta preservados. 10 unidades → el 10 % por
transferencia se activa solo.

| Prueba | Resultado |
|---|---|
| `pack_completed` | ✅ `{pack_size: x10, units: 10, designs: 3, value: 16000}` |
| `pack_builder_start` duplicado por StrictMode | ✅ 1 solo |
| **Mayorista sin romper** | ✅ sigue emitiendo `pack:mayorista100:4cm:{ts}` · basePrice 39999 · qty 1 |
| Checkout tras el pack x10 + transferencia | ✅ recalculado 21/8 · sin promo $14.400 + $4.500 = **$18.900** · con la 3x2 $9.600 + $4.500 = **$14.100** |
| Resumen del carrito coherente | ✅ Total $16.000 · "Con transferencia $14.400" aparte |
| Nav a 1024 px con 8 links | ✅ una sola línea (40 px), 0 px de desborde |
| Desborde horizontal a 375 px en 10 rutas | ✅ **0 px** (incluye `/armar-pack` y `?n=20`) |

---

## 5c. Fase P2 — landings, performance y FAQ

| Prueba | Resultado |
|---|---|
| `/calcos-termo` · `/calcos-notebook` · `/calcos-auto` cargan | ✅ 24 diseños reales cada una |
| Diseños intercalados por categoría (no en bloques) | ✅ `Argentina #1, Fútbol #1, Buenas Vibras #1…` |
| Tamaño recomendado propio por landing | ✅ termo 6 cm · notebook 6 cm · auto 9 cm |
| `FAQPage` JSON-LD por landing | ✅ |
| `view_item_list` con `item_list_name` propio | ✅ 1 evento, `Landing calcos-termo` |
| Desborde horizontal a 375 px | ✅ **0 px** en las 3 |
| Sitemap | ✅ 115 URLs (antes 112) |

### Performance — medido en el navegador

| Métrica | Antes | Después |
|---|---|---|
| Imágenes descargadas en Home | **820 KB** | **103 KB** |
| De eso, decoración del hero | 649 KB (79 %) | 103 KB |
| Imagen más pesada | 342 KB (`cerro-siete-1.png`) | 21 KB (`charly-1.webp`) |
| CLS | — | **0** |
| Carga de Clarity | inline síncrono en `<head>` | 257 ms (tras `load`) |

✅ Transparencia de los cutouts preservada (verificado visualmente: el hero se
ve idéntico).

### FAQ

| Prueba | Resultado |
|---|---|
| Preguntas totales | ✅ 20 (antes 13) |
| Pestañas | ✅ Todas · General · Personalizados · Mayorista |
| `FAQPage` JSON-LD declara todas | ✅ 20 |

| `view_item_list` en Home | ✅ 1 evento, `Los más vendidos` / `home_destacados`, 4 items |

---

## 5d. Fase P3 — A/B testing y personalización

**9 tests automáticos nuevos** en `lib/experiments.test.js` (total: **64**).

| Prueba | Resultado |
|---|---|
| Variante estable en 20 lecturas seguidas | ✅ |
| `_vid` persiste al asignar un segundo experimento | ✅ regresión cubierta |
| Kill switch manda por encima de lo guardado | ✅ |
| Reparto parejo entre 400 visitantes | ✅ ambas variantes >35 % |
| Override `?exp_<id>=<variante>` | ✅ |
| Override con variante inexistente se ignora | ✅ |
| Experimento inexistente devuelve `null` | ✅ no rompe |
| `localStorage` bloqueado (incógnito) | ✅ cae a control |

### Verificado en navegador

| Prueba | Resultado |
|---|---|
| `/armar-pack` con 4 `PackCard` | ✅ **1 sola** exposición (no 4) |
| Dos experimentos asignados por separado | ✅ `ahorro_pack` + `guia_tamano`, `_vid` compartido |
| Variante `monto` renderiza | ✅ "Ahorrás $1.600 / $3.200 / $8.000 / $120.001" |
| Variante `porcentaje` renderiza | ✅ "10% off / 75% off" |
| Parpadeo de variante | ✅ ninguno (asignación sincrónica) |
| `experiment_view` con `user_properties` | ✅ |

### Personalización

| Prueba | Resultado |
|---|---|
| Visitante nuevo **no** ve el bloque | ✅ |
| Tras visitar 3 categorías | ✅ `[pokemon, futbol, anime]`, más reciente primero |
| Con 1 sola categoría vista | ✅ no se muestra |
| Desborde a 375 px en 7 rutas | ✅ **0 px** |

---

## 6. Pendiente de probar en producción

Estas pruebas **no se pueden hacer en local** porque necesitan las Netlify
Functions y credenciales reales:

- [x] ~~Compra completa con **Mercado Pago**~~ → **validado en producción el
      8/8/2026**: el `purchase` llega bien y activo.
- [ ] Los **301** de `/calcos-personalizadas`, `/calcos-para-negocios` y
      `/pack-100-calcos` (en local el SPA no aplica reglas de Netlify: hay que
      verificarlos con el sitio deployado).
- [ ] Compra por **transferencia** → confirmar el `purchase` con
      `payment_method: transferencia` y que el mail + CRM siguen llegando.
- [ ] **GA4 DebugView** y **GTM Preview** con tráfico real.
- [ ] **Meta → Probar eventos**: que el `Purchase` del navegador y el de la CAPI
      se deduplican por `event_id` (uno solo, origen "Navegador y servidor").
- [ ] Pedido con **archivo personalizado** → que el link de Cloudinary llega
      entero al mail y al CRM.
- [ ] **`/personalizados` para buscadores** (spec 023): `curl -s -o /dev/null
      -w '%{http_code} %{redirect_url}' https://epicalcos.com/personalizados` da
      `200` sin redirect, y `curl -s https://epicalcos.com/personalizados | grep
      '<title>'` muestra *"Stickers y Calcos Personalizados con tu Diseño |
      EPICALCOS"*.

### 6b. `/personalizados` en celulares reales (spec 023)

En un **iPhone (Safari)**, en el **navegador de Instagram** (abrir el link desde
un DM) y en un **Android (Chrome)**:

- [ ] "Elegir archivo" abre la galería; una foto del carrete (HEIC en iPhone)
      entra y se ve la vista previa al instante
- [ ] Elegir 6 cm pasa la vista a "Vista calco"; "En tus cosas" muestra la escala (spec 050)
- [ ] Cambiar la cantidad actualiza el total sin saltos; con 10, "Ahorrás 30 %"
- [ ] "Agregar al carrito" → se abre el carrito lateral con una línea por diseño
- [ ] La barra de abajo no tapa nada y el botón de WhatsApp queda arriba de ella
      (con el iPhone con notch/isla: la barra respeta el borde inferior)
- [ ] Salir al carrito a mitad de una subida y volver: el diseño está subido
- [ ] Pagar un pedido real y confirmar que el mail y el CRM traen el link del
      archivo
- [ ] Pago rechazado → `/pago-error`.
- [ ] Carrito viejo en `localStorage` de un cliente que no entra hace semanas.

---

## 7. Casos del plan (§58) todavía sin cubrir

Requieren P1 o entorno productivo: cambiar tamaño desde el carrito, quitar cupón,
archivo demasiado grande, formato inválido, conexión lenta, botón "atrás" del
navegador a mitad del checkout.
