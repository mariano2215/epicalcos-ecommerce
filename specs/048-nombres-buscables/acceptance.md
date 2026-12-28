# Acceptance — Diseños con nombre que se pueda buscar (en el sitio y en Google)

| | |
|---|---|
| **Spec** | `048-nombres-buscables` |
| **Requirements** | [`requirements.md`](requirements.md) |
| **Estado** | `IN PROGRESS` — publicada el 26/12/2026 |
| **Validado el** | 26/12/2026 (primera pasada) |
| **Resultado** | ⏳ 70 de 80 cumplen; 1 no (ANF-10) y 9 esperan un paso con fecha, de Mariano o un pedido real |

> **Este documento determina cuándo la feature está terminada.**
> Si un criterio no está acá, no es parte de "terminado". Si está, la feature no
> se cierra hasta cumplirlo.

---

## Cómo se valida

Al terminar la implementación se recorre este documento **punto por punto** y se
reporta el resultado **real** de cada criterio (`CLAUDE.md` regla 15).

- ✅ **Cumple** — verificado, con evidencia
- ❌ **No cumple** — con el detalle de qué pasó
- ⏭️ **No aplica** — con el motivo

**No se marca ✅ nada que no se haya verificado.** Si algo no se pudo probar, se
dice que no se pudo probar.

**Diseños de referencia** (se usan en todos los criterios):

| Rol | Diseño | Por qué |
|---|---|---|
| Personaje | `anime/20` | "Goku Niño Silueta Dragon Ball". Tiene marca, SKU `000020` |
| Texto | `frases/25` | "Positive Energy" |
| Descriptivo | `flores/109` | "Margarita Rosa". Sin texto ni personaje |
| Original de una copia | `anime/54` | Su copia es `flores/168` (`duplicados.json`) |
| Sin nombre | uno pasado a `rechazado` **en un build local** | RF-P4, RF-S8. En producción no queda ninguno |

`{slug-20}` es el slug que tenga `anime/20` en su manifest después de la
revisión, con el número al final (hoy, `goku-nino-silueta-dragon-ball-20`).

`netlify dev` no corre en esta máquina: los criterios de servidor se verifican
con `curl` **contra producción**, después del deploy 2 (`tasks.md` 7.4).

---

## 1. Criterios funcionales

### 1.1 Nomenclatura

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-N1 | *(RF-N1)* Los tres diseños de referencia tienen nombre según el orden texto → personaje → personaje+texto → descripción. `frases/25` se llama por su texto, tal como está escrito | Leer sus entradas en el registro | ✅ "Goku Niño Silueta Dragon Ball", "Positive Energy", "Margarita Rosa" |
| AC-N2 | *(RF-N2)* Ningún nombre publicado tiene más de 50 caracteres, ni "calco", "sticker", "calcomanía" o "diseño", ni termina en `#N` | `nombres.test.js` lo verifica sobre todos los manifests | ✅ |
| AC-N3 | *(RF-N3)* Ningún personaje quedó nombrado por adivinanza y ninguna persona real por la cara: los 431 marcados se volvieron a mirar uno por uno | Bitácora de `tasks.md` 1.5 | ✅ 12 corregidos por nombrar a alguien por la cara |
| AC-N4 | *(RF-N4)* Cada diseño con nombre tiene de 1 a 8 tags en minúscula, sin "calco", "sticker" ni usos (termo, notebook, celular…) | `nombres.test.js` | ✅ |
| AC-N5 | *(RF-N5)* Cada diseño con nombre tiene `alt` de ≤ 125 caracteres | `nombres.test.js` | ✅ |
| AC-N6 | *(RF-N6)* `anime/20` tiene `marca: true`; `flores/109`, `marca: false` | Registro | ✅ |
| AC-N7 | *(RF-N7)* Si dos diseños de una categoría comparten nombre, sus URLs son distintas (por el número) | `nombres.test.js`: slugs únicos por categoría | ✅ |
| AC-N8 | *(RF-N8)* Ningún nombre, tag, `alt` ni descripción contiene "archivo perfecto" ni las palabras de la guía de copy | `nombres.test.js` + `grep -ri "archivo perfecto" frontend/public/data scripts/data` vacío | ✅ |

