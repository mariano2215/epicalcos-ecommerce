# DATABASE — EPICALCOS

Persistencia **real** del proyecto, verificada contra el código el 11/8/2026.

---

## 0. Resumen: no hay base de datos

**No existe base de datos relacional, ni ORM, ni migraciones, ni schema.**
No hay Postgres, MySQL, MongoDB ni Supabase en el código de producción.

> Nota: existe `.netlify/db/` en el disco (un Postgres local que crea la CLI de
> Netlify). **No está versionado, no se usa desde el código y no hay ninguna
> conexión a base de datos en todo el repo.** Es un artefacto de la CLI.

La persistencia se reparte en cuatro lugares:

| Dónde | Qué guarda | Tipo | Durabilidad |
|---|---|---|---|
| **Netlify Blobs** | pedidos, carritos abandonados, opt-out | KV (JSON por clave) | persistente |
| **JSON estáticos** | catálogo de productos | archivos en el repo | versionado |
| **Navegador** | carrito, cupón, experimentos, recientes | localStorage / sessionStorage | por dispositivo |
| **Notion** | CRM de pedidos y leads | externo | ver `docs/integrations.md` |

---

## 1. Netlify Blobs

Almacén clave-valor incluido en Netlify Functions. En Netlify las credenciales
se inyectan solas — salvo cuando no, que es lo que viene pasando en runtime
desde julio de 2026: `getStore()` tira `MissingBlobsEnvironmentError`, los catch
de cada store lo tapan y todo el flujo se cae en silencio (`getOrder` devuelve
null y listo).

Por eso los **dos** stores (`orderStore.js` y `abandonedStore.js`) admiten
configuración manual con `NETLIFY_BLOBS_SITE_ID` + `NETLIFY_BLOBS_TOKEN` (un PAT
con acceso al sitio). Tienen que tener el mismo fallback o se arregla la mitad:
lo tenía solo `abandonedStore.js`, así que cargar las variables habría
recuperado los carritos y dejado los pedidos igual de rotos. Lo cuida
`src/lib/blobsFallback.test.js`.

> **⏰ El PAT vence.** El vigente se generó el 29/12/2026 con vigencia de 90
> días: **vence el 29/3/2027**. Renovarlo una semana antes, no el día:
> Netlify → User settings → Applications → Personal access tokens → crear uno
> nuevo → pegarlo en `NETLIFY_BLOBS_TOKEN` (env vars del sitio, scope
> Functions) → redeployar → revocar el viejo → **actualizar esta fecha**.
> Si vence, el canario avisa ese mismo día, pero desde ese momento hasta que se
> renueve no se guarda ningún pedido.

Comprobación en 5 segundos, sin efectos:

```bash
curl -s -X POST https://epicalcos.com/api/track-cart -H "Content-Type: application/json" \
  -H "Origin: https://epicalcos.com" \
  -d '{"email":"diag@example.com","items":[{"id":"x","name":"probe","quantity":1,"price":1}],"total":1}'
```

`store_error` = Blobs caído · `tracked:true` = anda · `disabled` = falta la env
var. Ojo: `netlify blobs:list` NO sirve para descartarlo — el CLI usa su propio
token y lee bien aunque el runtime falle.

Desde el 2/9/2026 hay un **canario** que hace este ida y vuelta solo, 1 vez por
día (`netlify/functions/canario-blobs.js`): escribe una clave de prueba en
`orders`, la lee, la compara y la borra. Si algo falla manda UNA alarma por día
a la casilla interna con la etapa exacta y cómo arreglarlo. Cuando todo anda no
manda nada. Alcanza con probar un store porque los dos comparten credenciales y
helper.

**Tres stores**, sin relaciones entre sí (no hay joins ni claves foráneas):

### 1.1 Store `orders`
`netlify/functions/lib/orderStore.js`

**Clave**: `orderId` (`EPI-{timestamp}-{random}`) — el mismo `external_reference`
que se manda a Mercado Pago.

