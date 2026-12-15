# Requirements — Diseños con nombre que se pueda buscar (en el sitio y en Google)

| | |
|---|---|
| **Spec** | `048-nombres-buscables` |
| **Estado** | `READY FOR REVIEW` — ⛔ **no autoriza la implementación** |
| **Fecha** | 15/12/2026 |
| **Autor** | Claude (redacción), a partir de un pedido de Mariano |
| **Relación** | Une y reemplaza a la **018** (nombres, `DRAFT`) y a la parte de nombres y buscador de la **046** (`READY FOR REVIEW`). Ver P-7 |

> **Este documento define QUÉ debe suceder, no CÓMO.**
> Nada de nombres de archivo, funciones ni librerías: eso va en `design.md`.

---

## 0. Decisiones que tiene que tomar Mariano

Cada una tiene una recomendación. Con "Acepto todas" la spec queda lista para
aprobar tal como está escrita. Si alguna cambia, se reescriben los cuatro
documentos **antes** de implementar.

### P-1 — ¿Cambian las URLs de las fichas?

Hoy una ficha vive en `/producto/anime/20`. **El 7/9/2026 decidiste que las URLs
no cambiaban** (spec 018, RN-2), para no romper links indexados, el feed de Meta
ni el sitemap. Esta spec te pide revisar esa decisión, porque las tres razones ya
no pesan igual:

- **Links indexados:** casi no hay. El HTML que recibe Google dice que cada ficha
  es una copia del Home (§1) y el sitemap no tiene ninguna ficha. Las URLs
  numéricas no juntaron valor en Google: **cambiarlas ahora es lo más barato que
  va a ser nunca.** Si primero se indexan con número y después se cambian, el
  cambio cuesta más.
- **Feed de Meta:** se regenera con el link nuevo. El SKU no cambia, y el SKU es
  lo que Meta usa para seguir cada producto.
- **Links viejos** (anuncios, WhatsApp, historial): una redirección permanente
  los manda a la URL nueva sin perder los parámetros de campaña.

| Opción | Qué pasa |
|---|---|
| **A. URL con nombre y número, con redirección desde la vieja** — `/producto/anime/goku-super-saiyajin-20` | El número queda al final. Si un nombre se corrige, el link viejo sigue funcionando |
| B. URLs como hoy (`/producto/anime/20`) | Se hace todo lo demás igual. Es más simple, pero el link compartido no dice qué es, y cambiarlo más adelante va a costar más |

**Recomendación: A.** Que la URL tenga el nombre ayuda poco al ranking. Lo que
importa es el momento: si las URLs van a cambiar alguna vez, el momento es antes
de que Google indexe las fichas.

### P-2 — Personajes y marcas ajenas (anime, dibujos, equipos, marcas)

Casi todo el valor de búsqueda está en el nombre propio: la gente busca "calco de
Goku", no "calco de guerrero de pelo dorado". Pero ese nombre es una marca
registrada de otro, y aparecería en títulos, URLs y anuncios.