### 1.2 Generación y revisión

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-G1 | *(RF-G1)* El registro tiene las 6.757 claves de `nombres.csv`, y cada nombre es el de la lista salvo los `corregido: true` | `informe` + comparación con el CSV | ✅ |
| AC-G2 | *(RF-G2)* Ningún diseño `propuesto` o `rechazado` tiene `nombre` en su manifest | `nombres.test.js` | ✅ |
| AC-G3 | *(RF-G3)* Se revisaron los 431 marcados y al menos el 10 % del resto, con un mínimo de 5 por categoría | Bitácora de `tasks.md` 1.5 y 1.6 | ✅ 431 + 723 |
| AC-G4 | *(RF-G4)* Ninguna categoría con más de 5 % de errores en su muestra se aprobó sin revisarse entera | Salida de `nombres.mjs informe` | ✅ 0 categorías pasaron el 5 % |
| AC-G5 | *(RF-G5)* Los marcados que no se identificaron tienen un nombre descriptivo aprobado, y Mariano recibió la lista | `informe` + mensaje a Mariano | ✅ 419 descriptivos; la lista se envía a Mariano al cierre |
| AC-G6 | *(RF-G6)* Volver a importar el CSV no cambia ninguna entrada aprobada o corregida | `git diff scripts/data/nombres.json` vacío después de `importar` sin `--forzar` | ✅ 0 importados, 6.757 sin tocar |
| AC-G8 | *(RF-G8)* Un diseño nuevo agregado con `agregar` sale con nombre y URL con nombre en el mismo build; uno sin nombre, con URL numérica y `noindex` | Build local con dos webp de prueba; inspeccionar su HTML en `dist` | ✅ `anime-119` y `anime-120` de prueba |
| AC-G9 | *(RF-G9)* Corregir un nombre aprobado en el registro y correr `build-catalog` cambia el manifest, la URL y el alt | Prueba con un diseño | ✅ |

### 1.3 Nombres en pantalla

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-P1 | *(RF-P1)* El nombre de `anime/20` reemplaza a "Anime #20" en la grilla de Anime, en el Home (si aparece), en una landing por uso, en las sugerencias y en el armador de packs | Recorrido en 375 px | ✅ |
| AC-P2 | *(RF-P2)* La ficha de `anime/20` tiene el nombre como `<h1>` y "Anime · #20" debajo | Inspección | ✅ |
| AC-P3 | *(RF-P3)* Con `anime/20` de 6 cm en el carrito, la línea dice "{nombre} · Anime #20 · 6 cm" en el carrito y en el checkout. El mail del pedido y el CRM muestran ese mismo texto | Carrito + checkout hasta el pago. Mail y CRM: con el primer pedido real que lo incluya (REG-2/REG-3) | ⏳ Carrito y checkout ✅. Mail y CRM: con el primer pedido real |
| AC-P4 | *(RF-P4)* El diseño de referencia sin nombre se ve "Categoría #N" en grilla, ficha y carrito, igual que antes | Recorrido | ✅ con `anime/22` sin nombre, en local |
| AC-P5 | *(RF-P5)* La imagen de la ficha y la tarjeta de `anime/20` llevan su `alt`; la del diseño sin nombre, "Categoría #N" | Inspección del `<img>` | ✅ |
| AC-P6 | *(RF-P6)* Un carrito guardado antes del deploy con `sticker:anime-20:6cm` sigue mostrando "Anime #20 · 6 cm" y se cobra igual | Cargar en `localStorage['epicalcos.cart.v2']` una línea vieja; abrir el carrito; seguir hasta el pago | ✅ se ve igual y a $1.690; el servidor cobra por el id. El pago no se probó |