**Valor** (pedido de Mercado Pago):
```js
{
  orderId: "EPI-1754920000000-a3f9x",
  createdAt: "2026-08-11T13:00:00.000Z",   // ISO
  preferenceId: "…",                        // id de la preferencia de MP
  payer:   { name, email, phone, address },
  shipping:{ method, methodValue, city, province, zipCode, comments, cost },
  items:   [ { id, title, quantity, unit_price, currency_id } ],  // incluye 'shipping'
  itemsTotal: 0,                            // sin el envío
  total: 0,                                 // itemsTotal + envío
  tracking: { fbp, fbc, clientIp, userAgent },   // señales para Meta CAPI

  // se agregan después, desde el webhook:
  notifiedAt: "…",                          // marca de deduplicación de mails
  payment: { id, status, amount }
}
```

**Valor** (pedido por transferencia — mismo store, forma ligeramente distinta):
```js
{
  orderId, createdAt,
  paymentMethod: "transferencia",
  status: "pendiente_transferencia",
  notionPageId: "…",
  payer, shipping, items, itemsTotal, total
}
```
No lleva `preferenceId` ni `tracking` (no pasa por MP ni por el píxel del
checkout).

**Ciclo de vida**
```
create-preference / create-order-transfer   → setJSON(orderId, order)
mercadopago-webhook                         → getOrder(orderId)
                                            → markNotified(orderId, payment)
```

- **Nunca lanza**: si Blobs falla, loguea y sigue. El webhook tiene un fallback
  que reconstruye lo esencial desde la metadata del pago.
- **No hay purga**: los pedidos se guardan indefinidamente.
  `UNKNOWN / REQUIRES CONFIRMATION` — no hay política de retención definida.
- El pedido guardado es lo que alimenta el mail al cliente, el mail interno y el
  Purchase de Meta CAPI.

### 1.2 Store `abandoned-carts`
`netlify/functions/lib/abandonedStore.js`

**Clave**: el **email normalizado** (minúsculas, sin espacios). Una persona = un
carrito: si vuelve y arma otro, se pisa el anterior en vez de acumular dos y
mandarle dos mails.

**Valor**:
```js
{
  email: "cliente@mail.com",       // normalizado
  nombre: "Nombre" | null,
  items: [ { name, quantity, price, image } ],   // máx. 40, solo para el mail
  total: 0,
  units: 0,
  updatedAt: "ISO",
  notifiedAt: "ISO"                // solo si ya se le mandó el recordatorio
}
```

Guarda **lo mínimo** a propósito: nada de direcciones ni teléfonos. Este registro
puede quedar días en Blobs.

**Ciclo de vida**
```
track-cart        → guardarCarrito(email, datos)      (mail válido en el checkout)
create-preference │
create-order-…    → borrarCarrito(email)              ⚠️ en AMBOS caminos
abandoned-cart    → listarCarritos() → marcarNotificado() | purgar()
unsubscribe       → darDeBaja(email) → también borra el carrito
```

`notifiedAt` **no se arrastra** al pisar el registro: si la persona volvió y armó
un carrito nuevo, es un abandono nuevo y puede recibir su recordatorio.

**Retención**: 30 días (`RETENCION_DIAS`), purgado por el cron horario.

> ⚠️ El borrado al comprar es la parte más delicada de todo esto: mailear a
> alguien que ya compró es el error más caro del flujo. Por eso el borrado vive
> en los **dos** caminos de creación de pedido y no en un solo lugar.

### 1.3 Store `abandoned-optout`

**Clave**: email normalizado. **Valor**: `{ at: "ISO" }`.

Baja permanente de los recordatorios. Se consulta antes de guardar un carrito y
otra vez antes de cada envío.

**`consultarBaja()` distingue dos motivos** de "no": baja voluntaria vs. fallo
del store. Confundirlos ya costó caro — antes el `catch` devolvía `true`, así
que un fallo de Blobs se presentaba como baja voluntaria: `track-cart`
respondía `opted_out` a todo el mundo, no se guardaba ningún carrito y no salía
ningún recordatorio, sin un solo error a la vista.

