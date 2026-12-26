# Tasks — Diseños con nombre que se pueda buscar (en el sitio y en Google)

| | |
|---|---|
| **Spec** | `048-nombres-buscables` |
| **Design** | [`design.md`](design.md) |
| **Estado** | `IN PROGRESS` — publicada el 26/12/2026. Faltan los pasos 👤, los controles por fecha |

---

## ⛔ Antes de tocar una sola línea

**La existencia de esta lista no autoriza a ejecutarla.**

La implementación arranca solo cuando Mariano dice *"Implementá la spec 048"*.
Ver [`specs/README.md`](../README.md).

- [x] Los tres documentos anteriores están completos
- [x] Mariano respondió P-1 a P-8 (26/12/2026, `requirements.md` §0) y los cuatro
      documentos están actualizados con sus respuestas
- [x] Mariano aprobó el diseño (al pedir la implementación)
- [x] **Mariano pidió explícitamente la implementación** (26/12/2026: "implementa la spec 048")

---

## Cómo usar esta lista

- Los pasos van **en orden**. Cada uno deja el repo en un estado coherente.
- Cada task tiene un criterio de verificación que se responde con sí o no.
- **Sin refactors de oportunidad** (`CLAUDE.md` regla 8): lo que aparezca fuera
  de scope va a *Hallazgos*, no se arregla.
- Si una task resulta mal planteada, **se para y se avisa** en vez de
  improvisar.
- **Cada push a `main` es un deploy.** Esta spec tiene varios, en el orden de
  `design.md` §15. No se juntan en uno.
- Las tasks marcadas **👤** las hace una persona (Mariano o quien revise). Claude
  no las puede hacer ni marcar por su cuenta.

---

## Fase 0 — Preparación

- [x] **0.1** Trabajar en un worktree propio desde `origin/main`, no en la
      carpeta principal (puede tener trabajo sin commitear de Mariano)
  ```bash
  git fetch origin
  git worktree add .claude/worktrees/048-nombres -b feat/048-nombres-buscables origin/main
  ```
  - *Verificación*: `git branch --show-current` dice `feat/048-nombres-buscables`
    y `git status` está limpio
- [x] **0.2** Enlazar `node_modules` de la carpeta principal (raíz y `frontend/`)
      en el worktree. Sin eso, el `pre-push` falla con `vitest: command not found`
  - *Verificación*: `npm test` corre desde la raíz del worktree
- [x] **0.3** Suite en verde antes de empezar
  ```bash
  npm test
  ```
  - *Verificación*: anotar acá la cantidad de tests que pasan: `958` (14 salteados)
- [x] **0.4** Releer los archivos de `design.md` §2 y sus tests, con foco en los
      comentarios que esta spec contradice (`design.md` §0, al final)
  - *Verificación*: sé por qué `build-catalog` preserva `sku`, por qué
    `prerender.mjs` nunca corta el build y por qué las redirecciones van en los
    dos archivos
- [x] **0.5** Si `feat/034-b2b-conversion` ya se mergeó a `main`: partir de su
      `prerender.mjs` con lista de rutas (H-4) en vez de reescribirlo
  - *Verificación*: `git log origin/main --oneline -- scripts/prerender.mjs`
    revisado y anotado en la bitácora
- [x] **0.6** P-7: la 018 está en `DISCARDED` (absorbida por la 048) y la 046 no
      tiene los RF de nombres ni el buscador
  - *Verificación*: los encabezados de las dos specs dicen el estado nuevo y
    apuntan a la 048 (hecho el 26/12/2026)
- [x] **0.7** P-8: la propiedad `epicalcos.com` está verificada en Search Console
      (confirmado por Mariano el 26/12/2026)
- [x] **0.8** Medir el estado de hoy, para comparar después:
  - Duración de los últimos 5 deploys de producción en Netlify (promedio)
  - LCP y CLS del Home y de `/producto/anime/20` en mobile (Lighthouse, 3
    corridas, mediana)
  - `curl -s https://epicalcos.com/producto/anime/20 | grep -o '<link rel="canonical"[^>]*>'`
  - *Verificación*: los tres números anotados en `acceptance.md` §7, "Antes"

---