**Dato real del catálogo de Meta (15/12/2026):** hoy hay **4 productos
rechazados** por la política de publicidad, y los 4 son de Nike (#1, #5, #10 y
#24). Los 32 diseños de Nike llevan "Nike" en el título y solo se rechazaron 4.
Los de Harry Potter (164) y Disney (233) también llevan la marca en el título y
no tienen rechazos. Todo indica que hoy Meta rechaza por el logo en la imagen,
no por el texto. Pero el nombre del personaje en el **texto de un anuncio** es la
forma más directa de quedar expuesto a una denuncia del dueño de la marca.
Varias denuncias pueden restringir la cuenta publicitaria, que es de donde viene
casi todo el tráfico.

| Opción | En el sitio (título, URL, buscador) | En el feed de Meta |
|---|---|---|
| A. Nombre propio en todos lados (lo que decidiste el 7/9 para la 018) | "Goku Super Saiyajin" | "Goku Super Saiyajin" |
| **B. Nombre propio en el sitio y nombre neutro en Meta** | "Goku Super Saiyajin" | "Guerrero de pelo dorado · Anime" |
| C. Neutro en todos lados (la regla que proponía la 046) | "Guerrero de pelo dorado" | igual |

**Recomendación: B**, y publicar en Meta primero los diseños sin marca ajena
(frases, flores, mandalas, aesthetic…), mirando el diagnóstico del catálogo una
semana antes de seguir. La opción C pierde la mayor parte del valor en Google. La
A suma riesgo justo en el canal que más vende.

> Esto no es asesoramiento legal. Vender el diseño de un personaje ajeno ya es lo
> que genera el riesgo; nombrarlo lo hace más fácil de encontrar, también para el
> dueño de la marca. Si te preocupa, conviene consultarlo con un abogado de
> marcas antes de la Fase E.

### P-3 — ¿Cuánta revisión manual se banca?

Los nombres los propone un modelo que mira cada imagen. Un nombre equivocado es
peor que ninguno: "Goku" en un diseño que es Vegeta manda gente que rebota y le
enseña a Meta una asociación falsa.

| Opción | Qué revisás | Tiempo estimado |
|---|---|---|
| A. Todo | 6.757 diseños | ~5 h (≈2,5 s por diseño, aprobando por defecto en una planilla con miniatura) |
| **B. Piloto completo + lo riesgoso + una muestra** | El piloto entero (~280), **todos** los que nombran un personaje o una marca, los de baja confianza y el 10 % al azar del resto. Si en la muestra de una categoría hay más de 5 % de errores, esa categoría se revisa entera | ~1,5 h en total |
| C. Nada | — | 0, con nombres equivocados en producción |

**Recomendación: B.** La revisión puede hacerla otra persona del equipo: es una
planilla con imagen y nombre.

### P-4 — ¿Qué pasa con los diseños nuevos que entran por el pipeline?

| Opción | Qué pasa |
|---|---|
| **A. El nombrado es un paso más del pipeline, y nunca frena la publicación** | El diseño nuevo sale como hoy ("Anime #119", sin indexar) hasta que se aprueba su nombre. Después pasa solo a la URL con nombre |
| B. Un diseño no se publica sin nombre aprobado | Frena la carga de catálogo hasta que alguien revise |
| C. A mano, cuando haya tiempo | El catálogo se vuelve a llenar de números |

**Recomendación: A.**

### P-5 — ¿Quién corre el nombrado y con qué modelo?

El nombrado corre en tu máquina, no en Netlify. Necesita acceso a la API de
Claude con tu cuenta de Claude Console (`ant auth login`, o una API key en tu
entorno). Nunca va al repo ni al sitio. Costo estimado para **todo** el catálogo,
procesado en lote (50 % más barato, tarda hasta un día):

| Modelo | Catálogo completo | Piloto (~280) |
|---|---|---|
| **Claude Opus 5.5** | **~US$ 25** | ~US$ 1 |
| Claude Sonnet 5.5 | ~US$ 12 | ~US$ 0,50 |
| Claude Haiku 5.5 | ~US$ 1 | ~US$ 0,05 |

**Recomendación: Opus 5.5.** La diferencia de plata es chica, y lo que cuesta caro
es reconocer mal un personaje. Si querés gastar menos, se puede correr el piloto
con Sonnet y con Opus, comparar y elegir.

### P-6 — El taller y el número de diseño

Hoy el mail del pedido y el CRM dicen "Anime #20 · 6 cm". Si dicen solo "Goku
Super Saiyajin · 6 cm", **¿el taller sigue encontrando el archivo?**

**Recomendación:** que el pedido diga las dos cosas, "Goku Super Saiyajin · Anime
#20 · 6 cm", y que la ficha muestre "Anime · #20" debajo del nombre, para quien
pide por WhatsApp. Confirmá si el taller busca los archivos por categoría y
número.

### P-7 — ¿Qué pasa con las specs 018 y 046?

Las dos plantearon nombres y ninguna se implementó. **Recomendación:** al aprobar
esta, la 018 pasa a `DISCARDED` (absorbida por la 048), y la 046 se queda con lo
que no es nombre: foto de escala, categorías flacas y colecciones. Pierde sus
RF-1, RF-2 y el buscador por nombre.

### P-8 — Search Console

La medición (§11) depende de Search Console. En el HTML del sitio no hay una
etiqueta de verificación de Google (puede estar verificado por DNS).
**¿La propiedad `epicalcos.com` existe y está verificada?** Si no, verificarla
es el primer paso, y hay que hacerlo **antes** de publicar para tener la línea de
base.

---

## 1. Problema

**Ningún diseño del catálogo tiene un nombre que alguien pueda buscar.** Los
6.757 diseños de 72 categorías se llaman por número: "Anime #20" en la ficha, la
grilla y el carrito, y "Aesthetic · Calco #1" en el feed de Meta. Nadie busca
"Anime #20". La gente busca "calco de Goku", "sticker de mate con frase" o "calco
de gato para termo".

Rompe cuatro cosas a la vez:

| Canal | Qué pasa hoy (verificado el 15/12/2026) |
|---|---|
| **Google** | Pedida por URL, una ficha le llega al buscador con **el título, la descripción y el canonical del Home** y la página vacía. Todo lo propio aparece recién al correr el JavaScript. Para Google, cada ficha dice ser una copia del Home. Las **72 categorías** que sí están en el sitemap tienen el mismo defecto. El sitemap tiene 88 URLs y **ninguna ficha**. Una ficha que no existe devuelve 200 con el Home, en vez de un error o una redirección |
| **Buscador del sitio** | Encuentra **categorías**, no diseños: "goku" lleva a la grilla de Anime con 118 diseños y hay que buscarlo con el ojo. Dentro de una categoría, el buscador dice "Buscar por número de diseño" |
| **Feed de Meta** | 6.680 filas tituladas "Categoría · Calco #N", con la **misma descripción** en todas. Advantage+ y el retargeting dinámico no tienen ninguna señal para cruzar lo que alguien busca con un diseño |
| **Compartir** | Un link de ficha pegado en WhatsApp o Instagram muestra la tarjeta genérica del Home, porque esas vistas previas no corren JavaScript |

Hay **94 pares de diseños repetidos** entre categorías (el mismo dibujo en Flores
y en Anime, por ejemplo). Con nombre, serían dos páginas iguales compitiendo
entre sí.

Las specs **018** (7/9/2026) y **046** (20/11/2026) ya plantearon ponerles
nombre, y ninguna se implementó. A la 018 le faltaba que Google pudiera leer las
fichas (sin eso, el nombre no llega al buscador). A la 046 le faltaba casi todo
lo técnico. Esta spec junta las dos y suma lo que faltaba: fichas que Google
puede leer, URLs, buscador global y medición.

---

## 2. Objetivo

Que cada diseño tenga un nombre que describa lo que se ve, con palabras clave y
un texto alternativo, y que ese nombre llegue a todos los lugares donde alguien
busca: el buscador del sitio, Google (web e imágenes) y el catálogo de Meta.
Además, que Google pueda leer cada ficha como una página propia.

**Cómo se sabrá que funcionó:** en Search Console aparecen fichas indexadas e
impresiones para búsquedas de diseño ("calco goku", "sticker positive energy")
que hoy no existen. En GA4 suben las sesiones orgánicas que entran por una ficha
y las búsquedas internas con resultado. El detalle está en §11.

---

## 3. Scope

Por fases. Cada fase deja el sitio en un estado coherente y se puede publicar
sola.

- [ ] **Fase A — Nombres.** Convención de nombres, generación asistida a partir
      de la imagen, revisión humana y un registro donde viven los nombres
      aprobados.
- [ ] **Fase B — Nombres en pantalla y buscador.** El nombre se ve en la grilla,
      la ficha, el carrito y el pedido. El buscador global y el de cada categoría
      encuentran diseños por nombre y palabras clave.
- [ ] **Fase C — Fichas y categorías que Google puede leer.** Cada ficha y cada
      categoría se sirven con título, descripción, canonical, datos
      estructurados y contenido propios, sin depender del JavaScript. El sitemap
      incluye las fichas con nombre. Una ficha inexistente redirige.
- [ ] **Fase D — URLs con nombre** (si P-1 = A). La URL nueva, con redirección
      permanente desde la numérica.
- [ ] **Fase E — Feed de Meta.** Títulos y descripciones por diseño, sin tocar un
      solo SKU.
- [ ] **Medición.** Línea de base antes de publicar y controles a las 2, 4, 8 y
      12 semanas (§11).
- [ ] **Piloto** de ~280 diseños (Frases 135 + Anime 118 + Aesthetic 26: texto,
      personajes y descriptivos) revisado entero **antes** de correr el resto.

---

## 4. Fuera de scope

- **Tocar los SKUs.** Ni uno. Meta trackea cada producto por id.
- **Renombrar archivos de imagen o carpetas.** El archivo sigue siendo
  `20.webp`. Google Images se guía por el texto alternativo y la página.
- **El canonical del resto de las rutas** (Home, landings, checkout, legales…).
  Tienen el mismo defecto que las fichas, pero arreglarlo toca el comportamiento
  de todo el sitio. Se propone como spec aparte (design §16, H-1).
- **Lo que no es nombre de la 046:** foto de escala, categorías flacas y
  colecciones.
- **Una descripción larga escrita diseño por diseño.** La descripción sale de una
  plantilla con el nombre y las palabras clave.
- **Reseñas o puntajes en los datos estructurados.** No hay reseñas por diseño, y
  no se inventan.
- **Google Merchant Center / Shopping.** Queda preparado (mismo SKU que Meta),
  pero no se da de alta.
- **Cambiar precios, promos o el mínimo de 10.** Esta spec no toca el camino de
  precios.
- **Cambiar o fusionar categorías.**

---

## 5. Usuarios afectados

| Usuario | Cómo lo afecta |
|---|---|
| El que busca en Google | Encuentra "calco de goku" y llega a la ficha del diseño, no a nada |
| El que llega por un anuncio de catálogo | Ve el nombre del diseño. La ficha carga con el contenido ya en el HTML, sin esperar al JavaScript |
| El que busca en el sitio | Escribe "goku" o "frase mate" y ve diseños, no solo categorías |
| El que ya está en una categoría | Filtra 118 diseños escribiendo "goku", en vez de scrollear |
| El que comparte un link por WhatsApp | La vista previa muestra el diseño y su nombre, no la tarjeta del Home |
| Cliente con carrito guardado | *No afectado*: sus líneas no cambian, ni el precio ni el nombre ya guardado |
| Mariano / el taller | El pedido sigue diciendo categoría y número (P-6). Tiene que revisar nombres según P-3 |
| Meta (catálogo) | Título y descripción por diseño; mismo SKU |
| Google / Search Console | Recibe páginas propias, un sitemap con fichas y redirecciones reales |

---

## 6. User stories

- **US-1** — Como alguien que busca en Google "calco de Goku para el termo",
  quiero encontrar una ficha de EPICALCOS con ese diseño, para comprarlo sin
  recorrer el catálogo.
- **US-2** — Como cliente en el sitio, quiero escribir "frase mate" en el
  buscador y ver diseños que coincidan, para no adivinar en qué categoría están.
- **US-3** — Como cliente dentro de Anime, quiero filtrar por "vegeta", para
  encontrarlo entre 118 diseños.
- **US-4** — Como cliente, quiero mandarle a un amigo el link de un diseño y que
  la vista previa muestre ese diseño, para que sepa qué le estoy mostrando.
- **US-5** — Como Mariano, quiero revisar los nombres propuestos en una planilla
  con la imagen al lado, para aprobar en bloque y corregir solo lo que está mal.
- **US-6** — Como Mariano, quiero que un diseño nuevo se publique aunque todavía
  no tenga nombre, para no frenar la carga de catálogo.
- **US-7** — Como el taller, quiero que el pedido siga diciendo "Anime #20", para
  encontrar el archivo.

---

## 7. Requisitos funcionales

### 7.1 Nomenclatura (qué es un buen nombre)

| ID | Requisito | Prioridad |
|---|---|---|
| RF-N1 | Cada diseño puede tener un **nombre**, que describe lo que se ve, en este orden: (1) si hay texto legible, el texto **es** el nombre, tal como está escrito y en su idioma ("Choose happy"); (2) si hay un personaje reconocible, su nombre ("Majin Buu"); (3) personaje y texto, si están los dos ("Mudkip drink more water"); (4) si no hay ninguno, una descripción corta ("Mariposa de alas celestes") | 🔴 must |
| RF-N2 | Forma del nombre: de 2 a 6 palabras y como máximo 50 caracteres. Mayúscula inicial y nombres propios con mayúscula. **Sin** "calco", "sticker", "calcomanía" ni "diseño", porque los tienen todos. **Sin** la categoría como prefijo ("Majin Buu", no "Anime Majin Buu"). Que el sujeto coincida con la categoría sí vale ("Messi besando la copa") | 🔴 must |
| RF-N3 | Ante la duda, **se describe; no se adivina.** Un personaje que no se reconoce con seguridad se nombra por lo que se ve. Un texto ilegible o recortado no se transcribe inventando | 🔴 must |
| RF-N4 | Cada diseño con nombre tiene entre 3 y 8 **palabras clave** en minúscula: el sujeto, los sinónimos con los que lo busca la gente (gato · gatito · michi), la franquicia o el equipo, el estilo o color dominante y las palabras del texto, si tiene. Sin palabras que tienen todos (calco, sticker) ni usos (termo, notebook, celular): un calco va en cualquier lado | 🔴 must |
| RF-N5 | Cada diseño con nombre tiene un **texto alternativo** de una oración y como máximo 125 caracteres, que dice qué se ve ("Calco de Goku Super Saiyajin con el pelo dorado y el puño en alto") | 🔴 must |
| RF-N6 | Cada diseño con nombre declara si muestra un **personaje, logo o marca de un tercero** y de quién, y tiene un **nombre neutro** sin la marca ("Guerrero de pelo dorado"). Se usa según P-2 | 🔴 must |
| RF-N7 | Dos diseños de la misma categoría pueden tener el mismo nombre. La dirección de cada uno sigue siendo única | 🟡 should |
| RF-N8 | Las palabras prohibidas del copy de la marca ("archivo perfecto" y las de la guía de copy) no pueden aparecer en ningún nombre, palabra clave, texto alternativo ni descripción | 🔴 must |

### 7.2 Generación y revisión

| ID | Requisito | Prioridad |
|---|---|---|
| RF-G1 | Las propuestas (nombre, palabras clave, texto alternativo, marca, nombre neutro y confianza) se generan **automáticamente a partir de la imagen**, sin escribirlas a mano | 🔴 must |
| RF-G2 | **Ninguna propuesta se publica sin aprobación.** Cada diseño tiene un estado: sin nombre, propuesto, aprobado o rechazado. Solo lo aprobado llega al sitio y al feed | 🔴 must |
| RF-G3 | La revisión se hace en una **planilla con la miniatura** de cada diseño: aprobar en bloque, corregir o rechazar. Lo corregido entra tal como lo escribió quien revisó | 🔴 must |
| RF-G4 | Qué se revisa sigue lo que se decida en P-3. Con la opción B, una categoría cuya muestra tenga más de 5 % de errores se revisa entera | 🔴 must |
| RF-G5 | Primero corre el **piloto** (§3) y se revisa entero. Recién con el OK de Mariano corre el resto | 🔴 must |
| RF-G6 | Volver a correr la generación **nunca** pisa un nombre aprobado o corregido, salvo que se pida explícitamente para esos diseños | 🔴 must |
| RF-G7 | La generación se puede cortar y retomar. Un diseño que falla queda sin nombre, que es el estado de hoy, no una regresión | 🟡 should |
| RF-G8 | Los diseños nuevos siguen lo que se decida en P-4 | 🔴 must |
| RF-G9 | Corregir un nombre ya publicado es posible sin volver a generar nada, y deja de llegar el nombre viejo en el próximo deploy | 🟡 should |

### 7.3 Nombres en pantalla

| ID | Requisito | Prioridad |
|---|---|---|
| RF-P1 | El nombre reemplaza a "Categoría #N" en la tarjeta de la grilla, en el Home, en las landings por uso, en las sugerencias y en el armador de packs | 🔴 must |
| RF-P2 | En la ficha, el nombre es el título principal, y debajo se lee la referencia "Anime · #20" | 🔴 must |
| RF-P3 | La línea del carrito, el checkout, el mail del pedido y el CRM dicen nombre y referencia: "Goku Super Saiyajin · Anime #20 · 6 cm" (P-6) | 🔴 must |
| RF-P4 | Un diseño **sin** nombre aprobado se ve exactamente como hoy ("Anime #20") en todos lados | 🔴 must |
| RF-P5 | La imagen de la ficha y la de cada tarjeta llevan el texto alternativo del diseño, o el nombre si todavía no lo tiene | 🔴 must |
| RF-P6 | Un carrito guardado antes del cambio no se modifica: sus líneas conservan el nombre con que se agregaron y se cobran igual | 🔴 must |

### 7.4 Buscador del sitio

| ID | Requisito | Prioridad |
|---|---|---|
| RF-B1 | El buscador global (el del encabezado y el del Home, y la página de resultados) devuelve **diseños** por nombre y palabras clave, además de las categorías que ya devuelve | 🔴 must |
| RF-B2 | Mientras se escribe, las sugerencias muestran hasta 6 diseños con miniatura y nombre, y llevan a la ficha | 🔴 must |
| RF-B3 | Con varias palabras, un diseño aparece solo si **todas** las palabras con sentido coinciden con su nombre o sus palabras clave. Antes de buscar se descartan las que no filtran: "calco", "sticker", "de", "para", "con"… y los usos (termo, notebook, celular, casco, auto…). "sticker de mate con frase" busca "mate" + "frase" | 🔴 must |
| RF-B4 | Sin distinguir acentos ni mayúsculas, y con singular y plural básicos ("gatos" encuentra "gato") | 🔴 must |
| RF-B5 | Primero aparecen los diseños cuyo **nombre** coincide y después los que coinciden por palabra clave | 🟡 should |
| RF-B6 | Si la búsqueda tiene solo palabras de uso ("calco para termo"), el comportamiento es el de hoy (ruteo a la página que corresponda) | 🔴 must |
| RF-B7 | Sin resultados de diseños ni de categorías, sigue la misma red de hoy: sugerencias, personalizados y WhatsApp. Nunca un callejón sin salida | 🔴 must |
| RF-B8 | El buscador de cada categoría filtra por nombre, palabras clave y número, y su texto de ayuda deja de decir "por número de diseño" | 🔴 must |
| RF-B9 | Los resultados de búsqueda del sitio siguen fuera de Google (como hoy) | 🔴 must |

### 7.5 Fichas y categorías que Google puede leer

| ID | Requisito | Prioridad |
|---|---|---|
| RF-S1 | Cada ficha se sirve, **antes de correr JavaScript**, con su propio título, descripción, canonical, vista previa para redes (título, descripción e imagen del diseño) y datos estructurados de producto y de ruta de navegación | 🔴 must |
| RF-S2 | Ese HTML inicial trae el contenido visible de la ficha: título principal, imagen con texto alternativo, descripción, precio de referencia con el mínimo, y links a la categoría y a otros diseños de la misma categoría, con su nombre | 🔴 must |
| RF-S3 | Título de la ficha con nombre: "Calco {nombre} · Sticker de {categoría} \| EPICALCOS". Si pasa de 60 caracteres se acorta, y si el nombre ya contiene la categoría no se repite | 🔴 must |
| RF-S4 | Descripción de la ficha: hasta 155 caracteres, con el nombre, el material, los tamaños y el mínimo de 10 | 🔴 must |
| RF-S5 | Lo que dice el HTML inicial y lo que muestra la página ya cargada son **lo mismo**: título, descripción, precio y datos estructurados salen de una sola fuente | 🔴 must |
| RF-S6 | Datos estructurados de producto: nombre, descripción, imagen, el **mismo SKU que el feed de Meta**, marca EPICALCOS, el precio de referencia del Pack Inicial y el mínimo de 10 unidades, como hoy | 🔴 must |
| RF-S7 | Un diseño **repetido** en otra categoría declara como canonical la ficha del original. La copia no entra al sitemap | 🔴 must |
| RF-S8 | Una ficha **sin** nombre aprobado se sirve con su HTML propio pero marcada "no indexar, seguir links", y no entra al sitemap, hasta que tenga nombre. 6.757 páginas casi iguales le restan calidad al sitio entero | 🔴 must |
| RF-S9 | Cada categoría se sirve con su HTML propio: título, descripción, canonical, título principal y la lista de links a todos sus diseños con su nombre | 🔴 must |
| RF-S10 | El sitemap incluye las fichas con nombre aprobado (canónicas, sin copias) con su imagen, en un archivo separado del de páginas, para poder medir su indexación por separado | 🔴 must |
| RF-S11 | Una ficha que no existe (número inexistente o categoría inexistente) **redirige** del lado del servidor: a su categoría si la categoría existe, y a Categorías si no. Nunca 200 con el Home | 🔴 must |
| RF-S12 | Si la generación de ese HTML falla, el deploy **no se corta**: esas páginas se publican como hoy y queda el aviso en el log del build | 🔴 must |
| RF-S13 | Al montar, la ficha muestra el diseño **sin pasar por el esqueleto de carga** que muestra hoy, porque el HTML inicial ya trae sus datos | 🟡 should |

### 7.6 URLs (si P-1 = A)

| ID | Requisito | Prioridad |
|---|---|---|
| RF-U1 | La dirección de una ficha con nombre es `/producto/{categoría}/{nombre-en-minúscula-sin-acentos}-{número}` | 🔴 must |
| RF-U2 | La URL numérica vieja redirige de forma **permanente** a la nueva, del lado del servidor, **conservando los parámetros** (UTM, `fbclid`) | 🔴 must |
| RF-U3 | Si un nombre se corrige, la dirección con el nombre viejo redirige a la actual. Cualquier dirección que termine en un número válido de la categoría lleva al diseño | 🔴 must |
| RF-U4 | Todos los links internos (tarjetas, anterior/siguiente, relacionados, sugerencias, historial) usan la dirección actual, sin pasar por una redirección | 🔴 must |
| RF-U5 | Un diseño sin nombre conserva la dirección numérica | 🔴 must |
| RF-U6 | Las direcciones guardadas en el navegador (historial "seguí donde estabas", popups) siguen funcionando | 🔴 must |

### 7.7 Feed de Meta

| ID | Requisito | Prioridad |
|---|---|---|
| RF-F1 | El título de cada diseño con nombre aprobado sale del nombre, o del nombre neutro, según P-2 | 🔴 must |
| RF-F2 | La descripción deja de ser idéntica en todas las filas: incluye el nombre (o el neutro) y la categoría | 🔴 must |
| RF-F3 | El link de cada fila es la dirección actual de la ficha | 🔴 must |
| RF-F4 | El id (SKU) de **todas** las filas es exactamente el de hoy. Un diseño sin nombre conserva su título de hoy | 🔴 must |
| RF-F5 | Cada fila marca si el diseño muestra una marca ajena, para poder armar en Commerce Manager conjuntos de productos que los excluyan | 🟡 should |
| RF-F6 | Las categorías que hoy están fuera del feed (Weed) siguen fuera | 🔴 must |

---

## 8. Requisitos no funcionales

| ID | Requisito | Criterio |
|---|---|---|
| RNF-1 | **Performance del Home** | El Home no descarga nada nuevo al cargar. Lo que necesita el buscador baja recién cuando alguien empieza a usarlo. LCP del Home igual o mejor que antes |
| RNF-2 | **Performance de la ficha** | El LCP de una ficha (la imagen del diseño) mejora o se mantiene, porque la imagen viene en el HTML inicial. CLS ≤ 0,1 en el paso del HTML inicial a la página |
| RNF-3 | **Peso del buscador** | Lo que se descarga para buscar diseños pesa como máximo 150 KB comprimido con todo el catálogo nombrado |
| RNF-4 | **Mobile-first** | Las sugerencias con miniatura y los resultados funcionan a 375 px sin scroll horizontal, con targets de 44 px |
| RNF-5 | **Accesibilidad** | Cada imagen de diseño con texto alternativo propio. Las sugerencias del buscador se navegan con teclado y se anuncian a lectores de pantalla |
| RNF-6 | **Compatibilidad** | Los carritos guardados no cambian. Los links viejos llevan al mismo diseño |
| RNF-7 | **SKUs intactos** | El registro de SKUs no cambia en ninguna fase (ni se agregan claves por esta spec) |
| RNF-8 | **Seguridad** | La credencial de la API de Claude vive solo en la máquina de quien corre el nombrado: ni en el repo, ni en Netlify, ni en el bundle |
| RNF-9 | **Sin dependencias nuevas** | O justificadas en `design.md` |
| RNF-10 | **Tiempo de deploy** | El deploy no tarda más de 3 minutos extra por generar las páginas. Si los supera, se pasa a la alternativa del design §5.4 |
| RNF-11 | **El deploy nunca se corta por SEO** | Una falla al generar el HTML de fichas o del sitemap no frena el build (RF-S12) |

---

## 9. Reglas de negocio

| Regla | Ref. | ¿Se modifica? |
|---|---|---|
| Precio de referencia por calco ($1.690, Pack Inicial) y mínimo de 10 calcos | `business-rules.md`, spec 047 | **no**. Se muestran como hoy en la ficha y en los datos estructurados |
| SKU estable y append-only por diseño | `docs/database.md` §2 | **no** |
| Categorías fuera del feed de Meta (Weed) | spec 016 | **no** |
| Copy: sin "archivo perfecto" ni fotos falsas | guía de copy | **no**. Aplica a nombres, palabras clave y descripciones (RF-N8) |
| Secciones publicadas (`HIDDEN_SECTIONS`) | `config/site.js` | **no** |

⚠️ **Camino de precios:** esta spec **no** lo toca.

- [ ] ~~Requiere cambio espejado en los dos `pricing.js`~~ — no
- [ ] ~~Requiere cambio espejado en `config/site.js` y el servidor~~ — no
- [ ] ~~Requiere test de paridad nuevo~~ — no

---

## 10. Edge cases

| Caso | Comportamiento esperado |
|---|---|
| Diseño sin nombre aprobado | Se ve como hoy, URL numérica, HTML propio con "no indexar", fuera del sitemap |
| Nombre propuesto pero no aprobado | Igual que sin nombre (RF-G2) |
| Nombre corregido después de publicado | La URL vieja redirige a la nueva (RF-U3). El feed y el sitemap toman el nuevo en el próximo deploy |
| Diseño que el modelo no reconoce, o texto ilegible | Descripción de lo que se ve, o sin propuesta. Nunca un nombre inventado (RF-N3) |
| La carpeta no es homogénea (`frases/1` es un monigote con dos "peace", no una frase) | Se nombra por lo que se ve, no por la carpeta |
| Texto en inglés | Se transcribe tal cual ("choose happy"): se busca como está escrito |
| Dos diseños con el mismo nombre en una categoría | Se permite. Cada uno conserva su URL por el número. En la grilla se distinguen por la imagen |
| Diseño repetido en dos categorías | Las dos fichas existen. La copia declara canonical al original. Solo el original va al sitemap (RF-S7) |
| Diseño que se borra del catálogo | Su URL redirige a la categoría (RF-S11). Su SKU queda en el registro sin reutilizarse |
| Categoría que se da de baja | Su tabla de redirecciones históricas, como hoy. Las fichas redirigen a Categorías |
| URL con barra final, mayúsculas o un nombre viejo | Termina en la URL canónica, con una sola redirección |
| Link de anuncio con `?utm_…&fbclid=…` a una URL vieja | Redirección permanente a la nueva con los mismos parámetros (RF-U2) |
| Carrito guardado con "Anime #20 · 6 cm" | No cambia: se cobra igual y sigue diciendo "Anime #20" |
| Búsqueda "calco para termo" (solo uso) | Como hoy (RF-B6) |
| Búsqueda de un personaje sin diseños ("calco de Shrek" si no hubiera) | Sin diseños: categorías o la red de siempre (RF-B7) |
| El índice del buscador no carga (red lenta, navegador de Instagram) | El buscador sigue devolviendo categorías como hoy. Los diseños aparecen si el índice llega; si no, nada se rompe |
| Falla la generación del HTML de fichas en el build | El deploy sigue y esas URLs se sirven como hoy (RF-S12) |
| Meta rechaza productos por el título | Se ven en el diagnóstico del catálogo. Esos diseños vuelven al nombre neutro o al título de hoy, sin tocar el SKU |
| Sección oculta con `HIDDEN_SECTIONS` | No afecta: las fichas de calcos no dependen de ese interruptor |

---

## 11. Analytics y medición

`CLAUDE.md` regla 13: toda acción comercial relevante se mide.

### Eventos nuevos

Ninguno. Lo que hace falta se resuelve con parámetros nuevos en eventos que ya
existen y con los informes estándar de GA4 y Search Console.

### Eventos existentes que cambian

| Evento | Qué cambia | Por qué |
|---|---|---|
| `search_results_view` | Suma `results_designs` (cantidad de diseños sugeridos). `results_count` sigue contando categorías | Saber si la gente encuentra **diseños**, no solo categorías |
| `search_no_results` | Se dispara solo si no hay **ni** categorías **ni** diseños | Hoy "goku" cuenta como búsqueda con resultado aunque no encuentre el diseño. Con la 048, la tasa de "sin resultados" tiene que medir lo que de verdad falló |
| `select_item` | Se dispara al tocar un diseño en las sugerencias o en los resultados, con `item_list_name = busqueda` | Medir búsqueda → diseño → carrito |
| `view_item`, `add_to_cart`, `purchase` | `item_name` pasa a ser "Goku Super Saiyajin · Anime #20" en vez de "Anime #20" | Informes por diseño legibles en GA4 y en Meta, sin cambiar el `item_id` ni el SKU |

### Qué se quiere poder responder

1. ¿Google indexa las fichas con nombre? ¿Cuántas, y cuánto tarda?
2. ¿Aparecen impresiones y clics para búsquedas de diseño, no de marca?
3. ¿Cuántas sesiones orgánicas entran por una ficha o una categoría, y cuántas
   terminan en `add_to_cart` y en `purchase`?
4. ¿Qué porcentaje de las búsquedas internas encuentra un diseño, y cuántas
   terminan en un diseño agregado?
5. ¿Meta rechaza más productos que antes?

### Medición — línea de base y controles

**Línea de base:** los últimos 28 días antes del primer deploy de la Fase C, con
el mismo filtro que los controles. Se anota en `acceptance.md` §7.
**Controles:** a las 2, 4, 8 y 12 semanas del deploy de la Fase C. El SEO tarda:
**no se juzga antes de la semana 8.**

| Fuente | Métrica | Cómo se lee | Meta provisoria (se ajusta con la línea de base) |
|---|---|---|---|
| Search Console → Sitemaps | Fichas enviadas vs. indexadas, del sitemap de fichas | El sitemap de fichas es un archivo aparte (RF-S10) | ≥ 50 % de las fichas con nombre indexadas a la semana 8 |
| Search Console → Páginas | Fichas en "Duplicada: Google eligió otra canónica" | Filtro URL contiene `/producto/` | De lo que haya hoy a **casi 0** a la semana 4: es la prueba de que se arregló el canonical |
| Search Console → Rendimiento (Web) | Impresiones y clics de páginas `/producto/`, consultas **sin** "epicalcos" | Filtro de página `/producto/` + consulta que no contiene `epicalcos` | ≥ 1.000 impresiones y ≥ 30 clics por semana a la semana 12 |
| Search Console → Rendimiento (Imágenes) | Impresiones en Google Imágenes de páginas `/producto/` | Tipo de búsqueda: Imagen | Que existan (hoy ≈ 0) |
| Search Console → Rendimiento | Impresiones de páginas `/categoria/` | Antes y después del HTML propio de categorías | Suben respecto de la línea de base |
| GA4 → Páginas de destino | Sesiones de Organic Search con destino `/producto/` y `/categoria/`, y su tasa de `add_to_cart` y `purchase` | Exploración de embudo con segmento orgánico | Suben semana a semana desde la semana 4 |
| GA4 → Eventos | Búsquedas con diseño: `search_results_view` con `results_designs > 0` / total de búsquedas | Exploración libre | ≥ 60 % con el catálogo nombrado |
| GA4 → Eventos | `search_no_results` / `search` | Antes y después | Baja |
| GA4 → Embudo | `search_results_view` → `select_item` (lista `busqueda`) → `add_to_cart` | Exploración de embudo | Línea de base nueva (no existía) |
| Meta → Commerce Manager → Diagnóstico | Productos rechazados por política | El diagnóstico del catálogo | No pasa de los 4 de hoy (Nike) más los que tengan logo; **ninguno** rechazado por el título |
| Meta → Anuncios de catálogo | CTR y costo por compra de las campañas de catálogo, 4 semanas antes vs. 4 después de la Fase E | Administrador de anuncios | Se informa. Con cambios de presupuesto o creativos al mismo tiempo, el dato es orientativo, y se dice |

**Recordatorios**
- Todo sale por el módulo único de analytics. Nunca `gtag`/`fbq`/`dataLayer`
  directo desde un componente.
- El tracking va en `try/catch`: nunca puede romper la compra.
- Nunca PII en el `dataLayer`. El término buscado ya viaja hoy tal cual, sin
  recorte. Esta spec no cambia eso. Si alguien pega un mail en el buscador,
  viaja igual que hoy (hallazgo anotado en design §16).

---

## 12. Preguntas abiertas

Todas las decisiones están en §0 (P-1 a P-8). Además:

- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — ¿quién del equipo revisa los nombres?
      (P-3). La planilla no requiere a Mariano.
- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — ¿hay acceso a Search Console y a GA4
      desde las sesiones de Claude para tomar la línea de base, o la toma
      Mariano? (El navegador de las sesiones no tiene la sesión de Google de
      Mariano: ver la memoria del plan de conversión.)