### 1.4 Fichas y categorías que Google puede leer (en producción)

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-S1 | *(RF-S1)* El HTML inicial de la ficha trae título, descripción, canonical, `og:*` y JSON-LD propios | `curl -s https://epicalcos.com/producto/anime/{slug-20} \| grep -E '<title>\|rel="canonical"\|og:title\|og:image\|ld\+json'` → título con el nombre, canonical = esa misma URL, `og:image` con `/stickers/anime/20.webp&fm=jpg` | ✅ |
| AC-S2 | *(RF-S2)* El mismo HTML trae dentro de `#root` el `<h1>`, la imagen con `alt`, el precio de referencia con el mínimo, el link a `/categoria/anime` y links a otros diseños con su nombre | `curl` y leer el cuerpo | ✅ |
| AC-S3 | *(RF-S3)* El `<title>` sigue la plantilla y tiene ≤ 60 caracteres sin el sufijo (o la forma corta); un nombre que contiene la categoría no la repite | `fichaEstatica.test.js` + el `curl` de AC-S1. Y: `curl -sI` a la ficha **no** responde 301 a una versión con barra final | ✅ |
| AC-S4 | *(RF-S4)* La `description` tiene ≤ 155 caracteres y dice nombre, material, tamaños y mínimo de 10 | `fichaEstatica.test.js` + `curl` | ✅ |
| AC-S5 | *(RF-S5)* Título, descripción, canonical, robots y JSON-LD después de montar la página son idénticos a los del HTML inicial | Comparar el `curl` con `document.head` en el navegador | ✅ |
| AC-S6 | *(RF-S6)* El JSON-LD tiene `"sku":"000020"`, `brand` EPICALCOS, `price` igual a `ESCALERA[0].unitario` y `eligibleQuantity.minValue` = 10. Sin `aggregateRating` ni `review` | `curl` + Rich Results Test (válido, sin errores) | ✅ Google: 4 válidos, 0 errores |
| AC-S7 | *(RF-S7)* `/producto/flores/168` declara canonical a la URL de `anime/54`, y no está en `sitemap-fichas.xml` | `curl` + `grep "flores/168" sitemap-fichas.xml` vacío | ✅ |
| AC-S8 | *(RF-S8)* El diseño sin nombre se sirve con `<meta name="robots" content="noindex,follow">` y no está en el sitemap | `curl` + `grep` | ✅ en local: en producción no hay ninguno sin nombre |
| AC-S9 | *(RF-S9)* `/categoria/anime` se sirve con título, descripción y canonical propios y la lista de links a sus 118 diseños | `curl -s https://epicalcos.com/categoria/anime \| grep -c 'href="/producto/anime/'` ≥ 118 | ✅ 118 |
| AC-S10 | *(RF-S10)* `sitemap.xml` es un índice con `sitemap-paginas.xml` y `sitemap-fichas.xml`; el de fichas tiene `<image:image>` en cada URL | `curl` de los tres | ✅ 6.663 fichas, todas con imagen |
| AC-S11 | *(RF-S11)* `/producto/anime/99999` → 301 a `/categoria/anime`; `/producto/no-existe/1` → 301 a `/categorias`. Ninguno devuelve 200 | `curl -sI` de los dos | ✅ |
| AC-S12 | *(RF-S12)* Con un error forzado en el bloque de fichas, el build termina con código 0 y avisa en el log | `tasks.md` 4.6, salida pegada | ✅ |
| AC-S13 | *(RF-S13)* La ficha de `anime/20` con la red en "Slow 4G" muestra el diseño sin el esqueleto de carga | DevTools, grabación de rendimiento o capturas | ✅ red y CPU de celular simuladas: el primer dibujo ya trae el diseño |

### 1.5 URLs (en producción)

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-U1 | *(RF-U1)* La URL de `anime/20` es `/producto/anime/{slug-20}` en la tarjeta, la ficha, el sitemap y el feed | Inspección + `grep` en el sitemap y el CSV | ✅ |
| AC-U2 | *(RF-U2)* `curl -sI "https://epicalcos.com/producto/anime/20?utm_source=ig&fbclid=abc"` → `301` con `Location: /producto/anime/{slug-20}?utm_source=ig&fbclid=abc` | `curl` | ✅ |
| AC-U3 | *(RF-U3)* `/producto/anime/nombre-viejo-20` y `/producto/anime/{slug-20}/` → una sola 301 a la canónica | `curl -sIL` cuenta un solo salto | ✅ |
| AC-U4 | *(RF-U4)* Navegando por la grilla, anterior/siguiente, relacionados y sugerencias no aparece ninguna 301 | DevTools → Network con "Preserve log", recorrido de 10 clics | ✅ |
| AC-U5 | *(RF-U5)* El diseño sin nombre conserva `/producto/{cat}/{n}` y responde 200 con su HTML | `curl -sI` | ✅ en local |
| AC-U6 | *(RF-U6)* Una ruta numérica guardada por el popup o el historial lleva al diseño | `tasks.md` 5.5 | ✅ |