`estaDadoDeBaja()` **falla cerrado** (si no se puede leer, no se manda).

---

## 2. Catálogo de productos — JSON estáticos

El catálogo **no está en una base de datos**: son archivos versionados en
`frontend/public/data/`, servidos por el CDN y pedidos por `fetch` bajo demanda.

### `catalog.json` — índice de categorías
```json
[ { "slug": "argentina", "count": 129, "cover": "/stickers/argentina/<nombre>-1.webp" } ]
```
**72 categorías**, ordenadas alfabéticamente por slug.

### `<categoria>.json` — diseños de una categoría
Un archivo por categoría (72 en total):
```json
[ { "id": "anime-20", "file": "/stickers/anime/goku-nino-silueta-dragon-ball-20.webp",
    "sku": "000020", "stock": 50, "fondo": 1,
    "nombre": "Goku Niño Silueta Dragon Ball",
    "slug": "goku-nino-silueta-dragon-ball",
    "tags": ["dragon ball", "dbz", "anime", "manga"],
    "alt": "Calco de Goku Niño Silueta Dragon Ball, categoría Anime" } ]
```
**6.746 diseños** en total (11 códigos QR se borraron el 26/12/2026).

- `id` = `{slug}-{n}`. **Es la clave del sistema de precios**: el servidor deriva
  de acá la categoría (quitando el último `-{número}`) para la promo por
  categoría.
- `file`: el archivo se llama como la ficha, con el número al final. Una dirección
  vieja (`/stickers/anime/20.webp`) redirige sola (function `ficha`).
- `fondo: 1` = la imagen no es transparente: en la tarjeta va de borde a borde.
- `sku` = SKU estable del catálogo de Meta, **append-only** (no se renumera).
- `nombre`, `slug`, `tags` y `alt` (spec 048) son opcionales. Sin ellos el diseño
  se ve "Anime #20", su URL es `/producto/anime/20` y no se indexa. **No se editan
  acá**: salen de `scripts/data/nombres.json`.
- `canonica` (solo en los 93 repetidos): la URL del original.
- El `#20` es el número del diseño **dentro de la categoría**, y es con lo que el
  taller busca el archivo. No cambia. Puede haber huecos: los 39 Mickey y Minnie
  pasaron de Rosario Central (74–113) a Disney (234–272) el 26/12/2026.
- `stock: 50` es un **valor fijo para el feed de Meta**, no un inventario real.

### Otros archivos de datos
| Archivo | Qué es |
|---|---|
| `skus.json` | registro append-only de SKUs (166 KB) |
| `meta-catalog.csv` | feed de producto para Meta Commerce Manager (2,3 MB) |
| `aliases.json` | alias del buscador |
| `nuevas-catalogo.json` | lote de diseños nuevos |
| `duplicados.json` | diseños que están en dos carpetas: `archivo duplicado → canónico` |
| `buscador.json` | nombres y palabras clave de todos los diseños, para el buscador. Baja al tocarlo (~100 KB comprimido; tope 150) |
| `mudados.json` | diseños que cambiaron de categoría: `clave vieja → clave nueva`. Lo lee la function `ficha`. Solo se le agregan filas |

### El registro de nombres (`scripts/data/nombres.json`)
Fuente de verdad de los nombres (spec 048). Una entrada por diseño
(`"anime/20"`), con `estado` (`propuesto` · `aprobado` · `rechazado`), `nombre`,
`tags`, `alt` y `marca` (si nombra algo de un tercero). **Solo lo `aprobado` llega
al sitio.** Se maneja con `scripts/nombres.mjs`; los sinónimos de los tags están
en `scripts/data/sinonimos.json`.

**Corregir un nombre:**
```bash
node scripts/nombres.mjs corregir anime/20 "Nombre nuevo"
node scripts/nombres.mjs aprobar
node scripts/renombrar-stickers.mjs && python3 scripts/build-redes.py && node scripts/build-duplicados.mjs
node scripts/build-catalog.mjs && node scripts/build-portadas.mjs && node scripts/build-meta-feed.mjs
```
La URL vieja redirige sola a la nueva: se resuelve por el número.

