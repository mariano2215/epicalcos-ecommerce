# Design — Diseños con nombre que se pueda buscar (en el sitio y en Google)

| | |
|---|---|
| **Spec** | `048-nombres-buscables` |
| **Requirements** | [`requirements.md`](requirements.md) |
| **Fecha** | 15/12/2026 |
| **Estado** | `READY FOR REVIEW` — ⛔ no autoriza la implementación |

> **Este documento define CÓMO se implementará.** Está escrito con las
> recomendaciones de `requirements.md` §0 (P-1 = A, P-2 = B, P-3 = B, P-4 = A,
> P-5 = Opus 5.5). Si alguna cambia, se ajusta acá antes de implementar. Las
> secciones que dependen de cada decisión lo dicen.

---

## 0. Hallazgos del discovery

Leído sobre `origin/main` en `05799dc8` (15/12/2026).

| # | Hallazgo | Dónde |
|---|---|---|
| H-1 | **Google recibe el Home en cada ficha.** `curl https://epicalcos.com/producto/anime/20` devuelve `<title>EPICALCOS · Calcos premium…`, `<link rel="canonical" href="https://epicalcos.com/">` y `<div id="root"></div>`. `index.html` es el fallback de **todas** las rutas (`/* /index.html 200`) y trae el canonical del Home escrito a mano. `useSeo` lo corrige, pero solo después de correr el JavaScript. Las 72 categorías del sitemap tienen el mismo defecto | `frontend/index.html:8-18`, `lib/seo.js:31` |
| H-2 | **Una ficha inexistente devuelve 200** (`/producto/anime/99999` → 200 con el Home). El SPA recién redirige en el navegador | `routes/Producto.jsx:178` |
| H-3 | **El prerender ya existe y es genérico.** `lib/prerender.js → prerenderRuta(indexHtml, {...})` es una función pura que reescribe head y `#root`. `scripts/prerender.mjs` (postbuild) la usa para `/personalizados` y **nunca corta el build**: si falla, copia `index.html`. Netlify sirve `dist/personalizados.html` en `/personalizados` porque un archivo existente le gana al fallback del SPA. Está verificado en producción (spec 023) | `lib/prerender.js`, `scripts/prerender.mjs` |
| H-4 | La rama sin publicar `feat/034-b2b-conversion` generaliza `prerender.mjs` a una lista `RUTAS` (personalizados, negocio, mayorista), con un try/catch por ruta. **Es el mismo patrón que necesita esta spec**: el que se mergee segundo rebasa sobre el primero | `git show feat/034-b2b-conversion:scripts/prerender.mjs` |
| H-5 | **"Categoría #N" se arma en 10 lugares** con la misma plantilla | `Producto.jsx:92,106` · `Category.jsx:55,84` · `FeaturedStickers.jsx:67` · `PackBuilder.jsx:229,423` · `lib/sugerencias.js:99` · `LandingUso.jsx:76` · `build-meta-feed.mjs:148` |
| H-6 | `build-catalog.mjs` relee el manifest y **preserva** `sku`/`stock`, y pisa todo lo demás. `build-meta-feed.mjs` reescribe cada manifest con `{ ...it, sku, stock }` y **sí** conserva los campos extra | `build-catalog.mjs:52-66`, `build-meta-feed.mjs:154` |
| H-7 | El buscador global matchea **categorías** (nombre, slug y `aliases.json`), nunca diseños. Lo dice el propio comentario de `suggest()`: *"los archivos no tienen nombre ni tags… por eso el motor matchea categorías y no diseños"*. El de la categoría filtra por `name.includes(term)`, o sea por "Anime #4" | `lib/searchCatalog.js:160`, `Category.jsx:59` |
| H-8 | `productJsonLd` usa `sku: product.id` ("anime-20", no el SKU de Meta) y arma `offers.url` con el número. Solo lo importa `Producto.jsx` | `lib/seo.js:93-104` |
| H-9 | El sitemap **excluye las fichas a propósito**: *"hoy son #1, #2… sin nombre real (thin content). Se suman en Fase 2"* | `scripts/generate-sitemap.mjs:7` |
| H-10 | **El taller depende del número.** El mail del pedido y el CRM muestran solo `title` de cada ítem (`itemsText`/`itemsHtml`). Ese `title` es el `name` de la línea del carrito ("Anime #20 · 6 cm"). Tope del servidor: `MAX_TITLE_LENGTH = 150` | `netlify/functions/lib/notify.js:228,245`, `lib/pricing.js:614` |
| H-11 | `CartContext.addSticker` arma `name: \`${sticker.name} · ${sizeLabel(size)}\``. El id de la línea es `sticker:{id}:{tamaño}` y el precio sale del id, **no del nombre**. Cambiar el nombre no toca el precio | `context/CartContext.jsx:245-257` |
| H-12 | `duplicados.json`: **94 pares** de dibujos repetidos entre categorías (archivo → canónico) | `public/data/duplicados.json` |
| H-13 | Catálogo de Meta vivo (`1089709717209079`, business Epicalcos): **4 productos rechazados** por política de publicidad, los 4 de Nike (`008020`, `008024`, `008029`, `008043`), y 2 con error de imagen. Consultado el 15/12/2026 por la API de Meta | Commerce Manager |
| H-14 | Las redirecciones van en `netlify.toml` **y** en `_redirects`. Cada uno termina con su `/*`, así que una regla en un solo archivo no se aplica nunca. `redirects.test.js` verifica que digan lo mismo y que el fallback sea la última regla. `netlify dev` no corre acá: las redirecciones se prueban con `curl` contra producción | `netlify.toml`, `public/_redirects`, `lib/redirects.test.js` |
| H-15 | Las functions **no importan** de `frontend/src`: usan espejos con test (`notify.js`, `regaloCyber.js`, `contacto.js`) | `netlify/functions/**` |
| H-16 | Los links a fichas se arman en `StickerCard.jsx:41`, `Producto.jsx:214,217,422`, `seo.js:103` y el feed. `popupEstado.js` guarda rutas de ficha en `localStorage` (`/producto/boca/3`) | — |
| H-17 | El buscador del Home ya es un combobox accesible (`role="combobox"`, `listbox`, `option`) | `components/BuscadorCalcos.jsx:142-161` |
| H-18 | El término de búsqueda viaja al `dataLayer` sin recorte (`trackSearch`, `trackSearchNoResults`) | `lib/analytics.js:484-494` |
| H-19 | Specs previas: **018** (`DRAFT`, 7/9/2026) diseñó el registro `nombres.json`, el script con la API y el piloto, y decidió no cambiar URLs. **046** (`READY FOR REVIEW`) pidió nombres para 300 diseños, "sin marcas ajenas". Ninguna está implementada (no existe `nombres.json`) | `specs/018-*`, `specs/046-*` |

