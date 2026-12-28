# Design — Diseños con nombre que se pueda buscar (en el sitio y en Google)

| | |
|---|---|
| **Spec** | `048-nombres-buscables` |
| **Requirements** | [`requirements.md`](requirements.md) |
| **Fecha** | 15/12/2026 · actualizado el 26/12/2026 con las decisiones de Mariano |
| **Estado** | `IN PROGRESS` — publicada el 26/12/2026 |

> **Este documento define CÓMO se implementará.** Está escrito con las decisiones
> de Mariano del 26/12/2026 (`requirements.md` §0): URLs con nombre, nombre propio
> también en Meta, revisión a cargo de Claude, y nombrado en sesión, sin API.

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
| H-19 | Specs previas: **018** (7/9/2026) diseñó el registro `nombres.json` y decidió no cambiar URLs. **046** pidió nombres para 300 diseños, "sin marcas ajenas". Ninguna se implementó (no existe `nombres.json`). Desde el 26/12/2026 la 018 está en `DISCARDED` y la 046 ya no incluye nombres | `specs/018-*`, `specs/046-*` |
| H-20 | **Los nombres ya existen** (26/12/2026): `nombres.csv`, en esta carpeta, con las 6.757 claves. Medido: máximo 50 caracteres, ningún slug vacío, 137 nombres de una palabra y 598 de más de seis, 4.839 nombres distintos, 94 copias y 431 `revisar`. La columna `nombre` termina en ` #N`, el número en la categoría: hay que sacarlo al importar | `specs/048-nombres-buscables/nombres.csv` |