### Cómo se regenera
Scripts manuales en `/scripts` (Node, no corren en el build):
```
import-catalogo-completo.mjs → ⛔ solo para un reemplazo total (ver abajo).
                              RECONSTRUYE todo el catálogo desde iCloud:
                              convierte a .webp, deduplica por contenido y
                              reescribe src/data/categories.js
enderezar-stickers.py → gira los que vinieron acostados (lista en scripts/data/enderezados.json)
encuadrar-stickers.py → agranda los dibujos chicos, con fondo gris o transparente (Python + Pillow)
nombres.mjs agregar   → suma los nombres de los diseños nuevos; después `aprobar`
renombrar-stickers.mjs → el archivo pasa a llamarse como el diseño
build-duplicados.mjs  → duplicados.json
build-catalog.mjs     → catalog.json, los <categoria>.json y buscador.json
build-redes.py        → public/redes: cada diseño sobre gris, para Meta y WhatsApp (en JPG, un recorte sale sobre negro)
build-portadas.mjs    → portadas.json (qué diseños sirven de tapa)
build-meta-feed.mjs   → asigna SKUs estables + stock, genera el CSV de Meta
generate-sitemap.mjs  → los tres sitemaps  (este SÍ corre en el prebuild)
optimize-images.mjs   → optimización de imágenes

Van en ese orden (salvo los dos últimos). `import-catalogo.mjs` e
`import-category-full.mjs` son los importadores viejos (una categoría por vez,
dedupe por número de archivo): siguen ahí pero para el lote actual seguí
"Sumar un diseño nuevo con nombre", más abajo.
```

⛔ **`import-catalogo-completo.mjs` renumera todo**, y los nombres, los SKUs y las
URLs van por número: correrlo deja cada nombre sobre otro dibujo. Si algún día se
reemplaza el catálogo entero, hay que volver a nombrarlo.

**Borrar un diseño**: el `.webp` y su renglón de `nombres.json`, y regenerar desde
`build-duplicados`. **No se renumeran los demás** ni se toca `skus.json`.

**Sumar un diseño nuevo con nombre**: dejar el `.webp` en
`public/stickers/<categoria>/<n>.webp` con el número que sigue, y escribir los
nombres en un JSON (`{"anime/119": "Nombre"}`):
```bash
python3 scripts/enderezar-stickers.py --sumar <categoria>/<n> <grados>   # solo si vino acostado
python3 scripts/enderezar-stickers.py
python3 scripts/encuadrar-stickers.py
node scripts/nombres.mjs agregar nuevos.json && node scripts/nombres.mjs aprobar
node scripts/renombrar-stickers.mjs && python3 scripts/build-redes.py && node scripts/build-duplicados.mjs
node scripts/build-catalog.mjs && node scripts/build-portadas.mjs && node scripts/build-meta-feed.mjs
npm test
```
Los nombres los pone Claude mirando el diseño, en la misma sesión en que se sube.

**Consecuencia operativa**: agregar productos es un cambio de código + commit +
deploy. No hay panel para cargar productos.

### Metadata de categorías
`frontend/src/data/categories.js` — nombre, emoji y orden de cada categoría, más
`SPECIALS` (personalizados, mayorista, negocio, tatuajes, polaroid), filtrado por
`HIDDEN_SECTIONS`.

---

## 3. Estado en el navegador