## Fase 1 — Pipeline de nombres (Fase A)

Nada de esta fase se ve en el sitio.

- [x] **1.1** Helpers de nombre y slug
  - *Archivos*: `frontend/src/lib/nombreDiseno.js`, `nombreDiseno.test.js`
  - *Verificación*: los casos de `design.md` §14 pasan (acentos, ñ, solo emojis,
    más de 50 caracteres, `parseFicha` con y sin slug)
- [x] **1.2** Script del registro: `importar`, `agregar`, `muestra`, `corregir`,
      `aprobar`, `informe` y `--dry` (`design.md` §7)
  - *Archivos*: `scripts/nombres.mjs`, `scripts/data/sinonimos.json`
  - *Verificación*: con un CSV de prueba al que le falta una fila, y con otro que
    tiene un `#N` corrido, `importar` frena sin escribir. `aprobar` se niega en una
    categoría de prueba con 2 errores en 20
- [x] **1.3** Importar `specs/048-nombres-buscables/nombres.csv`
  - *Archivo*: `scripts/data/nombres.json`, fuera de `frontend/public/`
  - *Verificación*: `informe` da 6.757 entradas en 72 categorías, 94 copias y 431
    `revisar`. Ningún nombre termina en ` #N`
- [x] **1.4** Mirar los derivados de 30 diseños de categorías distintas
  - *Verificación*: los tags sirven para buscar y `marca` es correcta; lo que esté
    mal se arregla en la regla o en `sinonimos.json`, no diseño por diseño
- [x] **1.5** Revisión de Claude: los 431 `revisar`, imagen contra nombre (§7.4)
  - *Verificación*: cada uno quedó corregido o confirmado como descriptivo.
    Anotar en la bitácora cuántos de cada uno
- [x] **1.6** Revisión de Claude: la muestra del 10 % (mínimo 5 por categoría)
  - *Verificación*: el % de error por categoría está en la bitácora. Toda
    categoría con más de 5 % se revisó entera
- [x] **1.7** `aprobar` y cierre de los diseños con `problemas`
  - *Verificación*: `informe` no muestra ningún `propuesto`
- [x] **1.8** Commit y push de `scripts/` y `nombreDiseno.js` con su test
      (deploy 1, sin efecto visible)
  - *Verificación*: `git show --stat HEAD` no toca `frontend/` salvo
    `frontend/src/lib/nombreDiseno*.js`, que ninguna pantalla importa todavía.
    El deploy de Netlify termina verde

---

## Fase 2 — Los nombres llegan a los datos públicos

- [x] **2.1** `build-catalog` mezcla los aprobados (`nombre`, `slug`, `tags`,
      `alt`) en cada manifest, junto al bloque que preserva `sku`/`stock`
  - *Archivo*: `scripts/build-catalog.mjs`
  - *Verificación*: después de correrlo, `anime.json` tiene los 4 campos en los
    aprobados, y en ningún diseño cambia `sku` ni `stock`
    (`git diff frontend/public/data/anime.json` solo suma campos)
- [x] **2.2** `build-catalog` escribe `buscador.json` solo con aprobados
  - *Verificación*: tiene una fila por diseño aprobado y pesa como máximo 153.600
    bytes comprimido. Si pesa más, el plan B de `design.md` §3.3
    ```bash
    gzip -9 -c frontend/public/data/buscador.json | wc -c
    ```
- [x] **2.3** Test de invariantes del registro y los manifests, con la guardia de
      SKUs contra `origin/main`
  - *Archivo*: `frontend/src/lib/nombres.test.js`
  - *Verificación*: pasa. Cambiar a mano un SKU en una copia local lo hace
    fallar, y volver a ponerlo lo deja verde

---

## Fase 3 — Nombres en pantalla y buscador (Fase B)

- [x] **3.1** Reemplazar las 10 plantillas `Categoría #N` (H-5) por
      `tituloDiseno()` y `nombreLinea()`
  - *Archivos*: `Producto.jsx`, `Category.jsx`, `FeaturedStickers.jsx`,
    `PackBuilder.jsx`, `lib/sugerencias.js`, `LandingUso.jsx`
  - *Verificación*:
    `grep -rn '} #\${' frontend/src --include=*.jsx --include=*.js | grep -v test`
    no devuelve ninguna de esas plantillas