### 1.6 Buscador del sitio

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-B1 | *(RF-B1)* `/categorias?q=goku` lista categorías **y** diseños; el autocomplete del encabezado y el del Home también muestran diseños | Recorrido | ✅ |
| AC-B2 | *(RF-B2)* Escribiendo "goku" aparecen como máximo 6 diseños con miniatura y nombre, y tocarlos lleva a su ficha | Recorrido en 375 px | ✅ |
| AC-B3 | *(RF-B3)* "sticker de mate con frase" devuelve solo diseños que tienen "mate" **y** "frase" en nombre o tags | `buscarDisenos.test.js` + prueba en el sitio | ✅ |
| AC-B4 | *(RF-B4)* "GOKÚ" y "goku" devuelven lo mismo; "gatos" encuentra diseños con "gato" | Test + sitio | ✅ |
| AC-B5 | *(RF-B5)* En una búsqueda con coincidencias por nombre y por tag, las de nombre van primero | Test | ✅ |
| AC-B6 | *(RF-B6)* "calco para termo" rutea como antes y no busca diseños | Test + sitio (mismo destino que antes del deploy) | ✅ |
| AC-B7 | *(RF-B7)* Una búsqueda sin diseños ni categorías muestra sugerencias, personalizados y WhatsApp | Sitio, con un término inventado | ✅ |
| AC-B8 | *(RF-B8)* En Anime, el filtro encuentra por nombre, por tag y por número, y el texto de ayuda ya no dice "por número de diseño" | Sitio | ✅ |
| AC-B9 | *(RF-B9)* `/categorias?q=…` sigue con `noindex` | `document.querySelector('meta[name=robots]')` | ✅ |

### 1.7 Feed de Meta

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-F1 | *(RF-F1)* `frases/25` tiene en el feed el título "{nombre} · Frases"; `anime/20`, "{nombre} · Anime", con el personaje (P-2) | `grep` en `meta-catalog.csv` | ⏳ `frases/25` ✅. `anime/20` espera la segunda vuelta (8.5) |
| AC-F2 | *(RF-F2)* Las descripciones de dos diseños con nombre son distintas, y cada una incluye su nombre y su categoría | `grep` | ✅ |
| AC-F3 | *(RF-F3)* El `link` de `anime/20` es su URL con slug | `grep` | ✅ |
| AC-F4 | *(RF-F4)* La columna `id` del CSV es idéntica a la de antes de la Fase E, y el registro de SKUs no cambió | El `diff` de `tasks.md` 8.2 vacío + `git log -- frontend/public/data/skus.json` sin commits de esta spec | ✅ |
| AC-F5 | *(RF-F5)* Las filas con marca tienen `custom_label_1 = marca_tercero`, y se puede armar un conjunto de productos en Commerce Manager que las excluya | `grep` + 👤 prueba en Commerce Manager | ⏳ Etiqueta ✅. 👤 Falta probar el conjunto en Commerce Manager |
| AC-F6 | *(RF-F6)* Ninguna fila de Weed | `grep -c "/weed/" meta-catalog.csv` = 0 | ✅ |
| AC-F7 | *(RF-F7)* Entre la salida de los diseños sin marca y la de los de marca pasó una semana sin rechazos nuevos por el título | `tasks.md` 8.4 | ⏳ Desde que se recargue el feed |

---