**Comentarios que esta spec contradice, y por qué ya no aplican:**
- `generate-sitemap.mjs:7` ("los productos no se incluyen todavía… thin
  content"): se incluyen **solo** los que tienen nombre aprobado, que es
  exactamente la condición que ponía el comentario.
- `searchCatalog.js:160` ("no hay forma de matchear un diseño suelto"): ahora
  la hay. El comentario se reescribe, no se borra: sigue siendo cierto para los
  diseños sin nombre.
- La decisión RN-2 de la 018 ("las URLs no cambian") la revirtió P-1. Ver
  `requirements.md` §0.

---

## 1. Arquitectura propuesta

```
 specs/048-nombres-buscables/nombres.csv      frontend/public/stickers/<cat>/<n>.webp (nuevos)
   (los 6.757, una sola vez)                    │  Claude mira cada imagen en la sesión
              │                                 │
              ▼                                 ▼
 scripts/nombres.mjs  importar            scripts/nombres.mjs  agregar
              │  deriva tags, alt y marca       │
              ▼                                 ▼
 scripts/data/nombres.json   (estado: propuesto; registro, NO publicado)
              │  scripts/nombres.mjs muestra → láminas imagen + nombre → revisa Claude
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
  /producto/anime/goku-nino-silueta-…-20  → archivo estático (CDN)       200
  /producto/anime/20  (sin archivo)        → regla /producto/* → function ficha → 301
  SPA: tarjetas/ficha leen nombre del manifest; el buscador baja buscador.json al usarse
```

### Decisiones y alternativas descartadas

| # | Decisión | Alternativa descartada | Por qué |
|---|---|---|---|
| D-1 | **Registro aparte** `scripts/data/nombres.json`, con clave `"<cat>/<num>"` (la misma de `skus.json`) | Escribir los nombres directo en `public/data/<cat>.json` | `build-catalog` pisa el manifest entero en cada corrida (H-6). Es el mismo accidente que casi le pasa a los SKUs |
| D-2 | El registro vive **fuera de `public/`** | Al lado de `skus.json` | Tiene propuestas sin aprobar y qué diseños muestran una marca ajena, y nada de eso tiene por qué ser público. Al manifest llega solo lo aprobado y visible: nombre, slug, tags y alt |
| D-3 | **Slug derivado del nombre + número al final**, calculado en `build-catalog` y guardado en el manifest | Slug sin número; slug guardado en el registro | Con el número, la URL es única aunque se repita el nombre, y un nombre corregido no rompe el link viejo: se resuelve por el número y se redirige (RF-U3). Calcularlo en el build deja una sola fuente: la function y el front leen `item.slug` y no necesitan un espejo del slugify (H-15) |
| D-4 | **HTML estático por ficha y por categoría en el postbuild**, con `prerenderRuta()` (H-3) | (a) No prerenderizar: Google ejecuta JS; (b) Netlify Function que arma el HTML en cada pedido; (c) Edge Function | (a) Google renderiza JS, pero el HTML inicial declara canonical = Home, y Google puede quedarse con esa señal ("Duplicada: Google eligió otra canónica"). Además, WhatsApp, Instagram y el rastreador de Meta no corren JS. (b) Arranque en frío de 200-500 ms en la página donde aterrizan los anuncios. (c) Es un runtime nuevo (Deno) que no se puede probar acá: `netlify dev` no corre (H-14). Queda como alternativa si el deploy se vuelve lento (§5.4) |
| D-5 | **Una sola regla** `/producto/*  /.netlify/functions/ficha  200`, que Netlify solo aplica cuando **no** hay archivo (regla no forzada) | 6.757 reglas `301`, escritas en los dos archivos | 13.500 líneas espejadas a mano, una regla nueva por cada diseño y por cada corrección de nombre. Con una regla, el archivo estático manda, y la function solo atiende lo que no existe: URLs viejas, nombres viejos y números borrados |
| D-6 | **Índice del buscador aparte** (`buscador.json`), descargado la primera vez que alguien usa el buscador | Hornearlo en el bundle | Son ~140 KB comprimidos sobre un Home que es eager por LCP (regla 12). Así el Home no paga nada |
| D-7 | **Revisión en la sesión**, sobre láminas con la imagen y el nombre al lado (P-3) | Planilla en Google Sheets con `=IMAGE()`; página de revisión propia | Revisa Claude: la planilla era para que revisara una persona. Mariano corrige diciéndolo, y Claude lo aplica con `corregir` |
| D-8 | **Nombrado en la sesión, sin API** (P-4, P-5) | Message Batches API (~US$ 25 el catálogo) | El catálogo ya está nombrado (H-20) y los diseños nuevos los sube Mariano en una sesión con Claude. Sin credenciales, sin costo por lote y sin código que mantener |
| D-9 | Las fichas **sin** nombre se generan igual, pero con `noindex,follow` | No generarlas; indexarlas todas | No generarlas deja esas URLs con el canonical del Home (H-1). Indexar 6.757 páginas casi idénticas le resta calidad al sitio |
| D-10 | Las copias (H-12) llevan **canonical al original** | `noindex` en la copia | El canonical concentra señales en una URL y deja que la copia siga sirviendo a quien llega por la otra categoría |
| D-11 | Sitemap partido: `sitemap.xml` pasa a índice, con `sitemap-paginas.xml` y `sitemap-fichas.xml` | Un solo archivo | Search Console informa enviadas e indexadas **por archivo**: es la métrica principal de §11 |
| D-12 | El HTML de la ficha trae los datos del diseño (`<script type="application/json" id="ficha-datos">`) y `Producto` arranca con eso | Que `Producto` siga esperando el manifest | Sin la semilla, la imagen del HTML estático desaparece detrás del esqueleto de carga y vuelve a aparecer: un salto visible justo en la página de aterrizaje de los anuncios (RF-S13) |
| D-13 | En el feed, **el mismo nombre que en la tienda** (P-2) y `custom_label_1` con `marca_tercero`/`propio` | Nombre neutro en Meta | Decisión de Mariano. La etiqueta permite excluir los de marca de una campaña sin tocar el feed, y el orden de publicación de §9 acota el riesgo |
| D-14 | **Tags y alt derivados** del nombre y la categoría, con una tabla de sinónimos y correcciones a mano | Escribirlos mirando cada imagen | El nombre ya dice qué se ve. Volver a mirar 6.757 imágenes para un alt un poco más rico no cambia el buscador, y se puede mejorar por diseño más adelante |

---

## 2. Componentes afectados

### Archivos nuevos

| Archivo | Responsabilidad |
|---|---|
| `scripts/nombres.mjs` | Todo lo del registro (§7): `importar`, `agregar`, `muestra`, `aprobar`, `corregir` e `informe`. Con `--dry` no escribe |
| `scripts/data/sinonimos.json` | Tabla para los tags: `"gato": ["gatito","michi"]`, `"termo"` no va (es un uso). Se amplía sin tocar código |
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
| `scripts/build-meta-feed.mjs` | `title`, `description` y `link` por diseño. `custom_label_1` = marca. **El cálculo de SKU no se toca** | 🔴 feed vivo en Meta; mitigado por el test de SKUs (§9) |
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
| `docs/analytics.md`, `docs/architecture.md`, `docs/database.md` | Parámetros nuevos, prerender de fichas y registro de nombres | 🟢 |

### ⚠️ Módulos compartidos

| Módulo | ¿Se toca? | Quién lo importa |
|---|---|---|
| `frontend/src/config/pricing.js` | **No.** `fichaEstatica.js` lo **lee** (`ESCALERA[0].unitario`, `MINIMO_CALCOS`, `SIZES`), como ya hace `personalizadosEstatico.js` | — |
| `frontend/src/config/site.js` | **No.** Se lee `site.url` y `site.name` | — |
| `frontend/src/context/CartContext.jsx` | **No.** La línea sigue armándose con `sticker.name`. Lo que cambia es el `name` que le pasan los llamadores: `nombreLinea()` = "Goku Niño Silueta Dragon Ball · Anime #20". Así el pedido conserva la referencia (H-10, P-6) sin tocar el módulo | — |
| `netlify/functions/lib/pricing.js` | **No.** El título de la línea no participa del precio (H-11). Con el nombre más largo (50) y la categoría más larga queda por debajo de 100 caracteres, contra un tope de 150 | — |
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
    "generadoPor": "scripts/nombres.mjs",
    "actualizado": "2026-12-28"
  },
  "disenos": {
    "anime/20": {
      "estado": "aprobado",
      "nombre": "Goku Niño Silueta Dragon Ball",
      "tags": ["anime", "goku", "dragon ball", "dbz"],
      "alt": "Calco de Goku Niño Silueta Dragon Ball, categoría Anime",
      "marca": true,
      "revisar": false,
      "propuesto": "2026-12-26",
      "revisado": "2026-12-28",
      "corregido": false
    }
  }
}
```

- `estado`: `propuesto` · `aprobado` · `rechazado`. Una clave que no está es un
  diseño sin nombre.
- `nombre` va **sin** el `#N` (P-6): el número ya es la clave y se agrega al
  mostrar.