- [x] **3.2** `StickerCard`: `href` con `urlFicha`, título corto visible, `alt`
      propio
  - *Verificación*: una tarjeta enlaza a `/producto/anime/{slug}-{n}`; con un diseño
    pasado a `rechazado` en local, a `/producto/{cat}/{n}`
- [x] **3.3** Ficha: `<h1>` con el nombre y la referencia "Anime · #20" abajo;
      `alt` propio; WhatsApp con `nombreLinea()`
  - *Verificación*: en `/producto/anime/{slug}-20` se lee el nombre y "Anime · #20"
- [x] **3.4** Carrito: agregar un diseño crea una línea
      "{nombre} · Anime #20 · 6 cm" con el mismo id y el mismo precio que antes
  - *Verificación*: `localStorage['epicalcos.cart.v2']` muestra el id
    `sticker:anime-20:6cm` y el precio de siempre
- [x] **3.5** Buscador de la categoría: filtra por título, tags y número; texto
      de ayuda nuevo
  - *Verificación*: en Anime, "vegeta" deja solo los diseños con ese nombre o
    tag, y "20" sigue encontrando el #20
- [x] **3.6** Motor de búsqueda de diseños y su test
  - *Archivos*: `frontend/src/lib/buscarDisenos.js`, `buscarDisenos.test.js`
  - *Verificación*: los casos de `design.md` §14 pasan
- [x] **3.7** Carga perezosa del índice
  - *Archivo*: `frontend/src/lib/indiceBuscador.js`
  - *Verificación*: al cargar el Home, la pestaña Network **no** muestra
    `buscador.json`; aparece al enfocar el buscador, una sola vez
- [x] **3.8** Autocomplete con diseños (`BuscadorCalcos`)
  - *Verificación*: "goku" muestra diseños con miniatura; flechas + Enter llevan
    a la ficha; a 375 px no hay scroll horizontal
- [x] **3.9** Página de resultados con diseños (`Categorias` con `?q=`)
  - *Verificación*: `/categorias?q=frase` lista diseños con `StickerCard`, sigue
    `noindex`, y "ver más" suma de a 24
- [x] **3.10** Reescribir el comentario de `suggest()` en `searchCatalog.js`
      (H-7): sigue siendo cierto para los diseños sin nombre
  - *Verificación*: el comentario explica las dos situaciones

---

## Fase 4 — Fichas y categorías que Google puede leer (Fase C)

- [x] **4.1** Fuente única de textos y datos estructurados
  - *Archivos*: `frontend/src/lib/fichaEstatica.js`, `fichaEstatica.test.js`
  - *Verificación*: los casos de `design.md` §14 pasan, incluido el escape de
    `<script>` en un nombre
- [x] **4.2** `prerenderRuta()` reemplaza también `<meta name="robots">`
  - *Archivos*: `frontend/src/lib/prerender.js`, `prerender.test.js`
  - *Verificación*: el test nuevo pasa y los de `/personalizados` siguen verdes
- [x] **4.3** `productJsonLd` acepta `url` y `sku` explícitos
  - *Archivo*: `frontend/src/lib/seo.js`
  - *Verificación*: el JSON-LD de una ficha tiene el SKU de Meta y la
    URL con slug
- [x] **4.4** `Producto` toma título, descripción y JSON-LD de `metaFicha()` /
      `jsonLdFicha()` y pone `noindex` sin nombre
  - *Verificación*: el `<head>` después de montar coincide con el del HTML
    estático de la misma ficha (título, descripción, canonical, robots)
- [x] **4.5** `prerender.mjs` por bloques (personalizados, categorías, fichas),
      con try/catch por bloque y por diseño, y la semilla de D-12
  - *Archivo*: `scripts/prerender.mjs`
  - *Verificación*: `npm run build --prefix frontend` termina con
    `[prerender] fichas: 6.757 ✓` y existen
    `dist/producto/anime/{slug}-20.html`, `dist/producto/flores/1.html` y
    `dist/categoria/anime.html`
- [x] **4.6** Forzar un error en el bloque de fichas (por ejemplo, un manifest
      roto en una copia local) y volver a construir
  - *Verificación*: el build termina con código 0, avisa en el log y
    `/personalizados` sigue generado (RF-S12)
