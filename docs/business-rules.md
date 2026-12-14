# BUSINESS RULES — EPICALCOS

Reglas comerciales **tal como están implementadas hoy**, extraídas del código el
11/8/2026. Cada regla indica su archivo. Ninguna está inventada ni inferida.

> ⚠️ Este documento **describe**, no decide. La fuente de verdad es el código:
> `frontend/src/config/pricing.js`, `frontend/src/config/site.js` y su espejo
> `netlify/functions/lib/pricing.js`.

Moneda: **ARS**. Todos los importes son enteros (`round = Math.round`).

> **5/10/2026**: la transferencia bajó a **10 %** (decisión de Mariano: *"pagando
> con transferencia tenés un 10 % de descuento en todos los pedidos"*). Mismo
> alcance que antes —todo producto, desde 1 unidad, sin tocar el envío—; cambió
> solo el número (`TRANSFER_DISCOUNT`, espejado). Ver §2.
>
> **Spec 029 (1/10/2026)**: todos los precios de producto subieron ~10 %
> (redondeados, tabla en `specs/029-precios-mas-10-y-transferencia-20/requirements.md`
> §9.1) y el descuento por transferencia pasó a **20 % en cualquier compra,
> desde 1 unidad, sobre todo producto** (§2). Los envíos no cambiaron.
>
> Antes, la **spec 027 (26/9/2026)** había subido todo ~20 % y llevado la
> transferencia a 15 % (tabla en `specs/027-precios-mas-20-y-transferencia-15/`).

---

## 1. Productos y precios base

### Calcos de catálogo
`config/pricing.js → SIZES`

| Tamaño | Precio unitario |
|---|---|
| 4 cm | $1.600 |
| 6 cm | $2.100 |
| 9 cm | $2.650 |

Default: **6 cm** (`DEFAULT_SIZE`).
Catálogo: **61 categorías, 3.397 diseños**.

El **precio de vidriera es el de Mercado Pago** (sin descuento). Los descuentos
por transferencia y cupón se aplican recién en el checkout, porque dependen del
carrito completo.

### Calcos personalizados
`config/personalizados.js`

- Valen **lo mismo que uno de catálogo**, según tamaño, en **Vinilo Blanco** o
  **DTF UV**.
- **Vinilo Holográfico: solo en packs de 100 calcos** (spec 023, enmienda
  26/9/2026 — Mariano: *"el recargo holográfico de $15.000 es por 100 calcos
  en el pedido de $39.999, no por cada sticker. La compra mínima para
  HOLOGRÁFICOS es de 100 calcos"*). Cada pack: **$52.999 + $20.000 de recargo
  = $72.999** (con los precios de la spec 029; $47.999 + $18.000 con los de la
  027, y $39.999 + $15.000 antes), en
  **4 o 6 cm** (9 cm no), y con varios diseños las 100 son
  **en total**, repartidas entre ellos — se cobra un solo pack. No existe la
  calco holográfica suelta. Viaja como `negocio:vinilo-holografico:{tamano}:{ts}`
  (a `NEGOCIO.price`) + su recargo `fixed:material-holografico:{ts}`; ninguna
  de las dos entra en el 3x2 ni en el cupón; sí en el % por transferencia (10 %). El
  servidor rechaza una `custom:` holográfica y un pack en 9 cm. (Del 22 al
  26/9/2026 el recargo era de $15.000 **por diseño** con cualquier cantidad:
  esas líneas se sacan solas de los carritos guardados.)
- **Sin mínimo de compra** en Vinilo Blanco y DTF UV (antes eran 10 unidades).
- El cliente sube su archivo, elige **tamaño** (sin preselección: un
  personalizado solo se devuelve por falla) y cantidad; el corte va plegado, con
  **silueta** por defecto (spec 023).
- Cortes (no afectan el precio): silueta, cuadrado, círculo.
- El único beneficio por cantidad es el **3x2** vigente (el configurador lo
  muestra calculado igual que el servidor). Pagando por transferencia tienen
  además el % por transferencia (10 %; desde la spec 027 los alcanza).
- Con cantidades altas se recomienda la **Promo Negocio** cuando lo que suman
  las copias de un diseño alcanza su precio (con el 3x2 vivo: 38 en 6 cm, 29 en
  9 cm, 50 en 4 cm; sin el 3x2: 26, 20 y 34). La promo se puede tomar aunque el cliente quiera menos de 100
  (Mariano, 14/9/2026).
- **Tope automático a la Promo Negocio** (spec 023, enmienda 22/9/2026,
  "topear el precio en $39.999"): si el diseño es **UNO solo**, en **6 cm** (el
  tamaño de Negocio) y las copias ya cuestan lo mismo o más que Negocio, el
  configurador **agrega directamente la línea de Negocio** (`negocio:{ts}`) en
  vez de calcos `custom:` sueltos — el total nunca queda por encima de lo que
  cuesta tomar la promo. Con más de un diseño, o en otro tamaño, sigue siendo
  solo una recomendación con link a `/negocio` (Negocio entrega
  específicamente 6 cm, no el tamaño que el cliente haya elegido). No aplica
  al Vinilo Holográfico, que siempre va como su propio pack de 100 (arriba).
  **Más de 100 copias** (fix 26/9/2026): cada 100 son un pack de Negocio y el
  resto va suelto (3x2 si está vivo), salvo que ya cueste lo mismo que otro
  pack. Ej. con el 3x2: 200 copias = 2 packs ($79.998); 237 = 2 packs + 37
  sueltas; 138 = 2 packs. Antes era siempre UN pack: con 200 copias el
  cliente pagaba $39.999 y recibía 100.

### Productos de precio fijo

| Producto | Precio | Id de línea |
|---|---|---|
| Tatuajes temporales · x hoja | $16.000 | `fixed:tatuajes-hoja` |
| Fotos Polaroid x10 · 5×8 cm | $12.000 | `fixed:polaroid-x10-5x8` |
| Fotos Polaroid x10 · 7×10 cm | $16.000 | `fixed:polaroid-x10-7x10` |
| Fotos Polaroid x10 · 9×13 cm | $20.000 | `fixed:polaroid-x10-9x13` |
| Fotos Polaroid x10 · 5×8 cm · **imantadas** | $19.500 | `fixed:polaroid-x10-5x8-iman` |
| Fotos Polaroid x10 · 7×10 cm · **imantadas** | $23.500 | `fixed:polaroid-x10-7x10-iman` |
| Fotos Polaroid x10 · 9×13 cm · **imantadas** | $27.500 | `fixed:polaroid-x10-9x13-iman` |

#### Fotos Polaroid: material y volumen (spec 019)

`config/pricing.js → POLAROID_SIZES` · espejo en `FIXED_PRICES` del servidor.

- **Imantadas**: +$750 por foto, o sea **+$7.500 por pack de 10**, igual en los
  tres tamaños (spec 029: por eso la 5×8 imantada es $19.500 y no los $20.000
  que daba el redondeo). El material va en el **id de la línea** (sufijo `-iman`), no en
  un campo aparte: el servidor deriva el precio solo del id.
- **Volumen**: desde **2 packs (20 fotos)**, el pack baja **$3.000** ($300 por
  foto, spec 029). Corre en comunes **y** en imantadas, y **escala** — 3 packs también lo
  cobran, no vuelven al precio pleno.
- Se cuenta **por línea**, no sumando todas las Polaroid del carrito: dos líneas
  de 10 fotos no llegan al descuento.
- Es el **único** producto de precio fijo cuyo precio depende de la cantidad.
  Cupones y promos N×M no lo tocan; el % por transferencia (10 %) sí, sobre el
  precio ya descontado por volumen (spec 027).

| Tamaño | 10 comunes | 10 imantadas | 20 comunes | 20 imantadas |
|---|---|---|---|---|
| 5×8 cm | $12.000 | $19.500 | $18.000 | $33.000 |
| 7×10 cm | $16.000 | $23.500 | $26.000 | $41.000 |
| 9×13 cm | $20.000 | $27.500 | $34.000 | $49.000 |

### Archivos imprimibles (producto DIGITAL)
`config/pricing.js → IMPRIMIBLES`

| Pack | Precio | Id |
|---|---|---|
| Pack de stickers imprimibles | $12.999 (lista $52.999, −75 %) | `digital:pack-stickers` |

Reglas propias, todas verificadas en el servidor:
- **No participa** de cupones ni de promos N×M. Sí del % por transferencia (10 %)
  (desde la spec 027).
- **No suma para el envío gratis** (`physicalTotal` lo excluye).
- **Cantidad siempre 1**: `addDigital` no acumula y el servidor rechaza
  `quantity ≠ 1`.
- Un pedido **solo** de digitales pasa a método de entrega `digital` — el
  servidor lo decide, no el cliente.
- **+7.000 diseños** (`disenos: 7000`, dato de Mariano del 11/8/2026).
- **Entrega**: por Mercado Pago sale sola al aprobarse el pago; por
  **transferencia** se dispara a un click desde el aviso interno, cuando llega el
  comprobante (spec 002). El archivo **nunca** se entrega antes de confirmar el
  pago.
  ⚠️ Falta cargar `DIGITAL_LINK_PACK_STICKERS`: sin esa variable no se entrega
  por ningún camino.

---

## 2. Descuentos

Alcance de cupones y promos: líneas `sticker` (catálogo) y, en promos N×M,
también `custom` (personalizados). Packs, negocio y fijos ya traen su precio
final. **La transferencia es la excepción: alcanza a todo producto.**

### Descuento por transferencia (5/10/2026)
`TRANSFER_DISCOUNT = 0.1` · `TRANSFER_PAYMENT_METHOD = 'transferencia'`

**10 % off en cualquier compra, desde 1 unidad**, pagando por transferencia
bancaria: calcos, personalizados, packs, Negocio, pack holográfico (y su
recargo), Polaroid, tatuajes e imprimibles. **No** se descuenta el envío. Con
Mercado Pago el precio es siempre el de vidriera.

- Se **suma** a un cupón de % (EPICA10) y corre **encima** del 3x2/2x1 y de
  Argentina: con EPICA10 da **20 %**. Mientras corre una promo N×M, lo que
  suman transferencia + cupón queda topeado en **30 %** (`percentCap`): con
  10 % + 10 % el tope no muerde. Se dejó en 30 % a propósito (bajarlo sería
  cambiar una promo que nadie pidió cambiar).
- Con un cupón que **anula todo** (EPI50, o uno de bundle) no corre, en ninguna
  línea: ese cupón es el único descuento.
- El envío gratis se mide sobre el subtotal **ya descontado**.

> Fue **20 %** del 1/10 al 5/10/2026 (spec 029) y **15 %** del 26/9 al 1/10/2026
> (spec 027). Hasta el 26/9/2026 era un
> **10 % "por volumen"**: solo calcos de catálogo y desde 10 unidades
> (`BULK_THRESHOLD`/`BULK_DISCOUNT`, ya no existen).

### Cupones
`config/pricing.js → COUPONS`

| Código | Efecto | Vencimiento | Visible |
|---|---|---|---|
| `EPICA10` | 10 % off, acumulable | sin vencimiento | **oculto** |
| `EPI50` | 50 % off, **exclusivo** | sin vencimiento (interruptor `activa`) | **oculto** |

- **`hidden: true`** significa que el código **no se nombra en ninguna pantalla**
  del sitio. `EPICA10` se entrega solo a quien deja su mail en el popup de
  bienvenida (se lo muestra el popup, se autocompleta en el checkout y, desde
  la spec 026, se ve en el acceso "🎁 10% OFF activo" de quien ya lo tiene). El sitio
  igual lo acepta si alguien lo escribe: "oculto" es no publicitarlo, no un
  secreto criptográfico — viaja en el bundle JS.
- **Acumulable** con el % por transferencia (10 %): los porcentajes **se suman**
  (transferencia 10 % + EPICA10 10 % = 20 % off). Salvo los `exclusivo`, abajo.
- ✅ **Durante una promo N×M el cupón de % SÍ descuenta** (spec 017, 7/9/2026).
  Esto **revirtió** la decisión del 20/8/2026, que era la contraria. El motivo:
  el popup ahora entrega `EPICA10` con un contador de 10 minutos, y un contador
  sobre un cupón que descuenta $0 es una promesa rota a la vista del cliente.
  El tope de lo que corre encima de la promo pasó de 10 % a 20 %, a 25 % con
  la spec 027 y a **30 %** con la 029 (`percentCap`), para que entren
  transferencia + cupón.
- ✅ **Sigue acumulable con el 3x2 y con la transferencia**, tope 30 %
  (confirmado por Mariano el 25/9/2026, spec 026; tope subido en las specs 027 y 029).
- ♾️ **Desde la spec 026 (25/9/2026) el popup entrega `EPICA10` SIN ventana**:
  no vence, y sigue valiendo (y autocompletándose) después de comprar. La
  maquinaria de la ventana de 10 min sigue existiendo (§3.4) para los cupones
  guardados antes y por si se vuelve a prender (`POPUP_OFERTA.conVentana`).
- Tope de seguridad: `MAX_STICKER_DISCOUNT = 0.9` (90 %).
- `EMOJI50` (2×1 por mensaje privado) venció el 4/8/2026 y se eliminó del código.

### Cupones exclusivos (spec 009)
`exclusivo: true` — un cupón de % que **no se acumula con nada**, igual que un
bundle: mientras esté aplicado no corren el % por transferencia (en ninguna
línea), otro cupón, el 50 % de Argentina ni la agrupación N×M de una promo por
fecha. Su % es el descuento final y **no depende del medio de pago ni de la
cantidad**.

`incluyeCustom: true` — el % alcanza también a los **personalizados sueltos**
(líneas `custom`), que fuera de una promo N×M no participan de ningún cupón. Es
opt-in por cupón, justamente para no cambiarle el precio a `EPICA10`.

`activa: false` — interruptor manual, aparte del vencimiento. Existe para los
cupones **sin fecha**: un 50 % reutilizable que se filtra no se apaga solo.
⚠️ Hay que ponerlo en `false` en **los dos lados** del espejo; apagarlo solo en
el frontend deja al servidor aceptando el precio con descuento.

**`EPI50`** es el primero de este tipo: 50 % off sobre calcos de catálogo y
personalizados sueltos, para mandar por privado. **No** toca packs (mayorista,
`mayorista100`, personalizados), `negocio`, productos de precio fijo ni
digitales: esas líneas ya traen su precio final y no participan de ningún %.
Ver `specs/009-cupon-epi50/`.

### Cupones de bundle (N×M)
`COUPON_BUNDLES` — **hoy vacío**. El motor queda listo: agregar
`{ CODIGO: { buy, pay } }` en el servidor y `bundle: { buy, pay }` en el frontend
alcanza para prender otro.

Un bundle **no es acumulable con nada**: mientras esté aplicado no corren el
% por transferencia, ni otro cupón, ni el 50 % de
Argentina, y pisa a la promo 3x2 si estuviera vigente.

---

## 3. Promociones

> ### ⚠️ CÓMO SE APAGA UNA PROMO
> Las tres promos de abajo **arrancan el 7/9/2026 y NO tienen fecha de fin**
> (decisión de Mariano, spec 017). Se apagan a mano poniendo `activa: false`
> **en los DOS lados del espejo**:
>
> | Promo | Frontend `config/pricing.js` | Server `netlify/functions/lib/pricing.js` |
> |---|---|---|
> | 3x2 | `PROMO_3X2.activa` | `PROMO_ACTIVA` |
> | 2x1 por categoría | `PROMO_2X1.activa` | `PROMO_2X1_ACTIVA` |
> | Mayorista | `PROMO_MAYORISTA_100.activa` | `MAYORISTA100_ACTIVA` |
>
> Apagarla en un solo lado deja al otro aceptando el precio con descuento.
>
> **Sin `endsAt` no hay cuenta regresiva** en el banner, y una promo sin fecha
> **se olvida prendida** — ya pasó con `EPICA10`, que no venció durante meses.

### 3.1 Promo 3x2 — ⏸️ APAGADA (desde el 1/10/2026, "hasta nuevo aviso")
`PROMO_3X2` · `activa: false` · `startsAt: 2026-09-07T00:00:00-03:00` · `endsAt: null`

Mariano la sacó del sitio el 1/10/2026 sin fecha de vuelta. Se apagó **solo**
con el interruptor (los dos lados del espejo); toda la mecánica sigue en el
código porque la comparten el 2x1 y los cupones de bundle. Lo que cambia en la
web mientras está apagada:

- El banner del header pasa al siguiente del `if/else` de `Header.jsx`: hoy, el
  de la promo mayorista (100 calcos a precio fijo, link a `/mayorista`).
- Carrito, checkout, drawer y `/personalizados` dejan de nombrar el 3x2 y de
  descontarlo. El 2x1 por categoría también está apagado desde el mismo día
  (§3.1-bis).
- El tope de 30 % para transferencia + cupón solo existe mientras corre alguna
  promo N×M. Con las dos apagadas vuelve a `MAX_STICKER_DISCOUNT`; hoy no
  cambia ningún precio, porque 10 % + 10 % = 20 % queda debajo de los dos topes.
- Los tests de su mecánica se saltean solos (`con3x2` en
  `promoPricing.test.js`) y vuelven a correr al prenderla.

**Para volver a prenderla:** `activa: true` en `config/pricing.js` y
`PROMO_ACTIVA = true` en `netlify/functions/lib/pricing.js`, en el mismo commit.
Un lado solo hace fallar la suite (y frena el deploy).

Lo que sigue vale para cuando está prendida:

Cada 3 calcos elegibles (**catálogo + personalizados**, o sea todo lo
minorista), la **más barata gratis**. No entran packs, mayorista, Negocio,
precio fijo ni digitales: ya traen su precio final.

**Convive con el 2x1 por categoría** (§3.4): un calco de las cuatro categorías
en promo es elegible para las dos, y el reparto lo decide `repartoPromos()`.

**Qué se combina y qué no** (spec 017, 7/9/2026):

| Con la promo corriendo | ¿Se suma? |
|---|---|
| % por transferencia (10 % desde el 5/10/2026; desde 1, todo producto) | **sí** |
| Cupones de % (`EPICA10`) | **sí** — cambió el 7/9/2026, antes no sumaba |
| Tope de los dos juntos | `percentCap = 0.30` (0.25 hasta la spec 029; 0.20 hasta la 027; 0.10 hasta la 017) |
| `EPI50` | **no se suma: la reemplaza.** Es `exclusivo`, anula la agrupación N×M y corre su 50 % |

Ver `specs/010-reactivar-3x2/` y `specs/017-todas-las-ofertas/`.

### 3.1-bis Promo 2x1 por categoría — ⏸️ APAGADA (desde el 1/10/2026, "hasta nuevo aviso")
`PROMO_2X1` · `activa: false` · `CATEGORIAS_2X1 = ['anime', 'argentina', 'disney', 'frases']`

Mariano la sacó del sitio el 1/10/2026, junto con el 3x2. Se apagó **solo** con
el interruptor de los dos lados. Mientras está apagada desaparece de la
marquesina del header (el mensaje de Argentina), del aviso en sus cuatro
categorías, del carrito, del drawer y del checkout. "Los más elegidos" del Home
sigue mostrando las mismas cuatro categorías: esa sección nunca nombró la promo.

**Para volver a prenderla:** `PROMO_2X1.activa = true` en `config/pricing.js` y
`PROMO_2X1_ACTIVA = true` en `netlify/functions/lib/pricing.js`, en el mismo
commit. Los tests están probados con las cuatro combinaciones de los dos
interruptores: cualquiera de las dos promos se puede prender sola.

Lo que sigue vale para cuando está prendida:

Cada 2 calcos de esas cuatro categorías, la **más barata gratis**. Solo calcos
de catálogo: un personalizado no tiene categoría y nunca entra.

⚠️ **La lista de categorías es la MISMA que usa "Los más elegidos" del Home** —
`FeaturedStickers` la importa de `config/pricing.js`. Si hubiera dos listas,
cambiar la del Home movería qué está en promo sin que el servidor se enterara.

**El reparto entre las dos promos N×M** (`repartoPromos`) elige la combinación
que **más le conviene al cliente**. No es "2x1 primero y el sobrante al 3x2":
esa regla —aprobada primero y descartada al verificarla— permite que **agregar
un calco baje el total** hasta $800. Ejemplo real:

```
1 Disney 4cm + 3 calcos 9cm  → $6.000
+ 1 Disney 4cm más           → $5.200   ← un calco MÁS, $800 MENOS
```

La regla vigente tiene 0 anomalías en 60.480 transiciones verificadas y coincide
con el óptimo real. Los tests están en `src/lib/reparto.test.js`.

### 3.2 Promo mayorista — 100 calcos a $52.999 — ✅ VIVA (desde el 7/9/2026, sin fecha de fin)
`PROMO_MAYORISTA_100` · `activa: true` · vence **14/8/2026 23:59** (ART)

- Pack de **exactamente 100 calcos** a precio fijo $52.999 (spec 029; $47.999 desde la 027, antes $39.999).
- Los 100 pueden ser 100 diseños **distintos** (catálogo y/o subidos por el
  cliente en el mismo armador).
- **Solo en 4 y 6 cm.** Si el cliente elige 9 cm, el armador vuelve al pack
  mayorista de siempre.
- Línea: `pack:mayorista100:{size}:{ts}` con `quantity = 1` (1 línea = 1 pack).
- **No participa** de cupones ni de promos N×M; sí del % por transferencia (10 %).
- **Paga envío como cualquier pedido**: lo decide el umbral, no la promo.
  $52.999 cruza el umbral de Rosario ($35.000) pero no el nacional ($55.000),
  así que suma $6.500 a ciudades próximas y $8.500 al interior (ver §5). Lo
  mismo vale para la Promo Negocio.
  ⚠️ Con la suba de la spec 029 los $52.999 cruzaban el umbral nacional de
  entonces ($50.000) y viajaban gratis a todo el país con Mercado Pago. Mariano
  subió el umbral a **$55.000** el mismo 1/10/2026 para que sigan pagando
  envío. `envio.test.js` frena el deploy si una próxima suba vuelve a dejar la
  promo de 100 o Negocio arriba del umbral nacional.
- ✅ **Reactivada el 7/9/2026 (spec 017), sin fecha de fin.** Antes vencía el
  14/8/2026. Se apaga con `activa: false` en los dos lados (ver el recuadro
  arriba de §3.1).

Mientras esté activa, los escalones x20 y x50 de `/armar-pack` **se ocultan**
(`ocultarDurantePromo`): con 100 calcos a precio fijo, un pack de 50 al precio de
lista sale más y trae menos producto — dejaría la escalera dada vuelta. Se
ocultan, no se borran: al apagar la promo vuelven solos, y `?n=20` / `?n=50`
siguen funcionando.

⚠️ **No confundir con la Promo Negocio.**

### 3.4 Ventana del cupón de bienvenida (spec 017) — ⏸️ el popup ya no la arranca

> **Spec 026 (25/9/2026, decisión de Mariano):** el popup entrega `EPICA10`
> **sin** instante de emisión, así que no tiene ventana. El servidor no cambió:
> un `EPICA10` sin `couponIssuedAt` ya valía. Lo que sigue abajo aplica a los
> cupones guardados antes de esa fecha y vuelve a regir si se pone
> `POPUP_OFERTA.conVentana = true` (`config/popup.js`).

`EPICA10` vencía **10 minutos después de que el popup lo entregaba**. Es un
vencimiento **por usuario**, no una fecha global: dos personas que dejan el mail
con una hora de diferencia tienen ventanas distintas.

| | |
|---|---|
| Duración | `CUPON_VENTANA_MS` = 10 min |
| Tolerancia del servidor | `CUPON_TOLERANCIA_MS` = 60 s (relojes corridos) |
| Dónde se guarda | `localStorage` → `epicalcos.welcomeCoupon` = `{ code, emitidoEn }` |
| Qué viaja al servidor | `couponIssuedAt` en el payload del checkout |
| Vencido a mitad del checkout | Se saca el cupón, se recalcula el total y se avisa — **sin borrar nada de lo tipeado** |
| Vencido al confirmar | El servidor **ignora el cupón y cobra sin él**. NO rechaza el pedido |

⚠️ **El instante de emisión lo manda el cliente y es falsificable.** Está
aceptado explícitamente (decisión de Mariano, 7/9/2026): antes de esto `EPICA10`
no vencía nunca, así que quien edite `localStorage` no queda mejor de lo que ya
estaba. **La validación del servidor no es un control de seguridad** — ataja el
caso honesto y nada más.

El contador se muestra en **las dos** pantallas: el popup (donde se entrega) y
el checkout (donde se usa). Uno que la persona no ve mientras completa el
formulario no cambia ninguna conducta.

### 3.3 Promo Argentina — 50 % off por categoría
`PROMO_ARGENTINA` · `activa: true`
**Del 17/8/2026 00:00 al 19/8/2026 23:59 (ART)**

- Todos los calcos de catálogo de la categoría `argentina` a **mitad de precio**.
- Es la **primera promo con fecha de inicio** además de vencimiento:
  `isArgentinaPromoActive()` mira las dos puntas.
- **Acumula** con el % por transferencia y con el cupón — los porcentajes se
  suman, con tope `MAX_STICKER_DISCOUNT` (90 %). Decisión de Mariano del
  11/8/2026: un calco de Argentina puede terminar 75 % off pagando por
  transferencia con EPICA10 (50 + 15 + 10, desde la spec 027).
- Packs, negocio y fijos quedan afuera: ya traen su precio final.
- **No** corre si hay un cupón de bundle aplicado.
- La categoría se deriva del `id` de la línea (`argentina-72` → `argentina`),
  quitando el **último** tramo `-{número}` — hay categorías con guiones propios
  (`autos-y-motos-127`), así que partir por el primero daría `autos`.

> El precio con descuento se muestra en **toda** la tienda —grilla, ficha,
> carrito y total del checkout— desde la spec `001` (11/8/2026). El carrito lo
> deriva con `precioVidrieraLinea()` sin persistirlo nunca: ver
> `docs/architecture.md` §12.

---

### 3.5 EPICYBER WEEK 2026 (spec 036) — ⏰ PROGRAMADA, corre sola del 2 al 8/11/2026

Del 2/11/2026 00:00 al 8/11/2026 23:59:59, hora Argentina. Se prende y se apaga
sola por fecha, sin deploy ni cron.

- **Línea:** `pack:cyber:{tamano}:{cantidad}:{ts}`, `quantity: 1`, solo 4 y 6 cm.
- **Fuera de ventana o sin aprobar** vale el habitual: un carrito guardado no se
  traba y un precio vencido se rechaza con `price_mismatch`.
- **Habitual (el tachado):** lista × cantidad abajo de 100; escala de la spec 032
  desde 100.
- **Acumulación:** no corren cupones ni promos N x M. El % por transferencia sí.
- **Envío:** por umbral, como todo. Ningún pack lo regala.
- **Dos llaves:** `activa` (general) y `aprobado` (por pack), en `CYBER` de los dos
  lados del espejo y en el mismo commit.
- **Costos:** solo en `src/lib/epicyber.test.js`, que frena el deploy si un pack
  queda a pérdida o más caro que su habitual. No van en `config/`: se publica.
- **Vista previa:** `?epicyber=preview` en cualquier ambiente. Es segura porque el
  servidor no la conoce y `Checkout` corta el pago. `?epicyber=off` la saca.

Precios aprobados el 30/10/2026: x10 $9.990 · x15 $11.990 · x20 $12.990 · x25
$14.990 · x30 $15.990 · x40 $18.990 · x50 $21.990 · x100 $39.900 · x200 $74.900 ·
x300 $104.900 · x500 $164.900.

Holográficos, DTF UV, Polaroid y tatuajes no tienen precio: faltan sus costos.

---

### 3.6 Regalo de EPICYBER por dejar el mail (spec 037) — ✅ VIVO hasta el 8/11/2026

El popup reemplaza al del 10 % desde que se publica hasta el 8/11 a las 23:59:59.
Quien deja el mail y compra del 2 al 8/11 con ese mail, desde $8.000 en productos,
recibe 1 pack de 10 calcos sorpresa de 4 cm. Uno por mail.

- **No es una línea del pedido:** es una nota en `shipping.comments`. No toca precios.
- **Base:** Netlify Blobs, store `cyber-regalo`, clave el mail normalizado.
- **Cuándo se aplica:** Mercado Pago, con el pago aprobado; transferencia, al crear el
  pedido. Vale la fecha del pedido.
- **Interruptores:** `POPUP_CYBER.activo` y `REGALO_CYBER.activo`, en el mismo commit.
- **Si Blobs falla:** el pedido sigue y el aviso interno dice `REGALO SIN VERIFICAR`.

---

## 4. Packs

### Escalera de packs de catálogo (`/armar-pack`)
`CATALOG_PACKS`

| Cantidad | Etiqueta | Se oculta durante la promo mayorista |
|---|---|---|
| x10 | Para empezar | no |
| x20 | Más variedad (destacado) | **sí** |
| x50 | Para fanáticos | **sí** |

### Pack mayorista
`WHOLESALE_QTY = 100` · `WHOLESALE_DISCOUNT = 0.5`
**Desde** 100 calcos (mínimo, sin tope), **50 % off** en todos los tamaños.
Línea `pack:mayorista:{size}:{ts}`. Paga envío por umbral como todo el resto —
pero con los umbrales del 21/8/2026 **los tres tamaños viajan gratis a todo el
país**: el pack de 100 sale $60.000 en 4 cm, $80.000 en 6 cm y $100.000 en 9 cm,
y todos superan los $50.000. Antes, con el umbral en $75.000, el de 4 cm pagaba
los $8.500 de Correo Argentino al interior.

### Pack de personalizados
`PERSONALIZADOS_MIN = 10` · `PERSONALIZADOS_DISCOUNT = 0.10`
Línea `pack:personalizados:{size}:{ts}`, mínimo 10 unidades, 10 % ya incluido.

> **Convivencia intencional** (confirmado por Mariano, 11/8/2026): el
> configurador nuevo emite líneas `custom:` **sin mínimo y sin descuento**, y
> esta rama `pack:personalizados` sigue viva porque **las 10 unidades son el
> umbral para acceder al 10 % off** del pack (que ya viene en el precio; el
> % por transferencia se suma aparte desde la spec 027; 20 % desde la 029 y
> 10 % desde el 5/10/2026).
> No es código residual: son dos ofertas distintas para el mismo producto.

### Promo Negocio
`NEGOCIO = { qty: 100, size: '6cm', price: 52999, listPrice: 127999 }`

100 calcos de **un solo diseño** (el logo del cliente) en 6 cm, precio fijo
$52.999 (spec 029; $47.999 desde la 027, antes $39.999). `listPrice` es solo el tachado de display. Línea `negocio:{ts}`,
**1 unidad por línea**. Paga envío por umbral, como todo.

> Desde la spec 034, `/negocio` vende con el **cotizador** (abajo): 100 · 6 cm ·
> vinilo blanco cuesta lo mismo que esta promo, así que nadie paga distinto.
> `NegocioForm` sigue en el repo detrás de `COTIZADOR_ACTIVO`
> (`config/negociosBase.js`), y el servidor sigue cobrando `negocio:` para los
> carritos guardados.

### Escala por volumen (spec 032 — se compra desde la spec 034)
`ESCALA_VOLUMEN` · `ESCALA_ESCALONES = [100, 250, 500, 1000]` · `precioVolumen()`

Montos **totales** por escalón (Mercado Pago), aprobados el 5/10/2026 (opción B):

| | 100 | 250 | 500 | 1.000 |
|---|---|---|---|---|
| 4 y 6 cm (vinilo blanco o DTF UV) | $52.999 | $118.999 | $211.999 | $370.999 |
| Holográfico (4 y 6 cm) | $72.999 | $163.999 | $291.999 | $510.999 |
| % por calco contra el de 100 | — (MUESTRA GRATIS) | −10 % | −20 % | −30 % |

- **Sin 9 cm**: no se vende por mayor (sigue suelto). **Sin cupones** (precio
  fijo); **con** el % por transferencia, sobre la línea entera.
- Entre escalones se cobra el precio por calco del escalón alcanzado; si el
  siguiente cuesta igual o menos, se cobra ESE y el cliente se lleva su
  cantidad ("240 → 250"). El sitio nunca emite 240: el armador ofrece
  completar los 10 y el servidor rechaza un id que no sea el de 250.
- Línea `volumen:{tamano}:{material}:{cantidad}:{ts}`, `quantity: 1`, entra por
  `addNegocio` (`lineaVolumen()` en `lib/cotizadorNegocio.js`). La cantidad va
  en el id porque el servidor solo confía en el id.
- **Quién la vende** (spec 034): el cotizador de `/negocio` y del Home B2B
  (escalones exactos y "Más de 1.000" → presupuesto) y el armador de
  `/mayorista` (cualquier cantidad de 100 a 1.000, catálogo y diseños propios).
  El configurador de `/personalizados` **todavía no** (032 tarea 2.3).
  Durante EPICYBER (spec 036) el armador de `/mayorista` vende los packs de
  campaña en lugar de la escala; al vencer, vuelve solo.
- Paridad: `escalaVolumen.test.js` (la tabla y cada cantidad 100–1.000) y
  `cotizadorNegocio.test.js` (cada línea que emite el sitio, contra el
  `validateAndPriceOrder()` real, con MP y transferencia).

---

## 5. Envíos

`config/site.js → shipping` · espejado en el servidor.

### Zonas
`shippingZone(city, province)` — comparación normalizada (minúsculas, sin
acentos). Las tarifas especiales **solo aplican en Santa Fe**.

| Zona | Criterio | Costo |
|---|---|---|
| `rosario` | Santa Fe + ciudad = Rosario | $4.500 (motomensajería) |
| `nearby` | Santa Fe + Funes, Granadero Baigorria, Villa Gobernador Gálvez | $6.500 |
| `interior` | todo lo demás | $8.500 (Correo Argentino) |

### Envío gratis

| Destino | Umbral |
|---|---|
| Rosario | desde **$35.000** |
| Resto del país (nearby + interior) | desde **$55.000** (desde el 1/10/2026; antes $50.000) |

Además, el envío es **$0** cuando:
- el método es `retiro` (retiro en Ov. Lagos y Bv. Seguí, Rosario)
- el método es `digital` (pedido de solo archivos — lo decide el servidor)

**No hay ninguna otra forma de tener envío gratis.** Ningún pack, promo ni cupón
saltea el umbral, y el servidor no lee ningún flag del cliente.

⚠️ **Un descuento ALEJA del envío gratis.** El umbral se mide sobre el subtotal
ya descontado (`physicalTotal`), así que con `EPI50` (50 % off) hace falta el
**doble** de precio de lista para cruzarlo: $70.000 en Rosario y $110.000 en el
resto del país. Un carrito de $80.000 en 6 cm hoy viaja gratis a todo el país;
con el cupón pasa a $40.000 y paga envío. Es correcto según la regla y está
aceptado en `specs/009-cupon-epi50` §9.1 — **no** se arregla salteando el umbral
(ver el bloque de abajo).

### Ninguna promo regala el envío (12/8/2026)
Existió un `FREE_SHIPPING_PACK_TYPES = ['mayorista', 'mayorista100']` que ponía
el envío en 0 con solo tener una línea de pack en el carrito, sin mirar zona ni
monto. Con eso, **un pedido de la promo de 100 calcos a $39.999 viajó gratis a
Buenos Aires**: $8.500 de Correo Argentino salidos del margen de esa venta.

Se eliminó por completo — la constante, el flag `envioGratis` de la línea y el
copy que lo prometía (card del x100, carrito, checkout, `/politicas/envios`).

⚠️ **Los umbrales bajaron el 21/8/2026** (decisión de Mariano): Rosario de
$50.000 a $35.000 y el resto del país de $75.000 a $50.000. El umbral nacional
anterior era $75.000 justamente porque abajo de eso el correo se come
la ganancia. El **1/10/2026** el nacional subió a **$55.000** (spec 029,
enmienda), para que la promo de 100 calcos y Negocio no lo crucen solas con
los precios nuevos. Si hace falta una promo con el envío puesto, **no** se hace
reponiendo el atajo: se sube el precio del pack por encima del umbral, o se
declara como regla propia con su spec, pensando antes qué pasa cuando ese pack
viaja a Ushuaia.

Lo cubre `src/lib/envio.test.js` → *"ninguna promo regala el envío: manda el
umbral"*, con el caso de Buenos Aires como test de regresión.

### Plazos
- **Producción**: 2 a 3 días hábiles (igual para todo destino, desde el pago).
- **Entrega Rosario**: 2 a 3 días hábiles.
- **Entrega interior**: 5 a 7 días hábiles (producción + correo).
- **Pedidos de 100 calcos o más: 3 a 5 días hábiles de producción** (Mariano,
  5/10/2026, spec 031 RF-P3), de cualquier producto, desde que se aprueba la
  vista previa y se acredita el pago. Lo dicen el carrito, el checkout, el mail
  al cliente y el FAQ (`shipping.produccionVolumen` / `produccionVolumenDesde`,
  espejado en `netlify/functions/lib/plazoProduccion.js`). Con 100+ no se da un
  total de entrega: los de arriba están armados con el plazo corto.
- Las calcos del pedido se cuentan desde el id de cada línea
  (`lib/plazoProduccion.js`): sueltas y personalizadas por unidad, Negocio y el
  pack x100 de a 100, la escala por la cantidad de su id; fijos y digitales no
  cuentan.
- ⚠️ **La entrega ya incluye la producción**: "Rosario 2 a 3" y "interior 5 a 7"
  son el total hasta la puerta. No se les suma la producción (el Plan de
  conversión del 20/11/2026 lo hizo y dio fechas de Navidad más tempranas de lo
  necesario).

### Fecha límite de Navidad 2026 (spec 042) — ✅ VIVA hasta el 18/12/2026
Último día para pedir y recibir antes del 24/12, confirmado por Mariano el
20/11/2026 (`NAVIDAD_2026` en `config/site.js`, corte 23:59 de Argentina):

| Destino | Pedidos comunes | 100 calcos o más |
|---|---|---|
| Interior | 10/12 | 4/12 |
| Envío en Rosario (y ciudades próximas) | 17/12 | 14/12 |
| Retiro en Rosario | 18/12 | 14/12 |

Días hábiles hacia atrás desde el 23/12, sin el feriado del 8/12 ni el 7/12 (el
taller no produce). Se ve en la tira de anuncios, la ficha, el carrito y el
checkout (la de la zona elegida), y cada una desaparece sola al vencer. No
habilita ningún descuento y no toca el mail de confirmación. Una fecha publicada
se puede adelantar, nunca atrasar.

### Vista previa (MUESTRA GRATIS) — pedidos de 100+
Desde el 5/10/2026 (spec 031, Mariano): con 100 calcos o más se manda una
**vista previa digital por WhatsApp antes de producir**, gratis, y se produce
cuando el cliente la aprueba. Se comunica como "MUESTRA GRATIS" aclarando
siempre que es digital. Con menos de 100 no hay vista previa y no se menciona.

Producción y entrega se comunican **por separado** a propósito: antes el interior
mostraba "producción: 5 a 7 días", que era un plazo de taller inflado.

---

## 6. Pedidos y pago

- **Sin pedido mínimo**: se puede comprar un solo calco (`minimumCalcos: 1`).
- Medios: **Mercado Pago** y **transferencia bancaria**.
- Id de pedido: `EPI-{timestamp}-{random}` (es el `external_reference` de MP).

### Transferencia bancaria
Datos que se muestran en el checkout y en el mail (`config/site.js →
bankTransfer`):
- CVU `0000003100088847424287`
- Alias `epicalcos.mp`
- Titular MARIANO ALEJANDRO JESUS CALANDRA
- Comprobante por WhatsApp al 3416806675

No hay confirmación automática: el pedido queda `pendiente_transferencia`, los
mails salen de inmediato y el comprobante se registra a mano.

### Estados (mapeo MP → CRM Notion)
`_notion.js → mapEstado()`

| Estado MP | Estado CRM |
|---|---|
| — (al iniciar checkout) | Checkout iniciado |
| `approved` | Pagado |
| `pending`, `in_process`, `authorized` | Pendiente |
| `rejected`, `cancelled`, `refunded`, `charged_back` | Rechazado |
| (lead del popup) | Lead 10% OFF |

---

## 7. Otras reglas

### Configurador de personalizados
`config/personalizados.js → ARCHIVO`
- **Alta al carrito explícita** ("Agregar al carrito") desde la spec 023, que
  crea **una línea por diseño** (`custom:{tamano}:{corte}:{id}`, la misma forma
  de siempre). No se habilita hasta que terminan las subidas: la línea nace con
  el link del archivo adentro.
- Formatos que suben a Cloudinary: png, jpg, jpeg, pdf, svg, ai. La zona de
  subida acepta además **webp**, que se convierte a PNG en el navegador
  (`ARCHIVO.formatosEntrada`); el preset de Cloudinary no cambia
- Peso máximo: **10 MB** por archivo
- Resolución mínima recomendada: **150 DPI**
- Máximo **100 archivos** por pedido (tope anti-abuso, no regla comercial)
- 4 subidas simultáneas a Cloudinary (con 50+ archivos, todas juntas se cuelgan)
- Cantidad por línea: 1 a 1.000

### Secciones despublicables
`HIDDEN_SECTIONS` (hoy **vacío**) — agregar un slug ahí saca la sección del nav,
menú, footer, Home, categorías, buscador, sitemap y feed de Meta, y hace que su
ruta redirija a `/categorias`. El código de la sección queda intacto.

### Popup de bienvenida (spec 026)
Captura el mail → guarda el lead en Notion + CRM interno → manda dos mails
(aviso interno y el cupón al cliente) → devuelve `EPICA10`, que queda en
`localStorage` (`epicalcos.welcomeCoupon`) para autocompletar el checkout.

Todo lo configurable está en `frontend/src/config/popup.js`.

| Regla | Valor |
|---|---|
| Dónde aparece | **Solo en el Home** (solo o a mano) |
| Cuándo abre solo | compu: 12 s en el sitio **o** 30 % de scroll · celular: 15 s **o** 50 % · o por intención (2 fichas vistas, una búsqueda, una categoría navegada) · o salida del mouse (compu, ≥ 5 s) |
| Piso | nunca antes de 5 s en el Home |
| No interrumpe | escribiendo, buscador o menú abiertos, carrito abierto, recién agregó un calco, pestaña oculta: espera y abre 3 s después |
| Frecuencia | 1 apertura automática por sesión · cerrado: 7 días · dejó el mail: 30 días (y nunca con el 10 % activo) · después de comprar: nunca |
| Sin storage (Instagram) | no abre solo; el acceso "🎁 10% OFF" del Home lo abre a mano |
| Paso 2 | no se cierra: código + Copiar + "¿Qué querés personalizar?" (Mate y Celular → `/categorias`, Termo → `/calcos-termo`, Notebook → `/calcos-notebook`) + "Elegir mis calcos" |
| El 10 % activo | acceso fijo "🎁 10% OFF activo" en la tienda (no en el pago ni en secciones sin descuento) y línea con el monto en el carrito |
| Después de comprar | el cupón **sigue** guardado y aplicándose |
| Interruptor | `POPUP_CONFIG.activo` |
| A/B | `popup_disparo` en `lib/experiments.js`, **apagado** (8 s vs 12 s vs solo scroll/intención) |

"Primer pedido" es copy: el sistema no verifica que sea la primera compra.

### A/B testing
`lib/experiments.js` — implementación propia, asignación síncrona (localStorage
+ hash FNV-1a), sin parpadeo.

**Regla dura: los experimentos son SOLO de presentación. Nunca se testea un
precio** — el servidor revalida contra `pricing.js` y un A/B de precios dejaría
a media tienda sin poder comprar. Se puede testear *cómo* se muestra un precio
(monto vs. porcentaje), nunca cuánto vale.

Activos: `ahorro_pack` (% vs $) y `guia_tamano` (colapsada vs abierta).

### Carrito abandonado
**Apagado por defecto.** Requiere `ABANDONED_CART_ENABLED=true`.
- Se registra cuando alguien escribe un mail válido en el checkout.
- Se **borra** al crear un pedido (en los dos caminos de compra).
- Recordatorio: 1 mail por carrito, a las 4 h del abandono (cron horario),
  hasta 72 h; después se purga sin escribir. Retención: 30 días.
- Máximo 25 mails por corrida.
- Opt-out con link firmado (HMAC), permanente.
- `ABANDONED_CART_TEST_EMAIL` = modo prueba: solo escribe a esa dirección.

### Cambios y devoluciones (spec 020, desde el 14/9/2026)
`config/site.js → devoluciones = { dias: 30 }`

Hasta el 14/9/2026 **no había devoluciones** (fallas: 7 días; errores de pedido:
48 h). Desde entonces, decisión de Mariano:

| # | Regla |
|---|---|
| D-1 | **30 días corridos desde que el cliente recibe el pedido** |
| D-2 | Por **cualquier motivo**, incluido "no me gustó" |
| D-3 | El cliente **devuelve** las calcos, **sin pegar** |
| D-4 | Entra todo lo de **catálogo** (calcos sueltas, packs, mayorista). Lo hecho con el archivo o las fotos del cliente —personalizados, Promo Negocio, Polaroid, tatuajes— **solo por falla**. Los archivos imprimibles no se devuelven |
| D-5 | El **envío de vuelta** lo paga el cliente, salvo falla o error nuestro |
| D-6 | **Reembolso** de lo pagado por los productos, por el mismo medio de pago, dentro de los 10 días hábiles de recibida la devolución. El envío original no se devuelve, salvo falla o error nuestro. **Se hace a mano** (panel de MP o transferencia) |
| D-7 | Falla de fabricación: reposición sin costo, avisando dentro de los 30 días |
| D-8 | Error en el pedido: se manda lo correcto sin costo, avisando dentro de los 30 días |
| D-9 | Se pide por WhatsApp o mail, con el número de pedido |
| D-10 | Cancelación: sin cambios (antes de producir, sí; en producción, no) |
| D-11 | Rige para todo pedido recibido en los últimos 30 días al publicarla |

⚠️ **El plazo es UN número** (`devoluciones.dias`) y lo leen cuatro lugares: la
tira de anuncios del header, `/politicas/cambios`, los Términos (§6) y el FAQ.
Ninguno lo escribe a mano; `lib/politicaDevoluciones.test.js` falla si alguno
vuelve a decir "no aceptamos devoluciones".

### Tira de anuncios del header (spec 020)
`config/site.js → anunciosVigentes(now)` · `components/AnnouncementBar.jsx`

Marquesina con cuatro respuestas a dudas de compra: envío gratis (los **dos**
umbrales), 2x1 en calcos de Argentina (**solo mientras el 2x1 está vivo**), los
días de garantía y el % por transferencia (10 %) con su condición (`TRANSFER_OFF`). Se ve
**también con banner de promo** y se recoge al scrollear.

Argentina se anuncia por el **2x1**, nunca por un %: la promo del 50 % venció el
19/8/2026 y, reactivada, se acumularía con el 2x1. Lo frena
`lib/anuncios.test.js`.

---

## 8. ⚠️ El espejo de precios — regla de oro

Estas reglas están escritas **dos veces**, a propósito:

| Frontend | Servidor |
|---|---|
| `frontend/src/config/pricing.js` | `netlify/functions/lib/pricing.js` |
| `frontend/src/config/site.js` (envíos) | `netlify/functions/lib/pricing.js` |
| `frontend/src/config/personalizados.js` | rama `custom` de `lib/pricing.js` |

El cliente calcula lo que muestra; el servidor **revalida y rechaza**.

**Si cambiás una y no la otra, todo checkout que toque esa regla se rechaza con
`price_mismatch`.**

Qué está espejado y hay que cambiar en ambos lados:
- `SIZES` / `SIZE_PRICES`
- `COUPONS` / `COUPON_BUNDLES` / `COUPON_ENDS_MS`
- `PROMO_3X2` (`endsAt`, `buy`, `pay`, `percentCap`)
- `PROMO_MAYORISTA_100` (`activa`, `endsAt`, `price`, `qty`, `sizes`)
- `PROMO_ARGENTINA` (`activa`, `categoria`, `discount`, `startsAt`, `endsAt`)
- `NEGOCIO.price`, `FIXED_PRICES`, `DIGITAL_PRICES`
- umbrales y costos de envío, ciudades `nearby`
- `BULK_THRESHOLD`, `BULK_DISCOUNT`, `MAX_STICKER_DISCOUNT`
- `PERSONALIZADOS_MIN`, `PERSONALIZADOS_DISCOUNT`
- `WHOLESALE_QTY`, `WHOLESALE_DISCOUNT`
- `ESCALA_VOLUMEN`, `ESCALA_ESCALONES`, `precioVolumen()` (spec 032)

Verificación:
```bash
npm test --prefix frontend
```
`promoPricing.test.js`, `envio.test.js` y `precioPersonalizados.test.js`
comparan ambos lados. **Un cambio de precio sin test verde no se deploya.**

---

## 9. Orden de aplicación de descuentos

Tal como lo hacen `CartContext.pricedItems()` y `validateAndPriceOrder()`:

```
0. anulaTodo = el cupón aplicado es un bundle O es `exclusivo`
      es el mismo predicado en los tres puntos de abajo

1. Precio base de la línea, según su id
      packs / negocio / fijos / digitales → precio final, FIN

2. Si hay agrupación N×M vigente (bundle del cupón, o promo 3x2 por fecha):
      keepFraction uniforme sobre las líneas elegibles (sticker + custom)
      un cupón `exclusivo` la anula: no hay agrupación

3. percentRate = min(volumen + cupón, cap)
      volumen = 0 si anulaTodo
      cupón  = 0 si anulaTodo, o si la promo 3x2 está corriendo
               (la promo no se combina con cupones, solo con transferencia)
      cap = 0.10 durante la promo 3x2 SI la promo realmente corre
            (o sea: promoActive && !anulaTodo), si no MAX_STICKER_DISCOUNT (0.90)
      con bundle aplicado, percentRate = 0

4. Por línea, si es de la categoría en promo Argentina:
      rate = min(percentRate + 0.50, 0.90)
      (no corre si anulaTodo)

5. Alcance del % fuera de agrupación: solo `sticker`
      …y también `custom` si el cupón trae `incluyeCustom`

6. precio = round(base × keepFraction × (1 − rate))
```

⚠️ El `cap` sigue a la promo **real**, no a la fecha. Si mirara solo
`promoActive`, un cupón exclusivo que cae dentro de una ventana de 3x2 quedaría
topeado al 10 % — daría 10 % en vez del 50 % prometido, por una promo que ni
siquiera se le está aplicando al pedido.

El N×M se aplica como **fracción uniforme** (`keepFraction`) y no como línea
negativa, porque Mercado Pago no admite ítems con precio ≤ 0. Así el precio por
unidad queda positivo y verificable idéntico en el servidor.

---

## 10. Preguntas abiertas

### Resueltas (Mariano, 11/8/2026)

1. ✅ **Promo mayorista (vence 14/8/2026)** — **se deja vencer.** No se extiende.
   Al pasar la fecha, los escalones x20 y x50 de `/armar-pack` vuelven solos y el
   pack mayorista retoma la regla de siempre (desde 100, 50 % off).
2. ✅ **`pack:personalizados` (mínimo 10, 10 % off)** — **sigue vivo y es
   intencional.** Las 10 unidades son el umbral para acceder al 10 % off, igual
   que en calcos sueltos. No es residual: convive a propósito con el
   configurador nuevo, que permite comprar desde 1 unidad **sin** descuento.

### Abiertas

`UNKNOWN / REQUIRES CONFIRMATION`

3. **Falta cargar `DIGITAL_LINK_PACK_STICKERS`** (y `DIGITAL_DELIVERY_SECRET`).
   El código de entrega ya está; sin esas variables no se entrega nada.
4. **Costos reales** de producción y envío: no están en el repo, así que no se
   puede validar margen de ninguna promo desde acá.
5. **`stock: 50`** en los JSON del catálogo es un valor fijo para el feed de
   Meta. ¿Se controla stock real en algún lado?