- `marca`: `true` si muestra un personaje, logo, club, artista o marca de un
  tercero. Se deriva de la categoría (§7.2) y se corrige por diseño.
- `revisar`: `true` en los 431 que no se pudieron identificar. Informativo una
  vez aprobados: sirve para listárselos a Mariano.
- `problemas` (opcional): lo que la validación automática encontró (§7.3).
  Fuerza la revisión.
- `copiaDe` (opcional): clave del original, en las copias de `duplicados.json`
  (§7.2). La entrada se copia del original y se actualiza si el original cambia.
- Se escribe con archivo temporal + `rename`. Un corte a mitad de una corrida no
  deja un JSON roto.
- Peso estimado con el catálogo completo: ~2 MB. Está fuera de `public/`, así
  que no se publica ni pesa en el sitio.

### 3.2 Manifest, después — `public/data/<cat>.json`

```json
{"id":"anime-20","file":"/stickers/anime/20.webp","sku":"000020","stock":50,
 "nombre":"Goku Niño Silueta Dragon Ball","slug":"goku-nino-silueta-dragon-ball",
 "tags":["anime","goku","dragon ball","dbz"],
 "alt":"Calco de Goku Niño Silueta Dragon Ball, categoría Anime"}
```

Los cuatro campos son **opcionales**: un diseño sin nombre aprobado queda como
hoy. Medido: `anime.json` pesa hoy 9,1 KB y `flores.json` 19,2 KB. Suman ~150
bytes por diseño (+18 KB y +36 KB sin comprimir, ~+5 KB y ~+9 KB comprimidos). Se
descarga solo al entrar a esa categoría.

### 3.3 Índice del buscador — `public/data/buscador.json`

```json
{"v":1,"c":{"anime":[[20,"Goku Niño Silueta Dragon Ball","anime dbz","000020"], …], …}}
```