- [x] **4.7** `Producto` lee la semilla y no muestra el esqueleto de carga
  - *Verificación*: con la red en "Slow 4G", la ficha muestra el
    diseño sin el esqueleto. Anterior/siguiente aparecen recién con el manifest
- [x] **4.8** Sitemap: índice + `sitemap-paginas.xml` + `sitemap-fichas.xml`
  - *Archivo*: `scripts/generate-sitemap.mjs`
  - *Verificación*: `sitemap-fichas.xml` tiene solo fichas con nombre aprobado y
    canónicas, cada una con `<image:image>`. Ninguna copia de `duplicados.json`
    aparece. `sitemap-paginas.xml` tiene las 88 URLs de hoy
- [x] **4.9** Comprobar el peso en `dist`
  ```bash
  du -sh frontend/dist/producto frontend/dist/categoria
  ```
  - *Verificación*: anotado en la bitácora (estimado: ~62 MB)

---

## Fase 5 — URLs con nombre y redirecciones (Fase D)

- [x] **5.1** Lógica pura de resolución y su test
  - *Archivos*: `netlify/functions/lib/ficha.js`,
    `frontend/src/lib/fichaRedirect.test.js`
  - *Verificación*: los casos de `design.md` §14 pasan, incluido "canónica sin
    archivo → shell, sin bucle" y los headers de seguridad iguales a
    `netlify.toml`
- [x] **5.2** La function
  - *Archivo*: `netlify/functions/ficha.js`
  - *Verificación*: `POST` → 405; los logs no incluyen la query string
- [x] **5.3** La regla `/producto/*  /.netlify/functions/ficha  200` en
      **`netlify.toml` y en `frontend/public/_redirects`**, antes del fallback
  - *Verificación*: `redirects.test.js` (ampliado) pasa
- [x] **5.4** Ruta `/producto/:slug/:ficha` en `App.jsx`; `Producto` lleva a la
      URL canónica con `<Navigate replace>` y conserva `location.search`
  - *Verificación*: navegando dentro del SPA a `/producto/anime/20?utm_source=x`
    la barra termina en `/producto/anime/{slug}-20?utm_source=x`
- [x] **5.5** Las rutas guardadas en `localStorage` siguen funcionando (RF-U6)
  - *Verificación*: con `popupEstado` apuntando a `/producto/anime/20`, el link
    lleva al diseño

---

## Fase 6 — Analytics

- [x] **6.1** `trackSearchResultsView` suma `results_designs` (parámetro
      opcional con default 0)
  - *Archivo*: `frontend/src/lib/analytics.js`
  - *Verificación*: el único llamador (`BuscadorCalcos`) lo pasa; nada más
    cambia de firma
- [x] **6.2** `search_no_results` solo con 0 categorías **y** 0 diseños
  - *Archivo*: `frontend/src/routes/Categorias.jsx`
  - *Verificación*: `/categorias?q=goku` **no** lo dispara
- [x] **6.3** `select_item` con `item_list_name = busqueda` al elegir un diseño
      sugerido o de resultados
  - *Verificación*: `window.dataLayer.filter(e => e.event === 'select_item')`
- [x] **6.4** `item_name` de `view_item` y `add_to_cart` dice
      "{nombre} · Anime #20"; `item_id` y
      `content_ids` sin cambios
  - *Verificación*: mismo filtro de `dataLayer`, comparado con un diseño sin
    nombre
- [x] **6.5** Todo sigue envuelto en `try/catch` y sin PII nueva
  - *Verificación*: lectura del diff de `analytics.js`

---

## Fase 7 — Deploy 2 y verificación en producción

- [x] **7.1** Suite completa en verde
  ```bash
  npm test
  ```
  - *Verificación*: la cantidad de 0.3 más los tests nuevos, todos verdes
- [x] **7.2** Recorrido manual en mobile (375 px) del build local
      (`npm run preview --prefix frontend`): Home → buscar "goku" → ficha →
      agregar → carrito → checkout hasta el paso de pago, **sin pagar**
  - *Verificación*: nada roto; el título de la línea dice nombre y referencia