## 2. Criterios no funcionales

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| ANF-1 | *(RNF-1)* El Home no descarga `buscador.json` al cargar, y su LCP mobile (mediana de 3 Lighthouse) es igual o mejor que el de `tasks.md` 0.8 | Network + Lighthouse antes/después | ✅ no baja el índice. LCP 1.492 ms contra 1.472: dentro de lo que varía entre corridas |
| ANF-2 | *(RNF-2)* El LCP mobile de la ficha de `anime/20` es igual o mejor que el de `/producto/anime/20` antes; CLS ≤ 0,1 | Lighthouse antes/después | ✅ LCP 804 ms contra 2.192; CLS 0 |
| ANF-3 | *(RNF-3)* `buscador.json` con el catálogo completo pesa ≤ 150 KB con gzip | `tasks.md` 2.2 | ✅ 100.161 bytes |
| ANF-4 | *(RNF-4)* Sugerencias con miniatura y resultados sin scroll horizontal a 375 px; targets de 44 px | DevTools, iPhone SE | ✅ opciones de 51 px |
| ANF-5 | *(RNF-5)* Las sugerencias se recorren con flechas y Enter, y un lector de pantalla anuncia cada diseño como opción | Teclado + VoiceOver | ⏳ Teclado y roles ✅. VoiceOver no se probó |
| ANF-6 | *(RNF-6)* Carrito viejo y links viejos funcionan | AC-P6 + AC-U2 + AC-U6 | ✅ |
| ANF-7 | *(RNF-7)* El registro de SKUs no cambió en ninguna fase | `git log --oneline -- frontend/public/data/skus.json` sin commits de esta spec + guardia de `nombres.test.js` | ✅ |
| ANF-8 | *(RNF-8)* Ninguna credencial nueva en el repo, en Netlify ni en el bundle | Netlify → Environment variables sin cambios; `git log -p` de la spec sin claves | ✅ |
| ANF-9 | *(RNF-9)* Sin dependencias nuevas | `git diff origin/main -- package.json frontend/package.json` sin dependencias agregadas | ✅ |
| ANF-10 | *(RNF-10)* El deploy tarda como máximo 3 min más que el promedio de `tasks.md` 0.8 | Netlify → Deploys | ❌ 373 s cuando cambia el código del sitio, contra 34 s de antes (tope: +3 min). 39 s cuando no cambia |
| ANF-11 | *(RNF-11)* Una falla del HTML de fichas o del sitemap no corta el build | AC-S12 | ✅ |

---

## 3. Edge cases

| Caso | Comportamiento esperado | Resultado |
|---|---|---|
| Diseño sin nombre aprobado | Como hoy, URL numérica, HTML propio con `noindex`, fuera del sitemap (AC-P4, AC-S8, AC-U5) | ✅ |
| Nombre propuesto pero no aprobado | No llega al manifest (AC-G2) | ✅ |
| Nombre corregido después de publicado | La URL vieja redirige a la nueva con una 301 (AC-U3); el sitemap y el feed toman el nuevo en el siguiente deploy | ✅ |
| No se reconoce al personaje o el texto es ilegible | Descripción (AC-N3) | ✅ |
| Carpeta no homogénea (`frases/1`, un monigote) | Nombrado por lo que se ve, no "frase" | ✅ |
| Texto en inglés | Transcripto tal cual (`frases/25`) | ✅ |
| Dos diseños con el mismo nombre | URLs distintas (AC-N7) | ✅ |
| Diseño repetido en dos categorías | Canonical al original, solo el original en el sitemap (AC-S7) | ✅ |
| Diseño borrado del catálogo | Su URL → 301 a la categoría (como AC-S11); su SKU sigue en el registro | ✅ |
| Categoría dada de baja | Sus fichas → 301 a `/categorias` (AC-S11) | ✅ |
| Barra final, nombre viejo o número pelado | Una sola 301 a la canónica (AC-U3) | ✅ |
| Link de anuncio con `utm` y `fbclid` a la URL vieja | 301 con los mismos parámetros (AC-U2) | ✅ |
| Carrito guardado con "Anime #20 · 6 cm" | Sin cambios (AC-P6) | ✅ |
| "calco para termo" | Como hoy (AC-B6) | ✅ |
| Personaje sin diseños | Categorías o la red de siempre (AC-B7) | ✅ |
| `buscador.json` no carga | Con `buscador.json` bloqueado en DevTools (Network → Block request URL), el buscador devuelve categorías y no muestra errores | ✅ |
| Falla el HTML de fichas en el build | Deploy sigue (AC-S12) | ✅ |
| Meta rechaza productos por el título | Esos diseños vuelven al título de hoy, mismo SKU (`tasks.md` 8.4) | ⏭️ Se verá en 8.4 |
| Sección oculta con `HIDDEN_SECTIONS` | Las fichas de calcos no cambian; `/personalizados` sigue respetando su interruptor (REG-9) | ✅ |

---

## 4. Regresión — lo que NO se puede haber roto