### localStorage
| Clave | Qué guarda | Dónde |
|---|---|---|
| `epicalcos.cart.v2` | el carrito completo (array de líneas) | `CartContext` |
| `epicalcos.welcomeCoupon` | cupón del popup, para autocompletar el checkout. `{ code, emitidoEn }`; desde la spec 026 el popup lo guarda como `{ code }` (sin ventana) | `config/pricing.js`, `lib/cuponVentana.js` |
| `epicalcos.popup.v1` | cuándo vio, cerró, dejó el mail o compró (frecuencia del popup, spec 026) | `lib/popupEstado.js` |
| `epicalcos.welcomePopup.seen` | lo que guardaba el popup anterior (`'1'`). Se lee una vez para migrar y **no se borra** | `lib/popupEstado.js` |
| `epicalcos.exp.v1` | asignación de variantes A/B + id de visitante | `lib/experiments.js` |
| — | categorías recientes | `lib/recientes.js` |
| — | tamaño elegido para la grilla | `lib/tamanoElegido.js` |
| — | datos de advanced matching de Meta | `lib/advancedMatching.js` |

### sessionStorage
| Clave | Qué guarda | Por qué |
|---|---|---|
| `epicalcos.purchase.v1` | pedido ya preciado (ítems, envío, total, cupón) | sobrevive al redirect a Mercado Pago; se **lee y borra** en `/pago-exitoso` para no duplicar el evento |
| `epicalcos.popup.sesion.v1` | inicio de la visita, si el popup ya se abrió solo, fichas vistas (rutas), búsqueda y categoría (spec 026) | "una apertura automática por sesión" tiene que aguantar una recarga, y las señales de interés son de esta visita |
| `epicalcos.customSpec` | spec de los personalizados | CTA de WhatsApp en `/pago-exitoso` |
| `epicalcos.personalizados.borrador.v1` | tamaño, corte, copias, instrucciones y los diseños **ya subidos** (con su link de Cloudinary) que todavía no se agregaron al carrito | que el cliente no pierda sus diseños si navega o refresca (spec 023). Lo que se estaba subiendo no se guarda. `sessionStorage` y no `localStorage`: un archivo de hace una semana no tiene que aparecer solo |

### Forma de una línea del carrito
No hay schema declarado; esta es la forma real que arma el `CartContext`:
```js
{
  id: "sticker:frases-25:6cm",      // ★ el servidor reprecia desde acá
  type: "sticker" | "pack" | "custom" | "negocio" | "fixed" | "digital",
  name: "Positive Energy · Frases #25 · 6 cm",  // antes de la spec 048: "Frases #25 · 6 cm"
  category, categoryLabel, image,
  catalogSku: "000326",             // SKU de Meta
  size: "6cm",
  basePrice: 1600,                  // precio de LISTA
  quantity: 1,
  envioGratis: true,                // solo packs; el servidor NO lo cree
  meta: { … }                       // adjuntos (ej. fotos de Polaroid)
}
```

**Migración de carritos guardados**: `esCustomViejo()` descarta al hidratar las
líneas del configurador viejo (`custom:{material}:{tamano}:{corte}:{ts}`,
material PRIMERO). Sin eso, una línea sobreviviente en el localStorage de
alguien haría que el servidor rechazara **todo** su checkout. Es el precedente
a seguir ante cualquier cambio de forma de las líneas.

⚠️ **Enmienda 22/9/2026** (spec 023, selector de material): la línea `custom:`
volvió a ganar el material, pero DESPUÉS de tamaño/corte y ANTES del id del
diseño — `custom:{tamano}:{corte}:{material}:{ts}` (el formato de 4 tramos
sin material sigue siendo válido: se interpreta como Vinilo Blanco). El
chequeo de `esCustomViejo()` dejó de contar tramos y pasa a validar que
`parts[1]` sea un tamaño real, que distingue los dos formatos sin confundirlos.
El Vinilo Holográfico agrega, además, una línea propia `fixed:material-holografico:{ts}`
(recargo fijo por diseño, quantity 1) — no es parte de la línea `custom:`.

⚠️ **Enmienda 26/9/2026** (spec 023, holográfico en packs de 100): ya no hay
`custom:` holográficas. El holográfico es UNA línea por tanda,
`negocio:vinilo-holografico:{tamano}:{ts}` (quantity 1, `meta.archivos` con
todos los diseños), + su `fixed:material-holografico:{ts}`. Al hidratar,
`purgarLineasRetiradas()` descarta las `custom:` holográficas del 22–26/9
junto con su recargo (mismo precedente que `esCustomViejo()`).