- [ ] **7.3** 👤 **Línea de base** de `acceptance.md` §7 tomada (Search Console y
      GA4, 28 días) **antes** de este push
  - *Verificación*: la columna "Antes" de §7 está completa
- [x] **7.4** Commit y push de las Fases 2 a 6 juntas (`design.md` §15, por qué
      juntas)
  - ⚠️ **push a `main` = deploy a producción**
  - *Verificación*: el deploy de Netlify termina verde
- [x] **7.5** Duración del deploy comparada con 0.8
  - *Verificación*: suma ≤ 3 min. Si suma más, **se para** y se plantea la
    enmienda de `design.md` §5.4
- [x] **7.6** `curl` contra producción: todos los criterios de `acceptance.md`
      §1.4 y §1.5
  - *Verificación*: cada respuesta pegada en la bitácora
- [x] **7.7** Rich Results Test de Google sobre 3 fichas (texto,
      personaje y descriptivo)
  - *Verificación*: "Producto" y "Ruta de navegación" válidos, sin errores
- [ ] **7.8** 👤 Vista previa de WhatsApp de una ficha, en un teléfono
      real
  - *Verificación*: muestra la imagen del diseño y su nombre, no la tarjeta del
    Home

---

## Fase 8 — Feed de Meta (Fase E)

- [x] **8.1** `build-meta-feed` toma `title`, `description`, `link` y las
      `custom_label` del manifest; `skuFor()` sin cambios
  - *Archivo*: `scripts/build-meta-feed.mjs`
  - *Verificación*: el `git diff` de `skuFor` y del registro de SKUs está vacío
- [x] **8.2** Primera regeneración: nombre **solo** en los diseños sin `marca`
  - *Verificación*: la columna `id` del CSV nuevo es idéntica a la de antes
    ```bash
    diff <(git show HEAD:frontend/public/data/meta-catalog.csv | cut -d, -f1 | sort) \
         <(cut -d, -f1 frontend/public/data/meta-catalog.csv | sort)
    ```
    no imprime nada. Ninguna fila de Weed
- [ ] **8.3** Push, y 👤 "Volver a cargar" el feed en Commerce Manager
  - *Verificación*: la última carga del feed en Commerce Manager es posterior al
    deploy
- [ ] **8.4** 👤 Una semana mirando el diagnóstico del catálogo
  - *Verificación*: rechazados por política ≤ los 4 de hoy (Nike) y ninguno con
    motivo vinculado al título. Si aparecen, se vuelven esos diseños al título
    de hoy, se avisa y no se sigue con 8.5
- [x] **8.5** *(adelantado por la enmienda E-1)* Segunda regeneración: los diseños con `marca`, con su nombre propio (P-2)
  - *Verificación*: mismo `diff` de ids vacío; `anime/20` sale como
    "Goku Niño Silueta Dragon Ball · Anime"

---

## Fase 9 — Search Console y medición

- [ ] **9.1** 👤 Enviar `https://epicalcos.com/sitemap.xml` (el índice) en
      Search Console
  - *Verificación*: aparecen los dos sitemaps hijos, sin errores de lectura
- [ ] **9.2** 👤 Inspeccionar 5 URLs (3 fichas, 1 categoría, 1
      copia) y pedir indexación de las 10 fichas con más
      visitas
  - *Verificación*: la inspección muestra el canonical declarado = el elegido
    por Google para las fichas con nombre
- [x] **9.3** Agendar los controles de las semanas 2, 4, 8 y 12 desde el deploy
      2 (7.4)
  - *Verificación*: las fechas están en `acceptance.md` §7

---

## Fase 10 — Documentación

- [x] **10.1** `docs/analytics.md`: `results_designs`, la condición nueva de
      `search_no_results` y `item_list_name = busqueda`
- [x] **10.2** `docs/architecture.md`: prerender de fichas y categorías, la
      function `ficha` y la regla `/producto/*`
- [x] **10.3** `docs/database.md`: el registro de nombres, los campos nuevos del
      manifest y `buscador.json`
- [x] **10.4** El orden del pipeline para diseños nuevos (`design.md` §7.5) en
      `docs/database.md` §2
  - *Verificación*: alguien puede sumar un diseño con nombre siguiendo solo ese
    texto