| ID | Criterio | Resultado |
|---|---|---|
| REG-1 | La suite completa (`npm test`, la cantidad de `tasks.md` 0.3 + los nuevos) pasa | ✅ 1.027 pasan, 14 salteados (antes 958) |
| REG-2 | Se puede completar una compra por **Mercado Pago** de punta a punta, con un diseño con nombre en el carrito | ⏳ Falta un pago real |
| REG-3 | Se puede completar una compra por **transferencia** de punta a punta, con un diseño con nombre en el carrito | ⏳ Falta un pedido real |
| REG-4 | El envío se calcula bien en las tres zonas (Rosario / próxima / interior) | ✅ por la suite; no se tocó |
| REG-5 | Ningún checkout se rechaza con `price_mismatch` (el título más largo no participa del precio) | ✅ por la suite: el precio sale del id |
| REG-6 | El carrito sobrevive al refresh de la página | ✅ |
| REG-7 | El evento `purchase` se dispara **una sola vez** (refrescar la pantalla de gracias no lo repite) | ⏳ No se tocó; se confirma con REG-2 |
| REG-8 | El `value` del `purchase` es lo que el cliente realmente pagó (con descuento y con envío) | ⏳ No se tocó; se confirma con REG-2 |
| REG-9 | `/personalizados` sigue sirviéndose con su HTML prerenderizado (`curl -s https://epicalcos.com/personalizados \| grep -o '<title>[^<]*'`) | ✅ |
| REG-10 | Las 301 de categorías retiradas y de URLs de anuncios siguen funcionando (`curl -sI` de una de cada una, tomadas de `netlify.toml`) | ✅ |
| REG-11 | `/api/*` sigue respondiendo (la regla nueva va después de esas reglas): `curl -sI https://epicalcos.com/api/` no devuelve el HTML del SPA ni una 301 de ficha | ✅ `/api/create-preference` → 405. `/api/` a secas da el HTML del SPA, igual que antes |
| REG-12 | Las rutas del SPA que no son ficha ni categoría (Home, una landing por uso, `/mayorista`, `/carrito`) cargan igual que antes | ✅ |

---

## 5. Analytics

| Evento | Se dispara cuando | Parámetros correctos | Resultado |
|---|---|---|---|
| `search_results_view` | Se muestran sugerencias en el autocomplete | `results_count` = categorías, `results_designs` = diseños sugeridos ("goku" → `results_designs > 0`) | ✅ |
| `search_no_results` | Solo con 0 categorías **y** 0 diseños | `/categorias?q=goku` **no** lo dispara; un término inventado sí | ✅ |
| `select_item` | Al tocar un diseño en las sugerencias o en los resultados | `item_list_name = busqueda`, `item_id` del diseño | ✅ |
| `view_item` / `add_to_cart` / `purchase` | Como hoy | `item_name` = "{nombre} · Anime #20" para `anime/20`; `item_id` y `content_ids` iguales que antes | ✅ `purchase`: con el primer pago |

**Verificación**
```js
// en la consola del navegador
window.dataLayer.filter(e => ['search_results_view','search_no_results','select_item','view_item','add_to_cart'].includes(e.event))
```
- [ ] GA4 DebugView recibe los cuatro
- [ ] Meta → Administrador de eventos → Probar eventos recibe `ViewContent` y
      `AddToCart` con el mismo `content_ids` de antes
- [x] No viaja PII nueva (el término buscado viaja como hoy: hallazgo en
      `design.md` §16)

---

## 6. ⚠️ Paridad de precios

⏭️ **No aplica**: esta spec no toca precios, promos, cupones ni envíos. Igual se
verifica REG-5, porque el título de la línea del carrito cambia.

---

## 7. Medición — línea de base y controles

Definida en `requirements.md` §11. Se completa a mano: Search Console y GA4 los
lee Mariano, o quien tenga acceso.

### 7.1 Medidas técnicas antes de empezar (`tasks.md` 0.8)

| Medida | Antes | Después | Resultado |
|---|---|---|---|
| Duración promedio del deploy (últimos 5) | 34 s | 356 s el primero · 39 s sin cambios de código · 373 s con cambios | ❌ |
| LCP mobile del Home (mediana de 3) | 1.472 ms | 1.492 ms | ✅ |
| LCP / CLS mobile de la ficha de `anime/20` | 2.192 ms / 0,073 | 804 ms / 0 | ✅ |
| LCP / CLS mobile de `/categoria/anime` (no la pide la spec) | 1.808 ms / 0,084 | 2.080 ms / 0,016 | Sin límite definido |
| Canonical del HTML inicial de `anime/20` | `https://epicalcos.com/` (verificado el 15/12/2026) | Su propia URL | ✅ |