**Comentarios que esta spec contradice, y por qué ya no aplican:**
- `generate-sitemap.mjs:7` ("los productos no se incluyen todavía… thin
  content"): se incluyen **solo** los que tienen nombre aprobado, que es
  exactamente la condición que ponía el comentario.
- `searchCatalog.js:160` ("no hay forma de matchear un diseño suelto"): ahora
  la hay. El comentario se reescribe, no se borra: sigue siendo cierto para los
  diseños sin nombre.
- La decisión RN-2 de la 018 ("las URLs no cambian") la revisa P-1. Ver
  `requirements.md` §0.

---

## 1. Arquitectura propuesta

```
 frontend/public/stickers/<cat>/<n>.webp
              │
              ▼
 scripts/nombrar-disenos.mjs ──(Claude API · Message Batches · fetch)──┐
              │                                                         │
              ▼                                                         │
 scripts/data/nombres.json   ◄── propuestas (estado: propuesto) ◄───────┘
   (registro, fuente de verdad, NO publicado)
              │  scripts/nombres-revision.mjs exportar → CSV → Google Sheets
              │  (revisión humana)                   importar ← CSV ←┘
              ▼
 scripts/data/nombres.json   (estado: aprobado)
              │
              ├─► build-catalog.mjs ─► public/data/<cat>.json  (+ nombre, slug, tags, alt)
              │                     └► public/data/buscador.json (índice liviano)
              └─► build-meta-feed.mjs ► public/data/meta-catalog.csv (title, description, link)
                                    (commit — el build de Netlify NO corre estos scripts)
 ───────────────────────────────── Netlify build ─────────────────────────────────
  prebuild   generate-sitemap.mjs → sitemap.xml (índice) + sitemap-paginas.xml + sitemap-fichas.xml
  build      vite build
  postbuild  prerender.mjs → dist/producto/<cat>/<slug>-<n>.html   (6.757 fichas)
                           → dist/categoria/<cat>.html             (72 categorías)
                           → dist/personalizados.html              (como hoy)
 ──────────────────────────────────── runtime ────────────────────────────────────
  /producto/anime/goku-super-saiyajin-20  → archivo estático (CDN)       200
  /producto/anime/20  (sin archivo)        → regla /producto/* → function ficha → 301
  SPA: tarjetas/ficha leen nombre del manifest; el buscador baja buscador.json al usarse
```

### Decisiones y alternativas descartadas

| # | Decisión | Alternativa descartada | Por qué |
|---|---|---|---|
| D-1 | **Registro aparte** `scripts/data/nombres.json`, con clave `"<cat>/<num>"` (la misma de `skus.json`) | Escribir los nombres directo en `public/data/<cat>.json` | `build-catalog` pisa el manifest entero en cada corrida (H-6). Es el mismo accidente que casi le pasa a los SKUs |
| D-2 | El registro vive **fuera de `public/`** | Al lado de `skus.json` | Tiene propuestas sin aprobar, confianza y una lista "diseño → marca de quién", y nada de eso tiene por qué ser público. Al manifest llega solo lo aprobado y visible: nombre, slug, tags y alt |
| D-3 | **Slug derivado del nombre + número al final**, calculado en `build-catalog` y guardado en el manifest | Slug sin número; slug guardado en el registro | Con el número, la URL es única aunque se repita el nombre, y un nombre corregido no rompe el link viejo: se resuelve por el número y se redirige (RF-U3). Calcularlo en el build deja una sola fuente: la function y el front leen `item.slug` y no necesitan un espejo del slugify (H-15) |
| D-4 | **HTML estático por ficha y por categoría en el postbuild**, con `prerenderRuta()` (H-3) | (a) No prerenderizar: Google ejecuta JS; (b) Netlify Function que arma el HTML en cada pedido; (c) Edge Function | (a) Google renderiza JS, pero el HTML inicial declara canonical = Home, y Google puede quedarse con esa señal ("Duplicada: Google eligió otra canónica"). Además, WhatsApp, Instagram y el rastreador de Meta no corren JS. (b) Arranque en frío de 200-500 ms en la página donde aterrizan los anuncios. (c) Es un runtime nuevo (Deno) que no se puede probar acá: `netlify dev` no corre (H-14). Queda como alternativa si el deploy se vuelve lento (§5.4) |
| D-5 | **Una sola regla** `/producto/*  /.netlify/functions/ficha  200`, que Netlify solo aplica cuando **no** hay archivo (regla no forzada) | 6.757 reglas `301`, escritas en los dos archivos | 13.500 líneas espejadas a mano, una regla nueva por cada diseño y por cada corrección de nombre. Con una regla, el archivo estático manda, y la function solo atiende lo que no existe: URLs viejas, nombres viejos y números borrados |
| D-6 | **Índice del buscador aparte** (`buscador.json`), descargado la primera vez que alguien usa el buscador | Hornearlo en el bundle | Son ~140 KB comprimidos sobre un Home que es eager por LCP (regla 12). Así el Home no paga nada |
| D-7 | **Revisión en Google Sheets** por CSV, con `=IMAGE()` | Una página de revisión propia; revisar en una sesión de Claude | La planilla ya es la herramienta de Mariano (pestaña PEDIDOS). Sirve en el celular y la puede usar otra persona del equipo. No hay que construir ni mantener nada |
| D-8 | La API se llama con **`fetch` nativo** (Node 20) y la **Message Batches API** | SDK oficial `@anthropic-ai/sdk` como devDependency del script | Regla 10: el stack del servidor es deliberadamente chico, y la 018 ya había elegido `fetch`. El SDK daría reintentos y tipos, pero acá son ~200 líneas sin streaming ni herramientas. Si Mariano prefiere el SDK, es una devDependency que no entra al bundle (anotarlo en §11 al cambiarlo) |
| D-9 | Las fichas **sin** nombre se generan igual, pero con `noindex,follow` | No generarlas; indexarlas todas | No generarlas deja esas URLs con el canonical del Home (H-1). Indexar 6.757 páginas casi idénticas le resta calidad al sitio |
| D-10 | Las copias (H-12) llevan **canonical al original** | `noindex` en la copia | El canonical concentra señales en una URL y deja que la copia siga sirviendo a quien llega por la otra categoría |
| D-11 | Sitemap partido: `sitemap.xml` pasa a índice, con `sitemap-paginas.xml` y `sitemap-fichas.xml` | Un solo archivo | Search Console informa enviadas e indexadas **por archivo**: es la métrica principal de §11 |
| D-12 | El HTML de la ficha trae los datos del diseño (`<script type="application/json" id="ficha-datos">`) y `Producto` arranca con eso | Que `Producto` siga esperando el manifest | Sin la semilla, la imagen del HTML estático desaparece detrás del esqueleto de carga y vuelve a aparecer: un salto visible justo en la página de aterrizaje de los anuncios (RF-S13) |
| D-13 | En el feed, título **neutro** para los diseños con marca ajena (P-2 = B) y `custom_label_1` con `marca_tercero`/`propio` | Un solo título | Ver P-2. La etiqueta permite excluir esos productos de una campaña sin tocar el feed |

---

## 2. Componentes afectados

### Archivos nuevos

| Archivo | Responsabilidad |
|---|---|
| `scripts/nombrar-disenos.mjs` | Arma los lotes, los manda a la Message Batches API, valida y escribe propuestas en el registro. Flags: `--categoria`, `--limite`, `--rehacer`, `--modelo`, `--dry`, `--estado` (para retomar un lote) |
| `scripts/nombres-revision.mjs` | `exportar [--categoria x] [--solo-revision]` → CSV para Sheets; `importar archivo.csv` → aplica las decisiones al registro; `informe` → conteos por estado y por categoría |
| `scripts/data/nombres.json` | Registro (§3.1). Se commitea |
| `frontend/src/lib/nombreDiseno.js` | Puro, sin DOM, corre en Node y en el navegador: `slugDiseno(nombre)`, `numDeId(id)`, `tituloDiseno(item, categoria)`, `nombreLinea(item, categoria)`, `urlFicha(cat, item)`, `parseFicha(param)` |
| `frontend/src/lib/nombreDiseno.test.js` | Slug (acentos, ñ, emojis, largo, vacío), fallback sin nombre, parseo de `slug-20` / `20` / `goku-20/` |
| `frontend/src/lib/fichaEstatica.js` | Puro, corre en Node: `metaFicha()`, `jsonLdFicha()`, `cuerpoFicha()`, `metaCategoria()`, `cuerpoCategoria()`. **Una sola fuente** para el prerender y para `useSeo` en la página (RF-S5), igual que `personalizadosEstatico.js` |
| `frontend/src/lib/fichaEstatica.test.js` | Largo de título y descripción, canonical de copias, `noindex` sin nombre, precio igual al de `pricing.js`, escape de HTML |
| `frontend/src/lib/buscarDisenos.js` | Puro: `tokenizar(q)`, `buscarDisenos(q, indice, limite)`, `STOPWORDS`, `USOS`. Reusa `norm()` de `searchCatalog.js` |
| `frontend/src/lib/buscarDisenos.test.js` | "sticker de mate con frase", "gatos", "GOKU", "calco para termo", acentos, sin resultados |
| `frontend/src/lib/indiceBuscador.js` | `cargarIndice()`: fetch memoizado de `/data/buscador.json`. Si falla, resuelve `null` y no tira |
| `frontend/src/lib/nombres.test.js` | Invariantes del registro y de los manifests (§9) |
| `netlify/functions/ficha.js` | Redirección permanente de URLs de ficha que no existen como archivo (§6) |
| `netlify/functions/lib/ficha.js` | Pura: `resolverFicha(pathname, catalogo, items)` → `{ tipo: '301', destino }` o `{ tipo: 'shell' }` |
| `frontend/src/lib/fichaRedirect.test.js` | Casos de `resolverFicha` + espejo de los headers de seguridad contra `netlify.toml` |

### Archivos que se modifican

| Archivo | Cambio | Riesgo |
|---|---|---|
| `scripts/build-catalog.mjs` | Mezcla los aprobados del registro (`nombre`, `slug`, `tags`, `alt`) en cada manifest, junto al bloque que preserva `sku`. Escribe `buscador.json` | 🟡 genera los datos que lee todo el sitio |
| `scripts/build-meta-feed.mjs` | `title`, `description` y `link` por diseño. `custom_label_0` = tipo y `custom_label_1` = marca. **El cálculo de SKU no se toca** | 🔴 feed vivo en Meta; mitigado por el test de SKUs (§9) |
| `scripts/generate-sitemap.mjs` | Índice + dos sitemaps. Las fichas con nombre aprobado y canónicas van con `<image:image>` y `<lastmod>` | 🟢 |
| `scripts/prerender.mjs` | Pasa a una lista de rutas (patrón de la 034, H-4) con fichas y categorías. Escribe la semilla de D-12. try/catch **por bloque** | 🟡 |
| `frontend/src/lib/seo.js` | `productJsonLd` acepta `url` y `sku` explícitos. Lo importa **solo** `Producto.jsx` (`grep -rn productJsonLd frontend/src`) | 🟢 |
| `frontend/src/App.jsx` | Ruta `/producto/:slug/:ficha` (el parámetro deja de llamarse `num`) | 🟢 |
| `frontend/src/routes/Producto.jsx` | `parseFicha()`; si la URL no es la canónica, `<Navigate replace>` a la canónica conservando `location.search`. Semilla (D-12). Título, alt, referencia "Anime · #20", `useSeo` desde `metaFicha()`, `noindex` sin nombre. Anterior/siguiente y relacionados con `urlFicha`. El mensaje de WhatsApp del 9 cm usa `nombreLinea()` (nombre + referencia), así quien atiende encuentra el archivo | 🟡 página de aterrizaje de los anuncios |
| `frontend/src/routes/Category.jsx` | `tituloDiseno`/`nombreLinea`; el filtro busca en título, tags y número; nuevo texto de ayuda | 🟢 |
| `frontend/src/components/StickerCard.jsx` | `href` desde `urlFicha`; muestra `sticker.titulo ?? sticker.name`; `alt` desde `sticker.alt` | 🟡 lo usan la grilla, el Home y las landings |
| `FeaturedStickers.jsx`, `PackBuilder.jsx`, `lib/sugerencias.js`, `routes/LandingUso.jsx` | Reemplazan la plantilla `#N` (H-5) por los helpers | 🟢 |
| `frontend/src/components/BuscadorCalcos.jsx` | Carga el índice al enfocar o escribir. Sección "Diseños" (hasta 6, con miniatura) debajo de las categorías (hasta 3 cuando hay diseños). `select_item` al elegir un diseño. Lo montan `Hero`, `BuscadorModal` (encabezado), `BuscadorSeccion`, `CtaFinal` y `WelcomePopup`: el cambio les llega a los cinco sin tocarlos | 🟡 Home eager: el índice **no** se importa, se descarga |
| `frontend/src/routes/Categorias.jsx` | Con `?q=`: sección "Diseños que coinciden" con `StickerCard` y `listName="busqueda"` (la tarjeta ya dispara `select_item` con su lista), 24 por página, "ver más". `search_no_results` solo si no hay ni categorías ni diseños | 🟢 |
| `frontend/src/lib/searchCatalog.js` | Solo se reescribe el comentario de `suggest()` (H-7). El motor de categorías no cambia | 🟢 |
| `frontend/src/lib/analytics.js` | `trackSearchResultsView(term, resultsCount, origen, resultsDesigns = 0)` | 🟡 módulo compartido (abajo) |
| `netlify.toml` **y** `frontend/public/_redirects` | La regla `/producto/*  /.netlify/functions/ficha  200`, después de los `/api/*` y antes del fallback del SPA, en **los dos** | 🟡 H-14 |
| `docs/analytics.md`, `docs/architecture.md`, `docs/database.md`, `docs/integrations.md` | Parámetros nuevos, prerender de fichas, registro de nombres y API de Claude (solo local) | 🟢 |

### ⚠️ Módulos compartidos

| Módulo | ¿Se toca? | Quién lo importa |
|---|---|---|
| `frontend/src/config/pricing.js` | **No.** `fichaEstatica.js` lo **lee** (`ESCALERA[0].unitario`, `MINIMO_CALCOS`, `SIZES`), como ya hace `personalizadosEstatico.js` | — |
| `frontend/src/config/site.js` | **No.** Se lee `site.url` y `site.name` | — |
| `frontend/src/context/CartContext.jsx` | **No.** La línea sigue armándose con `sticker.name`. Lo que cambia es el `name` que le pasan los llamadores: `nombreLinea()` = "Goku Super Saiyajin · Anime #20". Así el pedido conserva la referencia (H-10, P-6) sin tocar el módulo | — |
| `netlify/functions/lib/pricing.js` | **No.** El título de la línea no participa del precio (H-11). "Goku Super Saiyajin · Anime #20 · 6 cm" son 37 caracteres, contra un tope de 150 | — |
| `frontend/src/lib/analytics.js` | **Sí**: un parámetro opcional con default en `trackSearchResultsView`. Los llamadores actuales no cambian | `BuscadorCalcos.jsx` (único llamador de esa función) |

Comandos usados:
```bash
grep -rn "productJsonLd\|trackSearchResultsView" frontend/src
grep -rn '} #\${\|#\${n}\|Calco #' frontend/src netlify/functions scripts
grep -rn "/producto/" frontend/src netlify/functions
```

---

## 3. Datos

### 3.1 Registro — `scripts/data/nombres.json`

```json
{
  "_meta": {
    "version": 1,
    "descripcion": "Nombres de diseño. Clave = \"<cat>/<num>\" (la de skus.json). Fuente de verdad: los manifests se regeneran desde acá. Solo lo aprobado se publica.",
    "generadoPor": "scripts/nombrar-disenos.mjs + scripts/nombres-revision.mjs",
    "actualizado": "2026-12-20"
  },
  "disenos": {
    "anime/20": {
      "estado": "aprobado",
      "nombre": "Goku Super Saiyajin",
      "tags": ["goku", "dragon ball", "saiyajin", "pelo dorado"],
      "alt": "Calco de Goku Super Saiyajin con el pelo dorado y el puño en alto",
      "marca": "Dragon Ball",
      "nombreNeutro": "Guerrero de pelo dorado",
      "tipo": "personaje",
      "confianza": 0.93,
      "modelo": "claude-opus-5-5",
      "propuesto": "2026-12-18",
      "revisado": "2026-12-20",
      "corregido": false
    }
  }
}
```

- `estado`: `propuesto` · `aprobado` · `rechazado`. Una clave que no está es un
  diseño sin propuesta.
- `tipo`: `texto` · `personaje` · `personaje+texto` · `descriptivo`
  (RF-N1). `marca` es `null` si el diseño no muestra nada de terceros.
- `problemas` (opcional): lo que la validación automática encontró (§7.4).
  Fuerza la revisión.
- `copiaDe` (opcional): clave del original, en las copias de `duplicados.json`
  (§7.1). La entrada se copia del original y se actualiza si el original cambia.
- Se escribe con archivo temporal + `rename`. Un corte a mitad de una corrida no
  deja un JSON roto.
- Peso estimado con el catálogo completo: ~2,5 MB. Está fuera de `public/`, así
  que no se publica ni pesa en el sitio.

### 3.2 Manifest, después — `public/data/<cat>.json`

```json
{"id":"anime-20","file":"/stickers/anime/20.webp","sku":"000020","stock":50,
 "nombre":"Goku Super Saiyajin","slug":"goku-super-saiyajin",
 "tags":["goku","dragon ball","saiyajin","pelo dorado"],
 "alt":"Calco de Goku Super Saiyajin con el pelo dorado y el puño en alto"}
```

Los cuatro campos son **opcionales**: un diseño sin nombre aprobado queda como
hoy. Medido: `anime.json` pesa hoy 9,1 KB y `flores.json` 19,2 KB. Suman ~150
bytes por diseño (+18 KB y +36 KB sin comprimir, ~+5 KB y ~+9 KB comprimidos). Se
descarga solo al entrar a esa categoría.

### 3.3 Índice del buscador — `public/data/buscador.json`

```json
{"v":1,"c":{"anime":[[20,"Goku Super Saiyajin","goku dragon ball saiyajin pelo dorado","000020"], …], …}}
```

Agrupado por categoría para no repetir el slug. Por fila: número, nombre, tags
unidos y SKU (para el "agregar" rápido de los resultados con su `catalogSku`, de
modo que Meta matchee el `AddToCart`). La miniatura y la URL se derivan:
`/stickers/{cat}/{n}.webp` y `urlFicha()`. **Solo** diseños aprobados.
Estimado con el catálogo completo: ~600 KB sin comprimir, ~140 KB con gzip
(~110 KB con brotli). Si pasa de 150 KB comprimido (RNF-3), el plan B es
partirlo por categoría y descargar primero las categorías que matchean por alias.

### 3.4 Persistencia

| Dónde | Qué | Ref. |
|---|---|---|
| JSON estáticos del catálogo | Manifests con 4 campos opcionales; `buscador.json` nuevo | `docs/database.md` §2 |
| Repo, fuera de `public/` | `scripts/data/nombres.json` | nuevo, se documenta en `docs/database.md` §2 |
| `localStorage` | **Nada nuevo.** `epicalcos.cart.v2` no cambia de forma | — |
| Netlify Blobs | Nada | — |

### 3.5 ⚠️ Compatibilidad con datos existentes

- [x] **La forma de las líneas del carrito no cambia.** El id sigue siendo
      `sticker:{id}:{tamaño}`. Una línea guardada dice "Anime #20 · 6 cm" hasta
      que se saque y se vuelva a agregar. **Es correcto:** es lo que la persona
      eligió, y el precio no depende del nombre (H-11).
- [x] **Los pedidos en Blobs no cambian.** El `title` es texto libre.
- [x] **Las rutas guardadas** (`popupEstado.js`, H-16) son numéricas: `Producto`
      las lleva a la canónica con `<Navigate replace>` (RF-U6).

---

## 4. Nomenclatura: slug, títulos y textos

### 4.1 `slugDiseno(nombre)`

`NFD` → sacar diacríticos → `ñ`→`n` → minúsculas → todo lo que no es `[a-z0-9]`
pasa a `-` → colapsar guiones → recortar en el último guion antes de 50
caracteres. Un slug vacío (un nombre solo con emojis) significa **sin slug**, y
el diseño conserva la URL numérica. `urlFicha(cat, item)` devuelve
`/producto/{cat}/{slug}-{n}` si hay slug, o `/producto/{cat}/{n}` si no.
`parseFicha(param)` toma el número de `/(?:^|-)(\d+)\/?$/` y devuelve
`{ num, slug }`.

### 4.2 Textos de la ficha (`metaFicha`)

| Campo | Plantilla | Regla |
|---|---|---|
| `title` (sin ` \| EPICALCOS`, que agrega `useSeo`) | `Calco {nombre} · Sticker de {categoría}` | Si el título completo pasa de 60, va `Calco {nombre}`. Si `norm(nombre)` contiene `norm(categoría)`, va sin el sufijo |
| `description` | `Calco de {nombre} en vinilo premium, resistente al agua y al sol, en {tamaños}. Armá tu pack desde {MINIMO_CALCOS} calcos combinando diseños. Envíos a todo el país.` | ≤ 155: si pasa, se saca "combinando diseños" y después "resistente al agua y al sol" |
| `canonical` | `site.url + urlFicha(original)` | `original` = el canónico de `duplicados.json` si la ficha es una copia |
| `robots` | `index,follow` / `noindex,follow` sin nombre aprobado | D-9. Una **copia** sigue el estado del original: si el original tiene nombre, la copia va `index,follow` con canonical al original, nunca `noindex` + canonical juntos (son señales contradictorias para Google) |
| `og:image` | `${site.url}/.netlify/images?url={file}&fm=jpg&w=600` | La misma conversión que el feed: WhatsApp y Facebook no siempre muestran WebP |
| `<h1>` | `{nombre}`, y debajo `{categoría} · #{n}` | P-6 |
| `<img alt>` | `{alt}` o `{nombre}` | RF-P5 |

Sin nombre aprobado, los textos son los de hoy ("Anime #20: calco de vinilo
premium…"), así que no cambia nada visible.

### 4.3 JSON-LD (`jsonLdFicha`)

`Product` + `BreadcrumbList` en un `@graph`:
- `name` = nombre (o "Anime #20"); `description` = la de 4.2; `image` =
  [webp absoluta, jpg del CDN].
- `sku` = **SKU de Meta** (`000020`), o el id interno si el diseño no tiene SKU
  (Weed, spec 016).
- `brand` EPICALCOS; `category` = nombre de la categoría.
- `offers`: `url` canónica, `price` = `ESCALERA[0].unitario` (lo mismo que hoy
  `priceForSize(DEFAULT_SIZE)`, spec 047), `eligibleQuantity.minValue` =
  `MINIMO_CALCOS`, `InStock`, `NewCondition`.
- **Sin** `aggregateRating` ni `review`: no hay reseñas por diseño, y no se
  inventan.

### 4.4 Cuerpo estático (`cuerpoFicha`)

Dentro de `#root`, que React reemplaza al montar: miga de pan con links, `<h1>`,
la imagen con `width="600" height="600" fetchpriority="high"`, la referencia, el
precio de referencia con el mínimo (de `pricing.js`, el mismo que el JSON-LD:
Google pide que el dato estructurado coincida con lo visible), la descripción,
un link a la categoría y hasta 12 links a otros diseños de la categoría con su
nombre. Usa las mismas clases de layout que `Producto.jsx`, para que el paso a
React no salte (RNF-2). Las clases ya están en el CSS compilado porque
`Producto.jsx` las usa.

Afuera de `#root` va la semilla de D-12:
`<script type="application/json" id="ficha-datos">{"cat":"anime","item":{…}}</script>`.
`Producto` la lee una vez con `useState(() => leerSemilla(slug, num))`, renderiza
el diseño al instante y reemplaza `items` cuando llega el manifest. Mientras
`items` sea solo la semilla, **no** se muestran anterior/siguiente ni
relacionados, porque saldrían mal calculados.

### 4.5 Categoría (`metaCategoria`, `cuerpoCategoria`)

`title`, `description` y canonical como los que ya arma `Category.jsx`;
`BreadcrumbList`. Cuerpo: `<h1>` y una lista `<ul>` de **todos** los diseños de
la categoría con link a su ficha y su título. Es lo que le permite a Google
descubrir cada ficha. 240 links son ~25 KB en la categoría más grande.

---

## 5. Prerender

### 5.1 `scripts/prerender.mjs`

Lista de bloques, cada uno con su try/catch (patrón de la 034, H-4):
`personalizados` (como hoy), `categorias` y `fichas`. Para cada ficha:

```js
const html = prerenderRuta(indexHtml, {
  ...metaFicha(cat, item, ctx),          // title, description, canonical, image
  jsonLd: jsonLdFicha(cat, item, ctx),
  cuerpo: cuerpoFicha(cat, item, ctx),
  modulepreload: chunkProducto            // /assets/Producto-*.js
});
// + semilla antes de </body>
writeFileSync(`dist/producto/${cat}/${archivoFicha(item)}.html`, html);
```

`archivoFicha(item)` = `{slug}-{n}`, o `{n}` sin slug. Si **un** diseño falla,
se saltea (queda en la function, §6) y se cuenta. Si falla el bloque entero, se
avisa y el deploy sigue (RF-S12). El log termina con
`[prerender] fichas: 6.757 ✓ · 0 salteadas · 61,8 MB`.

`prerenderRuta()` también tiene que reemplazar `<meta name="robots">`: hoy no lo
toca, y `index.html` no lo declara. Se suma con el mismo helper `meta()` del
archivo, más su test.

### 5.2 Por qué `.html` y no `carpeta/index.html`

Por lo mismo que en la 023 (D-8): con una carpeta, Netlify puede normalizar
`/x` → `/x/` con un 301 y contradecir el canonical sin barra. Se verifica con
`curl` después del primer deploy (acceptance AC-S3).

### 5.3 Costo

| | Estimado | Cómo se mide |
|---|---|---|
| Archivos | 6.757 fichas + 72 categorías | log del prerender |
| Peso | ~9 KB por ficha (index.html medido: 6,5 KB + ~2,5 KB de cuerpo) → ~62 MB | `du -sh dist/producto` |
| Tiempo de generación | < 5 s (string replace puro) | log |
| Subida en cada deploy | **Todas** las fichas cambian en cada build, porque el hash de los assets está en cada archivo. Netlify sube solo lo que cambió, pero acá cambian todas | duración del deploy en Netlify, antes y después (tasks 3.9) |

### 5.4 Alternativa si el deploy se vuelve lento (RNF-10)

Si el deploy suma más de 3 minutos: **Edge Function en `/producto/*`** que pide
`index.html` con `context.next()` y aplica las mismas funciones puras de
`fichaEstatica.js` + `prerenderRuta()` sobre la respuesta, leyendo el manifest
del CDN. Se eliminan los 6.757 archivos. El costo: un runtime nuevo y
verificación solo en producción. **Requiere una enmienda a esta spec**, no se
cambia en la implementación.

---

## 6. Redirecciones — `netlify/functions/ficha.js`

Netlify solo la invoca cuando la URL de ficha **no** existe como archivo (D-5).

```
GET /producto/:cat/:param            (cualquier otro método → 405)
 1. cat no matchea /^[a-z0-9-]{1,40}$/  o  no está en /data/catalog.json → 301 /categorias
 2. fetch /data/{cat}.json — OJO: un JSON inexistente NO da 404, da index.html
    con 200 (el fallback del SPA). Por eso se valida contra catalog.json primero
    y se exige que el body parsee como array.
 3. parseFicha(param) sin número, o número sin diseño               → 301 /categoria/{cat}
 4. destino = urlFicha(cat, item) + event.rawQuery (UTM, fbclid)
    destino ≠ pedido (número pelado, nombre viejo, barra final)     → 301 destino
 5. destino == pedido (falta el archivo: el prerender falló)       → 200 con index.html
 6. Cualquier excepción                                            → 200 con index.html
    (si tampoco se puede leer index.html → 302 /)
/producto/:id (un solo segmento)                                    → 301 /categorias
```

- Misma firma que las demás functions del repo: `export const handler = async
  (event)`, con `event.httpMethod`, `event.path` (la ruta pedida, antes del
  rewrite), `event.rawUrl` y `event.rawQuery`.
- La lógica vive en `netlify/functions/lib/ficha.js → resolverFicha()`. Es pura:
  recibe el pathname y los datos ya leídos, y se testea sin red. El test la
  importa desde `frontend/src/lib/`, como ya hacen `avisoPedido.test.js` y
  `abandonedStore.test.js` con otros módulos de `netlify/functions/lib/`.
- `fetch` solo contra el origin del propio pedido (`new URL(event.rawUrl).origin`),
  y solo a `/data/catalog.json`, `/data/{cat}.json` (con `cat` ya validado) e
  `/index.html`. Nunca a una URL armada con texto libre del pedido.
- Las 301 llevan `Cache-Control: public, max-age=3600` y no `immutable`, porque
  un nombre puede corregirse.
- La respuesta 200 del paso 5 no recibe los `[[headers]]` de `netlify.toml`,
  que aplican a archivos estáticos. La function pone los mismos cinco headers
  de seguridad, y `fichaRedirect.test.js` verifica que coincidan con los de
  `netlify.toml` (espejo con test, H-15).
- **Bucle imposible:** el paso 4 solo redirige a `urlFicha()` de un diseño que
  existe. Si esa URL tampoco tiene archivo, el paso 5 la sirve con 200 en vez de
  volver a redirigir.
- Log: `[ficha] 301 /producto/anime/20 → …/goku-super-saiyajin-20` y
  `[ficha] shell …` (este avisa que falta el archivo). Sin query string en el log.

Regla, en **los dos** archivos, antes del `/*`:
```
/producto/*   /.netlify/functions/ficha   200
```
`redirects.test.js` ya verifica paridad y orden. Se suma un caso: la regla
existe y está antes del fallback.

**Lado cliente (navegación dentro del SPA):** `Producto` hace lo mismo que la
function con `<Navigate replace to={canonica + location.search}>`. Así un link
viejo guardado en el navegador termina en la misma URL.

---

## 7. Pipeline de nombrado

### 7.1 `scripts/nombrar-disenos.mjs`

1. Lee los manifests y elige las claves sin entrada en el registro (o
   `rechazado`/`propuesto` con `--rehacer`). **Nunca** toca un `aprobado` salvo
   con `--rehacer --forzar` y una lista explícita de claves (RF-G6).
   Las copias de `duplicados.json` (H-12) **no** se mandan a la API: cuando el
   original queda `aprobado`, `nombres-revision.mjs importar` le copia la
   entrada a la copia (con `copiaDe: "anime/54"`). Mismo dibujo, mismo nombre,
   y 94 diseños menos para pagar y revisar.
2. Un request por diseño, con `custom_id` = id del manifest (`anime-20`, que
   cumple `^[a-zA-Z0-9_-]{1,64}$`). La imagen se lee **del disco**
   (`public/stickers/…webp`, base64, `image/webp`): no baja nada de internet.
3. **Lotes de ≤ 2.000 requests.** Un webp de 600 px pesa ~20 KB, o sea ~27 KB en
   base64: 2.000 son ~55 MB, lejos del tope de 256 MB por lote. El catálogo
   entero son 4 lotes.
4. `POST /v1/messages/batches`, sondeo de `processing_status` cada 60 s hasta
   `ended`, y descarga de `results_url` (JSONL). Los resultados llegan en
   cualquier orden: se indexan por `custom_id`. El id del lote se guarda en
   `scripts/data/nombres-lotes.json` para retomar con `--estado <id>` si se
   corta (RF-G7).
5. Cada resultado `succeeded` se valida (§7.4) y entra como `propuesto`.
   `errored`, `expired` o `stop_reason: "refusal"` dejan el diseño sin propuesta
   y se listan al final.

### 7.2 El request

```js
{
  model: MODELO,                       // P-5: 'claude-opus-5-5' por defecto
  max_tokens: 2000,
  output_config: {
    effort: 'low',                     // Opus 5.5 no permite apagar el thinking; low lo acota
    format: { type: 'json_schema', schema: SCHEMA }
  },
  system: [{ type: 'text', text: REGLAS, cache_control: { type: 'ephemeral' } }],
  messages: [{ role: 'user', content: [
    { type: 'image', source: { type: 'base64', media_type: 'image/webp', data } },
    { type: 'text', text: `Carpeta: ${categoria}. Puede no ser homogénea: nombrá lo que ves.` }
  ]}]
}
```

`SCHEMA` (con `additionalProperties: false` y todos los campos en `required`):
`nombre` (string), `tags` (array de 3 a 8 strings), `alt` (string), `tipo`
(enum), `marca` (string o null), `nombreNeutro` (string o null), `textoVisible`
(string o null) y `confianza` (número de 0 a 1).

`REGLAS` es el system prompt. Se escribe en `scripts/nombrar-disenos.mjs` como
texto, en español, con: las reglas RF-N1 a RF-N6 y RF-N8, los siete ejemplos
reales de calibración de la 018 (§1: `frases/25` Positive energy, `frases/60`
Choose happy, `frases/1` monigote con dos "peace", `anime/4` Majin Buu,
`anime/50` Mudkip drink more water, `pixar/1` Sulley y Boo en crayón, `aura/1`),
y la instrucción explícita de bajar la `confianza` y describir en vez de nombrar
cuando el personaje no es seguro. Es idéntico en todos los requests, así que se
cachea.

**Sin `fallbacks`:** la Batches API no acepta el parámetro. Un rechazo deja el
diseño sin propuesta (7.1.5), que es el estado de hoy.

### 7.3 Credenciales y costo

- **Credencial solo local:** `ant auth login` en la máquina de Mariano (el script
  pide el token con `ant auth print-credentials --access-token` y lo manda como
  `Authorization: Bearer`), o `ANTHROPIC_API_KEY` exportada (`x-api-key`). Sin
  ninguna de las dos, el script corta antes de leer una imagen y dice cómo
  configurarla. **No** es una `VITE_*`, no va a Netlify ni se commitea.
- **Costo estimado:** ~480 tokens de imagen (600×600 / 750) + ~80 de texto por
  diseño, y ~250 de salida con el thinking en `low`. El system prompt va
  cacheado. Para el catálogo entero son ~3,8 M de entrada y ~1,7 M de salida:

| Modelo | Precio por millón (entrada / salida) | Sin lote | **En lote (−50 %)** |
|---|---|---|---|
| Claude Opus 5.5 `claude-opus-5-5` | $4 / $20 | ~US$ 49 | **~US$ 25** |
| Claude Sonnet 5.5 `claude-sonnet-5-5` | $2 / $10 | ~US$ 25 | ~US$ 12 |
| Claude Haiku 5.5 `claude-haiku-5-5` | $0,10 / $0,50 | ~US$ 1,2 | ~US$ 0,6 |

La 018 midió ~497 tokens por imagen sobre 400 diseños reales, lo que confirma la
estimación. El piloto mide el costo real con `usage` (tasks 1.6) **antes** de
correr el resto.

### 7.4 Validación automática (antes de entrar al registro)

| Regla | Si falla |
|---|---|
| Nombre de 2 a 6 palabras y ≤ 50 caracteres | `problemas: ['largo']` |
| Sin "calco", "sticker", "calcomanía" ni "diseño" en el nombre | Se limpia y se anota |
| Sin las palabras prohibidas del copy (RF-N8) en ningún campo | `problemas: ['copy']` |
| Que no empiece con la categoría | Se limpia |
| 3 a 8 tags, sin stopwords ni usos (§8.2) | Se filtran; si quedan menos de 3, `problemas: ['tags']` |
| `alt` ≤ 125 caracteres | Se recorta en la última palabra |
| `slugDiseno(nombre)` no vacío | `problemas: ['slug']` |
| JSON inválido o fuera del schema | No entra. El diseño queda sin propuesta |

### 7.5 Revisión — `scripts/nombres-revision.mjs`

**Exportar** genera un CSV por categoría con estas columnas: `clave`, `imagen`
(`=IMAGE("https://epicalcos.com/.netlify/images?url=/stickers/anime/20.webp&fm=jpg&w=200")`,
en JPG porque no está claro que Sheets muestre WebP), `nombre`, `tags`, `alt`,
`marca`, `nombre_neutro`, `confianza`, `problemas`, `decision`,
`nombre_corregido`, `tags_corregidos`, `alt_corregido`.

Con `--solo-revision` (P-3 = B) exporta: **todo** el piloto; todos los que tienen
`marca`, `tipo` personaje, `confianza < 0,8` o `problemas`; y una muestra del
10 % del resto, con semilla fija (el mismo CSV si se vuelve a correr).

**Importar** lee el CSV que se descarga de Sheets. El parser de CSV es propio
(~40 líneas: comillas y saltos de línea dentro de comillas), sin dependencia.
- `decision` vacía u `ok` → `aprobado`; `corregir` → toma los campos
  `*_corregido` y queda `aprobado` con `corregido: true`; `rechazar` →
  `rechazado` (queda sin nombre).
- **Compuerta de la muestra (RF-G4):** si en la muestra de una categoría hay más
  de 5 % de `corregir`/`rechazar`, los no revisados de esa categoría **no** se
  aprueban, y el script dice "Anime: 9 % de errores en la muestra → exportá la
  categoría entera". Si la muestra pasa, los no exportados con confianza ≥ 0,8 y
  sin marca se aprueban solos.

**Informe** muestra, por categoría: sin propuesta, propuestos, aprobados y
rechazados, y el % de corrección de la muestra.

### 7.6 Diseños nuevos (P-4 = A)

El orden del pipeline del catálogo pasa a ser:

```bash
node scripts/import-catalogo-completo.mjs
node scripts/build-catalog.mjs
node scripts/build-duplicados.mjs
node scripts/build-portadas.mjs
node scripts/nombrar-disenos.mjs          # solo los que no tienen entrada
node scripts/nombres-revision.mjs exportar --solo-revision   # → Sheets → importar
node scripts/build-catalog.mjs            # aplica lo aprobado
node scripts/build-meta-feed.mjs
```

Un diseño sin nombre aprobado se publica igual (URL numérica, `noindex`). Nada
del pipeline se frena por falta de nombres. `nombres.test.js` **informa** (no
falla) cuántos diseños quedan sin nombre.

---

## 8. Buscador

### 8.1 Carga del índice

`cargarIndice()` hace un único `fetch('/data/buscador.json')` memoizado. Lo
disparan el primer `focus` o la primera tecla en `BuscadorCalcos`, y el montaje
de `Categorias` con `?q=`. Mientras no llegó, se muestran las categorías como
hoy, y los diseños aparecen cuando llega. Si falla, sigue sin diseños, sin error
visible (edge case de §10).

### 8.2 `buscarDisenos(q, indice, limite)`

1. `norm(q)` (de `searchCatalog.js`: minúsculas, sin diacríticos) → tokens.
2. Se descartan los `STOPWORDS`: `calco calcos calcomania calcomanias sticker
   stickers pegatina pegatinas de del la el los las para con y en un una mi`.
3. Se descartan los `USOS`: `termo termos botella notebook laptop compu celular
   funda casco auto moto bici skate heladera cuaderno valija`. **No** `mate`:
   el mate es un sujeto de diseño, no un uso. Si **solo** quedan usos o nada, no
   se buscan diseños y manda el ruteo de hoy (RF-B6).
4. Plural básico, de los dos lados: si un token de más de 3 letras termina en
   `es` o `s`, también se prueba sin esa terminación.
5. Un diseño entra si **cada** token aparece en su nombre normalizado o en sus
   tags (RF-B3).
6. Puntaje: frase exacta en el nombre (100) > todos los tokens en el nombre (70)
   > el resto (40). Desempate: categoría con alias que matchea la consulta y
   después número ascendente, para que el orden sea estable.

### 8.3 Interfaz

- **Autocomplete** (`BuscadorCalcos`): con diseños, hasta 3 categorías y hasta 6
  diseños (miniatura de 40 px con `alt`, nombre y categoría en gris). Cada
  diseño es un `role="option"` más del `listbox` que ya existe (H-17), con
  targets de 44 px. Al elegir uno: `trackSelectItem(diseño, 'busqueda')` y
  navegación a `urlFicha()`.
- **Resultados** (`/categorias?q=`): las categorías como hoy y después
  "Diseños que coinciden (N)" con `StickerCard` (incluye el "+" rápido), 24 por
  página. La página sigue `noindex` (`useSeo` ya lo hace con `q`).
- **Categoría:** el filtro busca en `titulo`, `tags` y número. Texto de ayuda:
  "Buscá por personaje, frase o número…".

---

## 9. Feed de Meta (`build-meta-feed.mjs`)

| Columna | Con nombre aprobado | Sin nombre |
|---|---|---|
| `id` | **igual que hoy** (`skuFor()` no se toca) | igual |
| `title` | P-2 = B: sin `marca` → `{nombre} · {categoría}`; con `marca` → `{nombreNeutro} · {categoría}` | `{categoría} · Calco #{n}` (hoy) |
| `description` | `Calco de {título} ({categoría}). Vinilo premium resistente al agua y al sol, en 4 y 6 cm. Packs desde {MINIMO_CALCOS} calcos, combinables entre categorías. Hecho en Rosario, envíos a todo el país.` | la de hoy |
| `link` | `{SITE}{urlFicha()}` | `{SITE}/producto/{cat}/{n}` |
| `custom_label_0` | `tipo` | vacío |
| `custom_label_1` | `marca_tercero` / `propio` | vacío |

Publicación escalonada (P-2): la primera regeneración usa el nombre solo en los
diseños **sin** `marca`. Los que tienen marca conservan el título de hoy hasta
que pase una semana sin rechazos nuevos en el diagnóstico (tasks 5.4). Después
de cada regeneración, en Commerce Manager: "Volver a cargar" el feed (memoria del
feed: sin eso Meta tarda un día).

---

## 10. Integraciones

| Servicio | Cambio | ¿Puede bloquear la venta? |
|---|---|---|
| Mercado Pago | El `title` del ítem pasa a incluir el nombre. El precio no cambia | No |
| Notion / Resend (mail del pedido) | Muestran el `title` nuevo, con la referencia "Anime #20" (P-6) | No |
| Meta (Pixel / CAPI) | `content_name` con nombre; `content_ids` = SKU de siempre | No |
| Meta (catálogo) | Feed con títulos nuevos (§9) | No: el feed no participa del checkout |
| **API de Claude** | **Nueva, solo en la máquina de quien corre el nombrado.** Ni el sitio, ni el build, ni una function la llaman | No |
| Google Search Console | Enviar `sitemap.xml` (índice) e inspeccionar URLs: acción de Mariano | No |

### Variables de entorno nuevas

| Variable | Dónde | ¿Secreto? |
|---|---|---|
| `ANTHROPIC_API_KEY` (opcional si se usa `ant auth login`) | **Solo** el entorno local de quien corre `nombrar-disenos.mjs` | **Sí**. Nunca en Netlify, nunca `VITE_*`, nunca en el repo |

---

## 11. Seguridad

- [x] Ningún secreto en el frontend: la credencial de Claude nunca sale de la
      máquina local (§7.3).
- [x] La function valida `cat` con regex y contra `catalog.json`, solo hace
      `fetch` a su propio origin y a tres rutas fijas, y responde 405 a lo que
      no sea `GET`/`HEAD`.
- [x] Las 301 llevan el `rawQuery` tal cual, sin interpretarlo. El destino
      siempre es una ruta propia que empieza con `/`, así que no hay open
      redirect.
- [x] El HTML del prerender escapa todo texto con `esc()` (nombres y alt vienen
      de un modelo y de una planilla). El JSON de la semilla y del JSON-LD
      escapa `<` como `<` (`jsonEnScript`, ya existe en `prerender.js`).
- [x] Sin PII: el registro no tiene datos de clientes, y las imágenes que se
      mandan a la API ya son públicas en `epicalcos.com/stickers/`.
- [x] CSP: sin orígenes nuevos (`buscador.json` es del mismo origen).
- [x] Logs de la function sin query string, porque `fbclid` y `gclid`
      identifican campañas.

| Riesgo | Mitigación |
|---|---|
| Un nombre con HTML o `"` rompe el `<head>` | `esc()` y un test con `<script>` en el nombre |
| Nombre ofensivo o equivocado publicado | Nada se publica sin `aprobado` (RF-G2), con compuerta de muestra |
| Denuncia de marca por el título | P-2 = B: neutro en Meta, escalonado; `custom_label_1` permite excluirlos |
| Redirect loop | §6, "bucle imposible", con su test |

---

## 12. Manejo de errores

| Escenario | Qué hace el sistema | Qué ve el cliente |
|---|---|---|
| Falla el prerender de una ficha | Se saltea y se cuenta. Esa URL la atiende la function (shell) | La ficha como hoy |
| Falla el bloque entero de fichas | Aviso en el log; el deploy sigue | Las fichas como hoy |
| Falla el sitemap de fichas | Se escribe solo `sitemap-paginas.xml` y el índice apunta a ese. El build sigue | Nada |
| La function no lee `catalog.json` | 200 con `index.html` | La ficha como hoy (el SPA resuelve) |
| `buscador.json` no carga | Sin diseños en el buscador | Categorías como hoy |
| La API de Claude da 429/5xx en un lote | El lote queda en la API; `--estado <id>` lo retoma | — |
| Un resultado no valida | No entra al registro; queda listado | — |
| Credencial ausente | El script corta antes de leer imágenes, con instrucciones | — |
| Meta rechaza productos por el título | Volver esos diseños a título neutro o al de hoy y regenerar | — |

---

## 13. Estrategia de migración

- **Datos existentes:** los manifests ganan campos opcionales. Nada se borra.
- **Carritos guardados:** sin cambios (§3.5).
- **Pedidos en Blobs:** sin cambios.
- **URLs:** las numéricas siguen funcionando para siempre vía 301 (§6).
- **Feed:** mismos ids. Meta conserva el historial de cada producto.
- **Rollback:**
  - Nombres: revertir el commit de datos o pasar diseños a `rechazado` y correr
    `build-catalog`. Todo vuelve al fallback "Anime #20".
  - URLs: si se revierte `urlFicha()` a numérica, las URLs con slug siguen
    funcionando, porque `parseFicha` toma el número final y la function las
    redirige a la numérica. **Las dos direcciones están cubiertas.**
  - Prerender: revertir el commit. Si falla en un build, el propio build ya cae
    al comportamiento de hoy.
- **Feature flag:** no hace falta uno de runtime. Cada fase es un commit
  revertible, y los datos (nombres) se publican por categoría.

---

## 14. Testing

### Tests nuevos

| Archivo | Qué verifica |
|---|---|
| `nombreDiseno.test.js` | Slug: `"Choose happy"` → `choose-happy`; `"Ñandú en el Aconcagua"` → `nandu-en-el-aconcagua`; solo emojis → vacío; > 50 caracteres recorta en guion. `parseFicha`: `goku-20`, `20`, `goku-20/`, `goku` (sin número). Fallback sin nombre. `nombreLinea` = "Goku Super Saiyajin · Anime #20" |
| `fichaEstatica.test.js` | Título ≤ 60 o la regla de recorte; descripción ≤ 155; categoría no repetida; copia → canonical del original; sin nombre → `noindex` y textos de hoy; precio del JSON-LD == `ESCALERA[0].unitario`; `sku` = SKU de Meta; escape de `<script>` en el nombre; el precio visible del cuerpo == el del JSON-LD |
| `buscarDisenos.test.js` | "sticker de mate con frase" → solo diseños con `mate` **y** `frase`; "gatos" encuentra `gato`; "GOKU"/"gokú"; "calco para termo" → sin búsqueda de diseños; orden nombre > tags; estable |
| `fichaRedirect.test.js` | `/producto/anime/20` → 301 slug; con `?utm_source=x&fbclid=y` conserva la query; nombre viejo → 301 actual; número inexistente → 301 categoría; categoría inexistente → 301 `/categorias`; canónica sin archivo → shell (sin bucle); `POST` → 405; headers de seguridad == `netlify.toml` |
| `nombres.test.js` | Cada clave del registro existe en un manifest. Cada manifest con `nombre` tiene `slug`, y el `slug` == `slugDiseno(nombre)`. Ningún nombre publicado viola RF-N2/RF-N8. Ningún `rechazado`/`propuesto` llegó a un manifest. **`skus.json` no cambió respecto de `origin/main`** (mismo conteo y mismas claves con el mismo valor: guardia de RNF-7). Informa cuántos quedan sin nombre |
| `prerender.test.js` (ampliar) | `robots` se reemplaza; la semilla se inserta una sola vez; idempotente |
| `redirects.test.js` (ampliar) | La regla `/producto/*` existe en los dos archivos y está antes del `/*` |
| Feed (en `nombres.test.js` o propio) | Correr el armado del feed en memoria: mismo conjunto de `id` que el CSV de hoy; `title` con nombre o neutro según `marca`; `link` == `urlFicha` |

### ⚠️ Tests de paridad
No aplica: no se toca el camino de precios. Se corre igual la suite completa
(`npm test`), que incluye `promoPricing`, `envio`, `precioPersonalizados` y
`escalera`.

### Verificación manual (no se puede automatizar acá)
- `curl` contra producción después de cada deploy de las fases C y D
  (acceptance §1).
- Rich Results Test de Google sobre 3 fichas.
- Vista previa de WhatsApp de una ficha con nombre (iPhone real: Mariano).
- Search Console: enviar el sitemap e inspeccionar 5 URLs (Mariano).
- Duración del deploy en Netlify, antes y después (RNF-10).

---

## 15. Orden de publicación

Cada paso es un push a `main` y un deploy. El SEO de la Fase C no se mezcla con
los datos del piloto en un mismo commit: así, si algo sale mal, se revierte lo
que corresponde.

| # | Qué sale | Efecto visible |
|---|---|---|
| 0 | Línea de base de §11 (Search Console + GA4), **antes** de todo | Ninguno |
| 1 | Scripts + registro con el piloto aprobado (`scripts/`) y `lib/nombreDiseno.js`, que usan los scripts y todavía no importa ninguna pantalla | Ninguno: el registro no se publica y el bundle no cambia |
| 2 | Fases B + C + D juntas: helpers, pantallas, buscador, prerender, function, regla, sitemap, JSON-LD, y los manifests con los nombres del piloto | Las ~280 fichas del piloto con nombre y URL nueva; todas las fichas y categorías con HTML propio |
| 3 | Resto del catálogo, por tandas de categorías (solo datos: registro + manifests + `buscador.json`) | Más fichas con nombre en cada tanda |
| 4 | Fase E: feed con los diseños sin marca → una semana mirando el diagnóstico → feed con los neutros | Títulos nuevos en Meta |
| 5 | Search Console: enviar el sitemap y pedir indexación de las 10 fichas del piloto con más visitas (Mariano) | — |

**¿Por qué B, C y D juntas?** Si las fichas se vuelven indexables (C) antes de
cambiar las URLs (D), Google indexa las numéricas y después tiene que procesar
6.757 redirecciones. Juntas, lo primero que indexa es la URL definitiva.

---

## 16. Hallazgos fuera de scope

| Hallazgo | Dónde | Propuesta |
|---|---|---|
| El resto de las rutas del SPA (Home aparte) sigue declarando el canonical del Home en el HTML inicial: landings `/calcos-termo`…, `/mayorista`, `/negocio`, legales | `frontend/index.html` | Spec aparte: un fallback del SPA servido desde un `spa.html` sin canonical, y `index.html` solo para `/`. Toca el fallback del que depende `/api/*`, por eso no entra acá |
| `/categoria/{inexistente}` también devuelve 200 con el Home | SPA fallback | Mismo mecanismo de §6 para `/categoria/*`, en esa spec aparte |
| El término de búsqueda viaja al `dataLayer` sin recorte: si alguien pega un mail en el buscador, llega a GA4 y Meta | `lib/analytics.js:484-494` | Recortar a 100 caracteres y descartar lo que parezca mail o teléfono. Fix chico, aparte |
| `feedImage()` del feed y el `og:image` de la ficha arman la misma URL del CDN en dos lugares | `build-meta-feed.mjs`, `fichaEstatica.js` | Unificar cuando se toque el feed por otra razón |
| La rama `fix/seo-canonical-pago-epicalcos` (local, sin mergear) toca `seo.js` e `index.html` | rama local | Revisar si sigue haciendo falta o si se borra. No se mergea con esta spec |

---

## 17. Dependencias nuevas

**Ninguna.** `fetch` es nativo en Node 20, el CSV se parsea con código propio y
el slug con `String.prototype.normalize`. La única candidata, el SDK de
Anthropic como devDependency del script, está descartada en D-8.

---

## 18. Preguntas abiertas del diseño

- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — Que `output_config.format` funcione
      dentro de `params` de la Batches API con el modelo elegido. Se prueba con
      un lote de 3 diseños antes del piloto (tasks 1.5).
- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — La duración real del deploy con 6.829
      archivos HTML que cambian en cada build (RNF-10, §5.4). Se mide en el
      primer deploy de la Fase C.
- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — Que Netlify aplique el shadowing de la
      regla `/producto/*` con los `.html` anidados (`/producto/anime/x` →
      `dist/producto/anime/x.html`), como lo hace con `/personalizados`. Solo se
      puede verificar en producción (H-14): es el primer `curl` de acceptance.
- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — Que, invocada por el rewrite,
      `event.path` traiga la ruta original (`/producto/anime/20`) y no
      `/.netlify/functions/ficha`. Si no la trae, la regla pasa a
      `/producto/*  /.netlify/functions/ficha?ruta=:splat  200` (en los dos
      archivos) y la function lee `ruta`. Se verifica con el primer `curl` de
      AC-U2.
- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — Que `=IMAGE()` de Sheets cargue bien
      cientos de miniaturas por pestaña. Si se traba, se exporta una pestaña por
      cada 200 diseños.