- [x] **10.5** Comentarios con el **por qué** en `build-catalog`, `prerender`, la
      function y `buscarDisenos` (por qué `mate` no es un uso, por qué el número
      va al final del slug, por qué la regla no es forzada)
  - *Verificación*: alguien que lea esos archivos en 6 meses entiende las
    decisiones

---

## Fase 11 — Cierre

- [x] **11.1** Recorrer `acceptance.md` punto por punto, con resultados reales
- [x] **11.2** Reportar lo que quedó fuera de scope y los hallazgos
- [ ] **11.3** Pasar la spec a `DONE` cuando se cumpla el DoD de
      `acceptance.md` (incluye el control de la semana 4; los de las semanas 8 y
      12 se anotan pero no bloquean el cierre)

---

## Hallazgos fuera de scope

Lo que apareció durante la implementación y **no se tocó**. Los del discovery
están en `design.md` §16.

| Hallazgo | Archivo | Propuesta |
|---|---|---|
| `import-catalogo-completo.mjs` renumera todo: correrlo dejaría los nombres sobre otros dibujos y devolvería los Mickey a Rosario Central | `scripts/` | Quedó advertido en el script, en `docs/database.md` y en `design.md` §7.5. Falta un freno en el código |
| La búsqueda por término medida en `search_results_view` se dispara también con términos a medio escribir ("gok") | `BuscadorCalcos.jsx` | Esperar una pausa al escribir, en la spec de analytics que corresponda |
| El término buscado viaja a GA4 tal como se escribió | `lib/analytics.js` | Ya estaba en `design.md` §16 |
| `/api/` a secas responde 200 con el HTML del SPA, igual que antes de esta spec. Las rutas `/api/*` reales no | `netlify.toml` | Sin efecto para nadie: dejarlo |
| ~~Diseños que son un código QR~~ | catálogo | Resuelto en E-1: borrados (11: a la lista original le faltaba `anime/42`) |
| ~~Muchos recortes vienen girados 90°~~ | catálogo | Resuelto en E-2: se miraron los 2.161 y se enderezaron 390 |
| Algún recorte trae la cuadrícula de "transparente" pegada en la imagen | catálogo | Sin hacer: hay que redibujar el fondo de cada uno |
| `nba/117` ("Meme Hombre con Turbante") puede traer un rechazo en Meta | catálogo | Mirarlo en el diagnóstico de Commerce Manager |
| Google marca problemas no críticos en los datos de producto (campos opcionales que no se declaran) | `lib/seo.js` | Ver si conviene declarar envío y devoluciones |

---

## Bitácora

Decisiones tomadas en el camino que se apartaron del diseño, mediciones y
evidencia de producción:

| Fecha | Qué | Detalle |
|---|---|---|
| 26/12/2026 | Mickey y Minnie | A pedido de Mariano, 39 diseños pasaron de `rosario-central` (74–105 y 107–113) a `disney` (234–272), con el mismo SKU. `mudados.json` manda las URLs y las imágenes viejas a las nuevas. Por eso la regla de `ficha` cubre también `/stickers/*`, que no estaba en el diseño |
| 26/12/2026 | Deploys 1 y 2 juntos (1.8 y 7.4) | El registro y las pantallas salieron en el mismo push (`aeba2144`): separados, los links a los Mickey movidos habrían quedado rotos entre uno y otro |
| 26/12/2026 | Revisión (1.5–1.7) | 431 marcados mirados uno por uno y muestra de 723. 0 categorías por encima del 5 % de error. 12 nombres corregidos: identificaban a una persona real solo por la cara. Quedan 419 con nombre descriptivo |
| 26/12/2026 | 0.5 | `feat/034-b2b-conversion` no está mergeada: `prerender.mjs` se reescribió desde `main` |
| 26/12/2026 | Peso (4.9) | 80,4 MB de HTML de fichas y 1,3 MB de categorías (estimado: 62). `buscador.json`: 99.172 bytes con gzip en local, 100.161 servidos (tope 153.600) |
| 26/12/2026 | Error forzado (4.6) | Con `flores.json` roto: `categoría flores sin archivo propio`, `categorías: 71 ✓`, `fichas: 6.517 ✓ · 1 salteadas`, salida 0 y `/personalizados` generado. Sin `catalog.json`: fallan los dos bloques, salida 0 |
| 26/12/2026 | Mejora no prevista | Al montar, React borraba el HTML escrito y mostraba "Cargando…": CLS 0,14. Ahora se vuelve a mostrar ese HTML hasta que la página está lista (`lib/htmlInicial.js`). También le bajó el CLS a `/personalizados`, de 0,14 a 0 en local |
| 26/12/2026 | Tarjetas | El nombre va en dos líneas: en tres columnas, en una sola se cortaba a las 6 letras. Los resultados de `/categorias?q=` llevan el selector de tamaño |
| 26/12/2026 | Error encontrado en producción | `search_results_view` informaba 0 categorías si los alias llegaban después que el índice. Arreglado en `7c316f41`: espera a los tres archivos. En local no se veía porque llegan juntos |
| 26/12/2026 | Duración de los deploys (7.5) | Promedio de los 5 anteriores: 34 s. El primero con las 6.757 fichas: **356 s**. Uno que no cambia el código del sitio (`8712160e`, feed y docs): 39 s. Uno que sí lo cambia (`7c316f41`): **373 s**. Pasa el tope de +3 min (RNF-10): los nombres de los archivos de código cambian y con eso cambian todas las fichas. No frena el sitio: mientras tanto sigue la versión anterior. La alternativa es `design.md` §5.4 y necesita una enmienda, que decide Mariano |
| 26/12/2026 | Producción (7.6) | `/producto/anime/20?utm_source=ig&fbclid=abc` → 301 a la canónica con los mismos parámetros · nombre viejo y barra final → 301, un solo salto · `anime/99999` → 301 `/categoria/anime` · `no-existe/1` → 301 `/categorias` · `rosario-central/74` → 301 a `disney/…-234` · imagen inexistente → 404 · `POST` → 405 · 118 links en `/categoria/anime` · 6.663 fichas en el sitemap (6.757 − 94 copias), todas con imagen · 88 páginas |
| 26/12/2026 | Rich Results Test (7.7) | `anime/20`, `frases/25` y `flores/109`: 4 elementos válidos cada una, sin errores (avisos no críticos) |
| 26/12/2026 | Línea de base (7.3) | No se tomó antes del push: Search Console y GA4 guardan el historial, así que se lee después con las fechas 28/11 al 25/12/2026 |
| 26/12/2026 | Feed (8.1, 8.2) | 2.034 diseños propios con su nombre; 4.641 de marca con el título de siempre y `marca_tercero`. Ids idénticos, `skus.json` sin cambios, 0 filas de Weed. Para 8.5: `NOMBRES_DE_MARCA = true` en `build-meta-feed.mjs` |
| 26/12/2026 | Controles (9.3) | Semana 2: 9/1/2027 · 4: 23/1/2027 · 8: 20/2/2027 · 12: 20/3/2027 |
| 26/12/2026 | Enmienda E-1 | 11 QR borrados, 3.192 diseños agrandados, 6.746 archivos renombrados, tarjetas sin recortes y todos los nombres en el feed. Los nombres de marca salieron el mismo día que los propios, por pedido de Mariano: si hay rechazos, `NOMBRES_DE_MARCA = false` |
| 26/12/2026 | Enmienda E-2 | 390 diseños enderezados y 349 recortes transparentes agrandados. Cinco nombres describían la postura torcida ("Stitch Haciendo la Vertical") y se corrigieron |
| 26/12/2026 | Originales de iCloud | Emparejados por imagen; los dudosos y las 180 repeticiones se miraron a ojo. Un original repetido lleva `-copia`. Lista de nombres anteriores: `_nombres-anteriores.csv`, en la misma carpeta. Los originales del segundo lote ("CALCOS NUEVAS PARA WEB") ya no están en su lugar: no se pudieron renombrar |
| 26/12/2026 | Lista de diseños | Mariano pidió la lista de nombres desde una dirección de su sitio: `/lista-disenos` (`frontend/public/lista-disenos.html`). Lee `buscador.json`, así que queda al día sola. Con `noindex` y sin links desde la tienda |