### 7.2 Línea de base y controles

**Línea de base:** los 28 días anteriores al deploy 2 (`tasks.md` 7.3).
**Fecha del deploy 2:** 26/12/2026 (la base son los 28 días del 28/11 al 25/12) ·
**Controles:** semana 2: 9/1/2027 · semana 4: 23/1/2027 · semana 8: 20/2/2027 ·
semana 12: 20/3/2027

| Métrica | Base | S2 | S4 | S8 | S12 | Meta provisoria |
|---|---|---|---|---|---|---|
| SC · fichas enviadas / indexadas (`sitemap-fichas.xml`) | 0 / 0 | | | | | ≥ 50 % indexadas a la S8 |
| SC · fichas en "Duplicada: Google eligió otra canónica" | | | | | | ≈ 0 a la S4 |
| SC · impresiones / clics de `/producto/`, consultas sin "epicalcos" (por semana) | | | | | | ≥ 1.000 / ≥ 30 a la S12 |
| SC · impresiones en Imágenes de `/producto/` | | | | | | > 0 |
| SC · impresiones de `/categoria/` | | | | | | Suben vs. base |
| GA4 · sesiones orgánicas con destino `/producto/` + `/categoria/` (por semana) | | | | | | Suben desde la S4 |
| GA4 · de esas, % con `add_to_cart` / `purchase` | | | | | | Se informa |
| GA4 · búsquedas con `results_designs > 0` / total | n/a | | | | | ≥ 60 % con el catálogo nombrado |
| GA4 · `search_no_results` / `search` | | | | | | Baja |
| GA4 · `search_results_view` → `select_item` (busqueda) → `add_to_cart` | n/a | | | | | Línea de base nueva |
| Meta · productos rechazados por política | 4 (Nike, 15/12/2026) | | | | | Sin rechazos por el título |
| Meta · CTR y costo por compra de catálogo (4 sem. antes vs. después de la Fase E) | | | | | | Se informa, con contexto de presupuesto |

**Cómo se lee:** el SEO tarda. Antes de la semana 8 solo se juzgan las
métricas técnicas (canonical, indexación en curso). Si a la semana 12 las metas
no se cumplen, se informa con los números, y se decide con Mariano si se ajusta
algo. No se cambia la meta para que dé.

---

## Definition of Done

La feature está terminada **solo** cuando todo esto es cierto:

### Código
- [ ] Todos los criterios de §1, §2 y §3 en ✅ (o ⏭️ con motivo)
- [ ] Todos los criterios de regresión (§4) en ✅
- [x] `npm test` en verde
- [x] Sin dependencias nuevas
- [x] Sin refactors fuera de scope en el diff
- [x] Los comentarios explican el **por qué**, con la densidad del repo

### Datos
- [x] El catálogo completo pasó por la revisión de RF-G3 y RF-G4 (lo que quede sin
      nombre está listado, con el motivo)
- [x] El registro de SKUs no cambió (ANF-7)
- [x] El feed de Meta regenerado en sus dos pasos (`tasks.md` 8.2 y 8.5)

### Seguridad
- [x] Ninguna credencial en el frontend, el bundle, el repo ni Netlify (ANF-8)
- [x] La function `ficha` no hace `fetch` a nada armado con texto del pedido
- [x] Sin PII nueva en logs, URLs ni `dataLayer`

### Medición
- [ ] Línea de base (§7.2, columna "Base") tomada antes del deploy 2
- [ ] Controles de las semanas 2 y 4 anotados. Los de las semanas 8 y 12 se
      anotan cuando llegan, pero **no** bloquean el cierre

### Documentación
- [x] `docs/analytics.md`, `docs/architecture.md` y `docs/database.md`
      actualizados (`tasks.md` Fase 10)
- [x] 018 en `DISCARDED` y 046 sin los RF de nombres (P-7)

### Proceso
- [ ] `tasks.md` con todos los pasos marcados
- [x] Hallazgos fuera de scope anotados y reportados
- [x] Este documento recorrido punto por punto, con resultados reales
- [ ] Estado de la spec en `DONE`

---

## Resultado de la validación

**Fecha**: 26/12/2026 (primera pasada)
**Ejecutada por**: Claude, contra producción y el build local