---

## 4. Entidades y relaciones

No hay claves foráneas ni integridad referencial. Las relaciones son por
convención:

```
 Pedido (Blobs: orders)
   │  clave: orderId = external_reference de MP
   ├── payer          (embebido, no hay tabla de clientes)
   ├── shipping       (embebido)
   ├── items[]        (embebido)
   │      └── id → parseado por lib/pricing.js para reprecio
   │      └── catalogSku → SKU del feed de Meta
   ├── notionPageId ──────→ página del CRM Notion
   ├── preferenceId ──────→ preferencia de Mercado Pago
   └── payment.id ────────→ pago de Mercado Pago

 Carrito abandonado (Blobs: abandoned-carts)
   └── clave: email  ←→  Opt-out (Blobs: abandoned-optout), misma clave

 Diseño (JSON estático)
   └── id "{slug}-{n}"  →  categoría (regex)  →  promo por categoría
   └── sku              →  producto en el catálogo de Meta
```

**No hay entidad "cliente"**: los datos del comprador se copian embebidos en cada
pedido. La unificación por email ocurre fuera de este repo (Notion y el CRM
interno).

---

## 5. Consistencia y fallos

Todas las escrituras a Blobs **capturan sus propios errores y nunca lanzan**: el
checkout tiene que seguir funcionando aunque falle la persistencia.

Consecuencias de diseño:

| Si falla | Qué pasa |
|---|---|
| `saveOrder` | El webhook reconstruye lo esencial desde `payment.metadata`. Se pierden los comentarios largos y los links de Cloudinary. |
| `crearLeadEnCRM` (Notion) | El checkout sigue. El webhook crea la fila desde los datos del pago (`fallback`). |
| `notifyCrm` (CRM interno) | No-op silencioso. Timeout de 3 s para no bloquear el checkout. |
| `borrarCarrito` | Riesgo de mandarle un recordatorio a alguien que ya compró. |
| Blobs completo | El pedido igual se crea en MP y el cliente puede pagar. |

**Deduplicación**
- Mails: `notifiedAt` en el pedido (MP reintenta el webhook varias veces).
  Solo se marca si el mail interno salió — si Resend falló, el reintento vuelve
  a intentarlo en vez de perder el pedido para siempre.
- Meta CAPI: `event_id = purchase-{orderId}`, el mismo que dispara el píxel.
- CRM interno: `X-EPICALCOS-Idempotency-Key`.
- Recordatorio de carrito: `notifiedAt` (1 mail por carrito).

**No hay transacciones.** Cada escritura es independiente; un fallo parcial deja
el sistema en estado mixto (ej. pedido en Blobs pero no en Notion). El diseño lo
acepta a propósito: ninguna integración puede bloquear una venta.

---

## 6. Preguntas abiertas

### Resueltas (Mariano, 11/8/2026)

1. ✅ **Retención de `orders`** — **se conservan siempre.** La ausencia de purga
   es intencional, no un olvido: el historial de pedidos se guarda
   indefinidamente. No hay que agregar ninguna política de expiración.

   > ⚠️ Consecuencia a tener presente: `orders` acumula PII (nombre, email,
   > teléfono, dirección) sin vencimiento. Si algún día hace falta responder a
   > un pedido de supresión de datos, hoy no hay mecanismo (ver punto 5).

### Abiertas

`UNKNOWN / REQUIRES CONFIRMATION`

2. **Backup de Blobs**: no hay ninguno en el repo. ¿Existe fuera? Con retención
   indefinida, la ausencia de backup pesa más.
3. **Volumen actual**: cuántos pedidos hay guardados hoy — no se puede saber
   desde el repo.
4. **`.netlify/db/`**: confirmar que es solo un artefacto de la CLI y que no hay
   planes de Netlify DB.
5. **Derecho de supresión (datos personales)**: no hay mecanismo para borrar los
   datos de un cliente de `orders` a pedido.