Agrupado por categoría para no repetir el slug. Por fila: número, nombre, tags
que no estén ya en el nombre y SKU (para el "agregar" rápido de los resultados con su `catalogSku`, de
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
| Subida en cada deploy | **Todas** las fichas cambian en cada build, porque el hash de los assets está en cada archivo. Netlify sube solo lo que cambió, pero acá cambian todas | duración del deploy en Netlify, antes y después (tasks 7.5) |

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
- Log: `[ficha] 301 /producto/anime/20 → …/goku-nino-silueta-dragon-ball-20` y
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

## 7. Registro de nombres — `scripts/nombres.mjs`

Un solo script sin red ni credenciales. Escribe `scripts/data/nombres.json`.

### 7.1 Comandos

| Comando | Qué hace |
|---|---|
| `importar <csv>` | Carga la lista de H-20 como `propuesto`. **Nunca** toca una entrada `aprobado` o `corregido`, salvo `--forzar anime/20,anime/22` (RF-G6) |
| `agregar <json>` | Lo mismo para diseños nuevos, desde `{"anime/119": "Nombre"}`. Si la clave ya tiene nombre aprobado, avisa y no la pisa |
| `muestra` | Arma la lista de RF-G3: los `revisar`, los que tienen `problemas` y el 10 % al azar del resto (mínimo 5 por categoría), con semilla fija. Con `--categoria x` lista la categoría entera |
| `corregir <clave> "<nombre>"` | Cambia el nombre, vuelve a derivar slug, tags y alt, y marca `corregido: true` |
| `aprobar` | Pasa a `aprobado`. Exige el resultado de la muestra por categoría: con más de 5 % de errores se niega y pide la categoría entera (RF-G4) |
| `informe` | Conteo por estado y categoría, % de error de la muestra y los `revisar` que quedan |

`importar` y `agregar` sacan el ` #N` final del nombre y verifican que ese número
sea el de la clave. Si no coincide, frenan: una fila corrida le pondría a cada
diseño el nombre del de al lado.

### 7.2 Lo que se deriva

- **`tags`**: la categoría y sus alias (`aliases.json`), y los sinónimos de cada
  palabra del nombre (`sinonimos.json`). Sin stopwords ni usos (§8.2), hasta 8.
- **`alt`**: `Calco de {nombre}, categoría {categoría}`. Si el nombre ya contiene
  la categoría, va sin el final.
- **`marca`**: por categoría (`disney`, `nike`, `boca-juniors`, `taylor-swift`…
  → `true`; `flores`, `frases`, `mandalas`… → `false`), más una lista de términos
  para las categorías mixtas (`memes`, `frases`, `aesthetic`, `vsco`, `verano`…:
  "Dragon Ball", "Starbucks", "Snoopy"…). Ante la duda, `true`: lo peor que pasa
  es que ese título llegue a Meta una semana después.
- **Copias** (H-12): heredan la entrada del original, con `copiaDe`.

### 7.3 Validación automática

| Regla | Si falla |
|---|---|
| Nombre no vacío y ≤ 50 caracteres | `problemas: ['largo']` |
| Sin "calco", "sticker", "calcomanía", "diseño" ni ` #N` | `problemas: ['palabra']` |
| Sin las palabras prohibidas del copy (RF-N8) en ningún campo | `problemas: ['copy']` |
| `slugDiseno(nombre)` no vacío | `problemas: ['slug']` |
| `alt` ≤ 125 caracteres y entre 1 y 8 tags | `problemas: ['derivado']` |
| La clave existe como imagen y no falta ninguna | El comando frena y lista las que sobran o faltan |

### 7.4 Revisión (P-3)

La hace Claude en la sesión: arma láminas con la imagen y el nombre propuesto (en
la carpeta temporal, no en el repo) y compara una por una.

- **Los 431 `revisar`**: si la imagen da una pista que se pasó por alto (texto,
  número, escudo), se corrige. Si no, queda el nombre descriptivo. **Nunca se
  identifica a una persona real solo por la cara** (RF-N3).
- **La muestra**: cuenta como error un personaje, equipo o texto equivocado. No
  cuenta un nombre correcto que se podría redactar mejor.

**Límite conocido:** revisa el mismo que nombró, así que un error de criterio se
puede repetir. Por eso la muestra se mira de nuevo desde la imagen, y cualquier
nombre se corrige después sin romper links (RF-U3).

### 7.5 Diseños nuevos (P-4)

Mariano pasa las imágenes en una sesión. El orden del pipeline queda:

```bash
# Los .webp nuevos van a mano, con el número que sigue. El importador completo
# NO: renumera todo y deja los nombres sobre otros dibujos (26/12/2026).
node scripts/build-duplicados.mjs
# Claude mira cada imagen nueva y escribe el JSON de nombres
node scripts/nombres.mjs agregar nuevos.json && node scripts/nombres.mjs aprobar
node scripts/build-catalog.mjs            # aplica lo aprobado
node scripts/build-portadas.mjs
node scripts/build-meta-feed.mjs
```

Todo entra en el mismo commit: el diseño nuevo sale con nombre desde el primer
deploy. `nombres.test.js` **informa** (no falla) si queda alguno sin nombre; ese
se publica igual, con URL numérica y `noindex`.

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
| `title` | `{nombre} · {categoría}`, con personajes y marcas (P-2) | `{categoría} · Calco #{n}` (hoy) |
| `description` | `Calco de {título} ({categoría}). Vinilo premium resistente al agua y al sol, en 4 y 6 cm. Packs desde {MINIMO_CALCOS} calcos, combinables entre categorías. Hecho en Rosario, envíos a todo el país.` | la de hoy |
| `link` | `{SITE}{urlFicha()}` | `{SITE}/producto/{cat}/{n}` |
| `custom_label_1` | `marca_tercero` / `propio` | vacío |

Publicación en dos pasos (RF-F7): la primera regeneración usa el nombre solo en
los diseños con `marca: false`. Los de marca conservan el título de hoy hasta que
pase una semana sin rechazos nuevos en el diagnóstico (tasks 8.4), y después salen
**con su nombre propio**. Después de cada regeneración, en Commerce Manager:
"Volver a cargar" el feed (memoria del feed: sin eso Meta tarda un día).

---

## 10. Integraciones

| Servicio | Cambio | ¿Puede bloquear la venta? |
|---|---|---|
| Mercado Pago | El `title` del ítem pasa a incluir el nombre. El precio no cambia | No |
| Notion / Resend (mail del pedido) | Muestran el `title` nuevo, con la referencia "Anime #20" (P-6) | No |
| Meta (Pixel / CAPI) | `content_name` con nombre; `content_ids` = SKU de siempre | No |
| Meta (catálogo) | Feed con títulos nuevos (§9) | No: el feed no participa del checkout |
| Google Search Console | Enviar `sitemap.xml` (índice) e inspeccionar URLs: acción de Mariano | No |

### Variables de entorno nuevas

**Ninguna.**

---

## 11. Seguridad

- [x] Ningún secreto nuevo: el nombrado no usa ninguna API (D-8).
- [x] La function valida `cat` con regex y contra `catalog.json`, solo hace
      `fetch` a su propio origin y a tres rutas fijas, y responde 405 a lo que
      no sea `GET`/`HEAD`.
- [x] Las 301 llevan el `rawQuery` tal cual, sin interpretarlo. El destino
      siempre es una ruta propia que empieza con `/`, así que no hay open
      redirect.
- [x] El HTML del prerender escapa todo texto con `esc()` (nombres y alt son
      texto libre). El JSON de la semilla y del JSON-LD
      escapa `<` como `<` (`jsonEnScript`, ya existe en `prerender.js`).
- [x] Sin PII: el registro no tiene datos de clientes. Las personas reales que la
      imagen no identifica quedan descriptas, no nombradas (RF-N3).
- [x] CSP: sin orígenes nuevos (`buscador.json` es del mismo origen).
- [x] Logs de la function sin query string, porque `fbclid` y `gclid`
      identifican campañas.

| Riesgo | Mitigación |
|---|---|
| Un nombre con HTML o `"` rompe el `<head>` | `esc()` y un test con `<script>` en el nombre |
| Nombre ofensivo o equivocado publicado | Nada se publica sin `aprobado` (RF-G2), con compuerta de muestra |
| Denuncia de marca por el título | Riesgo aceptado (P-2). Salen en dos pasos, `custom_label_1` permite excluirlos y volver al título de hoy es regenerar el feed |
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
| Un nombre no valida | Queda `propuesto` con su `problema`: no se publica hasta corregirlo | Ese diseño, como hoy |
| El CSV tiene una clave de más, de menos o corrida | `importar` frena sin escribir y lista cuáles | — |
| Meta rechaza productos por el título | Volver esos diseños al título de hoy y regenerar | — |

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
  revertible, y un nombre se puede apagar solo pasándolo a `rechazado`.

---

## 14. Testing

### Tests nuevos

| Archivo | Qué verifica |
|---|---|
| `nombreDiseno.test.js` | Slug: `"Choose happy"` → `choose-happy`; `"Ñandú en el Aconcagua"` → `nandu-en-el-aconcagua`; solo emojis → vacío; > 50 caracteres recorta en guion. `parseFicha`: `goku-20`, `20`, `goku-20/`, `goku` (sin número). Fallback sin nombre. `nombreLinea` = "Goku Niño Silueta Dragon Ball · Anime #20" |
| `fichaEstatica.test.js` | Título ≤ 60 o la regla de recorte; descripción ≤ 155; categoría no repetida; copia → canonical del original; sin nombre → `noindex` y textos de hoy; precio del JSON-LD == `ESCALERA[0].unitario`; `sku` = SKU de Meta; escape de `<script>` en el nombre; el precio visible del cuerpo == el del JSON-LD |
| `buscarDisenos.test.js` | "sticker de mate con frase" → solo diseños con `mate` **y** `frase`; "gatos" encuentra `gato`; "GOKU"/"gokú"; "calco para termo" → sin búsqueda de diseños; orden nombre > tags; estable |
| `fichaRedirect.test.js` | `/producto/anime/20` → 301 slug; con `?utm_source=x&fbclid=y` conserva la query; nombre viejo → 301 actual; número inexistente → 301 categoría; categoría inexistente → 301 `/categorias`; canónica sin archivo → shell (sin bucle); `POST` → 405; headers de seguridad == `netlify.toml` |
| `nombres.test.js` | Cada clave del registro existe en un manifest. Cada manifest con `nombre` tiene `slug`, y el `slug` == `slugDiseno(nombre)`. Ningún nombre publicado viola RF-N2/RF-N8. Ningún `rechazado`/`propuesto` llegó a un manifest. **`skus.json` no cambió respecto de `origin/main`** (mismo conteo y mismas claves con el mismo valor: guardia de RNF-7). Informa cuántos quedan sin nombre |
| `prerender.test.js` (ampliar) | `robots` se reemplaza; la semilla se inserta una sola vez; idempotente |
| `redirects.test.js` (ampliar) | La regla `/producto/*` existe en los dos archivos y está antes del `/*` |
| Feed (en `nombres.test.js` o propio) | Correr el armado del feed en memoria: mismo conjunto de `id` que el CSV de hoy; `title` con nombre o el de hoy según `marca` y el paso; `link` == `urlFicha` |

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
los datos en un mismo commit: así, si algo sale mal, se revierte lo
que corresponde.

| # | Qué sale | Efecto visible |
|---|---|---|
| 0 | Línea de base de §11 (Search Console + GA4), **antes** de todo | Ninguno |
| 1 | `scripts/nombres.mjs`, el registro con todo el catálogo revisado y aprobado, y `lib/nombreDiseno.js`, que todavía no importa ninguna pantalla | Ninguno: el registro no se publica y el bundle no cambia |
| 2 | Fases B + C + D juntas: helpers, pantallas, buscador, prerender, function, regla, sitemap, JSON-LD y los manifests con nombre | Todas las fichas con nombre y URL nueva, y todas las fichas y categorías con HTML propio |
| 3 | Fase E: feed con los diseños sin marca → una semana mirando el diagnóstico → feed con el resto, también con nombre propio | Títulos nuevos en Meta |
| 4 | Search Console: enviar el sitemap y pedir indexación de las 10 fichas con más visitas (Mariano) | — |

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

**Ninguna.** El CSV se parsea con código propio y el slug sale de
`String.prototype.normalize`.

---

## 18. Preguntas abiertas del diseño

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

---

## 19. Enmienda E-1 (26/12/2026)

**QR (RF-E1).** 11 archivos y sus entradas en `nombres.json`. Sus SKUs quedan en
`skus.json` (es append-only) y sus URLs van a la categoría por la regla de §6.
Se recuperan del historial de git.

**Archivos con nombre (RF-E2).** `scripts/renombrar-stickers.mjs` deja cada imagen
como `{slug}-{n}.webp`, lo mismo que su ficha. `urlImagen()` y `numDeArchivo()`
(`lib/nombreDiseno.js`) son el único lugar que arma y que lee ese nombre.
- `ficha` resuelve una imagen que no existe por su número, contra el manifest →
  301 al archivo de hoy. No redirige a sí misma: si falta el archivo, 404.
- `portadaDe()` sorteaba un número entre 1 y la cantidad. Ya no puede adivinar el
  archivo: elige siempre de `portadas.json`, que ahora trae nombres de archivo, 12
  por categoría y para **todas** las categorías (23 KB; con las ~4.000 elegibles
  pesaría más que el resto de los datos del Home).

**Cortados (RF-E4).** La imagen iba con `h-full` adentro de un grid con
`aspect-square`. En Chrome la fila se estira hasta el alto natural de la foto y el
100 % se calcula contra esa fila: 17 de los primeros 48 de Disney desbordaban. Con
`absolute inset-0` no hay fila que se estire. Mismo cambio en `StickerCard`,
`SuggestedStickers`, `PackBuilder`, `CategoryCard`, `Producto` y su HTML
prearmado. En Safari no pasaba.

**Chicos (RF-E5).** `scripts/encuadrar-stickers.py` (Python + Pillow, corre a
mano) busca el dibujo, recorta un cuadrado con 4 % de aire y lo lleva a 600 px.
Solo toca los de fondo claro que ocupan menos del 86 %: 3.192 de 6.746. Correrlo
de nuevo no cambia nada. Además, el manifest marca con `fondo: 1` las imágenes sin
transparencia, y esas van de borde a borde en la tarjeta. Los recortes conservan
8 px de aire.

**Límite:** los originales también son de 600 px, así que un dibujo que ocupaba un
tercio del cuadro queda algo más blando. En la tarjeta no se nota.

### Enmienda E-2 — derechos (RF-E6 a RF-E9)

**Derechos.** Los recortes salieron de planchas de impresión, donde se giran para
aprovechar el papel. El ángulo no se puede calcular: se miraron los 2.161 y se
anotó el de cada uno en `scripts/data/enderezados.json`, con el md5 del archivo
torcido. `enderezar-stickers.py` gira solo si el md5 coincide, así que correrlo dos
veces no los da vuelta de nuevo. Los de fondo gris ya venían derechos.

**Transparentes chicos.** `encuadrar-stickers.py` ahora también les saca el margen
vacío a los recortes: 349 ocupaban menos del 86 % del cuadro.

**Las imágenes conservan su dirección.** No hace falta invalidar nada: el sitio las
sirve con `max-age=0, must-revalidate`. Si algún día se les pone caché larga (spec
030), un cambio como este tardaría en verse.

**Originales de iCloud.** Los importadores renumeraron y sacaron repetidos, así que
el archivo `88.png` no es el diseño 88. Se empareja por parecido de imagen contra la
versión del catálogo anterior a E-1. Lo que no tiene pareja segura conserva su
nombre. El CSV con el nombre anterior de cada uno queda en la misma carpeta.

### Enmienda E-3 — sin fondo (RF-E10 a RF-E12)

**Imágenes.** 6.038 archivos de `public/stickers` reemplazados por su recorte, con el
mismo nombre. La marca `fondo` del manifest, que decide el margen y la sombra de cada
tarjeta, la recalcula `build-catalog.mjs`: quedan 17 con fondo. No hay cambios en las
tarjetas: el recorte ya era un caso previsto.

**Redes.** Meta y WhatsApp reciben un JPG de Netlify Image CDN, que pinta la
transparencia de negro (se probó: ni `bg` ni `fit` lo cambian, ni importa el color
guardado debajo). Ya les pasaba a ~2.150 recortes. Se agrega `public/redes/`, con el
mismo diseño sobre el gris del catálogo: los 4.585 que venían con fondo son el archivo
anterior sin tocar (mismo blob en git) y el resto se aplanó. La usan `og:image`
(`fichaEstatica.js`) y el feed (`build-meta-feed.mjs`) vía `archivoRedes()`.
La mantiene `scripts/build-redes.py`; si falta una, un test frena el deploy.
- Alternativas descartadas: PNG con transparencia (no se sabe sobre qué color lo
  muestra cada red) y componer en una function (necesita una librería de imágenes).

**Portadas.** `build-portadas.mjs` ahora conserva las ya elegidas. `CategoryCard` suma
una sombra suave: el contorno blanco se perdía sobre el gris.

**Volver atrás:** `git revert` del commit.