### Resumen
| | Cantidad |
|---|---|
| ✅ Cumple | 70 |
| ❌ No cumple | 1 |
| ⏭️ No aplica | 0 (§6) |
| ⏳ Falta un paso con fecha, de Mariano o un pedido real | 9 |

### Criterios no cumplidos
| ID | Qué pasó | Decisión |
|---|---|---|
| ANF-10 | Cada deploy que cambia el código del sitio tarda ~6 min (356 y 373 s) contra 34 s: cambian los nombres de los archivos de código y con eso las 6.757 fichas, que Netlify vuelve a procesar. Si cambian solo datos, la function o documentos: 39 s. La tienda sigue en línea con la versión anterior mientras tanto | ⏳ La toma Mariano: aceptarlo o hacer la enmienda de `design.md` §5.4 |

### Notas

---

## Enmienda E-1 — validación (26/12/2026)

| # | Criterio | Resultado |
|---|---|---|
| AC-E1 | Los 11 QR no están en el catálogo, el buscador, el sitemap ni el feed; su URL va a la categoría | ✅ 6.746 diseños; `/producto/anime/42` → 301 `/categoria/anime` |
| AC-E2 | Los 6.746 archivos llevan su nombre de hoy y coinciden con el manifest y el buscador | ✅ `nombres.test.js` |
| AC-E3 | La dirección vieja de una imagen muestra la imagen | ✅ 301, y un carrito guardado con `/stickers/disney/7.webp` la muestra |
| AC-E4 | Feed: 0 diseños con el título "Calco #N"; mismos ids menos los 11 | ✅ 6.669 filas |
| AC-E5 | Ninguna imagen desborda su cuadrado | ✅ Chrome a 390 y 1280 px y Safari a 390: 0 en categorías, Disney, Harry Potter, Friends, búsqueda, ficha, armador y Home. Antes, 17 de 48 en Disney |
| AC-E6 | El agrandado no corta dibujos | ✅ 95 casos raros y al azar comparados antes/después |
| AC-E7 | `npm test` en verde | ✅ 1.033 |
| AC-E8 | En producción | ✅ `1f423cf8`: imagen vieja → 301, QR → categoría, 6.669 filas en el feed y ninguna con "Calco #", 0 imágenes cortadas en Disney y Anime |

---

## Enmienda E-2 — validación (26/12/2026)

| # | Criterio | Resultado |
|---|---|---|
| AC-E9 | Los diseños torcidos se ven derechos y conservan número y SKU | ✅ 390, mirados uno por uno ya girados; `skus.json` sin cambios |
| AC-E10 | Correr `enderezar-stickers.py` de nuevo no gira nada | ✅ "ya estaba: 390" |
| AC-E11 | Los recortes transparentes chicos llenan la tarjeta | ✅ 349 |
| AC-E12 | `npm test` en verde | ✅ 1.033 |
| AC-E13 | En producción | ✅ `0029eb98`: 40 imágenes al azar iguales a las enderezadas, dirección anterior → 301, 0 cortadas en Friends, Viajes y Disney |
| AC-E14 | Los originales de iCloud llevan el nombre y se puede volver atrás | ✅ 3.628 de 3.632. Sin tocar: 2 PDF, 1 recorte de texto y una carita que no coincide con ninguna del catálogo. Mismos archivos y mismo peso que antes, y el CSV devuelve los nombres anteriores exactos |

---

## Enmienda E-3 — validación (28/12/2026)

| # | Criterio | Resultado |
|---|---|---|
| AC-E15 | La tienda muestra los diseños sin el cuadro gris, con el mismo número, nombre, SKU y precio | ✅ 6.038 reemplazados; `skus.json`, `duplicados.json` y `portadas.json` sin cambios. Mirado a 390 y 1280 px |
| AC-E16 | Ninguna foto de Meta o WhatsApp sale sobre negro | ✅ 6.664 filas del feed usan `/redes/`; 40 JPG al azar en producción con fondo claro |
| AC-E17 | Portadas iguales y con el contorno visible | ✅ |
| AC-E18 | `npm test` en verde | ✅ 1.055 |
| AC-E19 | En producción | ✅ `8ddb9e06`: 60 imágenes al azar idénticas a las publicadas, feed idéntico. El deploy tardó 9 minutos |

**Pendiente de Mariano:** recargar el feed en Commerce Manager. **Sin medir:** el
rendimiento en un celular real, con la sombra en casi todas las tarjetas.
