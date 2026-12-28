# Requirements — Diseños con nombre que se pueda buscar (en el sitio y en Google)

| | |
|---|---|
| **Spec** | `048-nombres-buscables` |
| **Estado** | `IN PROGRESS` — publicada el 26/12/2026, ver `acceptance.md` |
| **Fecha** | 15/12/2026 · decisiones cerradas el 26/12/2026 |
| **Autor** | Claude (redacción), a partir de un pedido de Mariano |
| **Relación** | Une y reemplaza a la **018** (nombres, `DRAFT`) y a la parte de nombres y buscador de la **046**. Cerrado el 26/12/2026: la 018 está en `DISCARDED` y la 046 quedó sin esos requisitos (P-7) |

> **Este documento define QUÉ debe suceder, no CÓMO.**
> Nada de nombres de archivo, funciones ni librerías: eso va en `design.md`.

---

## 0. Decisiones de Mariano (26/12/2026)

Las ocho preguntas están respondidas. Los cuatro documentos ya reflejan estas
decisiones.

| # | Tema | Decisión |
|---|---|---|
| **P-1** | URLs de las fichas | **Cambian**: `/producto/anime/goku-nino-silueta-dragon-ball-20`, con redirección permanente desde la numérica. Revierte la decisión del 7/9/2026 (spec 018, RN-2) |
| **P-2** | Personajes y marcas ajenas | **Nombre propio en los dos lados**: en la tienda y en el catálogo de Meta. No hay nombres neutros |
| **P-3** | Revisión de los nombres | **La hace Claude**, con el criterio que le parezca. El criterio elegido está en RF-G3 y RF-G4 |
| **P-4** | Diseños nuevos | **Los sube Mariano en una sesión con Claude y se nombran en el momento**, antes de publicarse |
| **P-5** | Quién nombra | **Claude, en la sesión**, mirando cada imagen. Sin API paga ni credenciales |
| **P-6** | El taller y el número | El taller busca por **categoría y número**. El `#20` es siempre **el número del diseño dentro de su categoría**, nunca un contador de nombres repetidos |
| **P-7** | Specs 018 y 046 | **Cerradas** en lo que hace a nombres: la 018 pasa a `DISCARDED` y la 046 se queda con foto de escala, categorías flacas y colecciones |
| **P-8** | Search Console | `epicalcos.com` **está verificada** |

**Por qué cambiar las URLs ahora (P-1).** Las numéricas no juntaron valor en
Google: el HTML que recibe dice que cada ficha es una copia del Home (§1) y el
sitemap no tiene ninguna. Cambiarlas antes de que se indexen es lo más barato que
va a ser nunca. El SKU, que es lo que sigue Meta, no cambia.

**Riesgo aceptado con P-2.** El nombre de un personaje en el texto de un anuncio
es una forma directa de quedar expuesto a una denuncia del dueño de la marca, y
varias denuncias pueden restringir la cuenta publicitaria. Al 15/12/2026 había 4
productos rechazados por política, los 4 de Nike y por el logo en la imagen, no
por el texto. La recomendación era usar un nombre neutro en Meta; Mariano eligió
el nombre propio. Para acotar el riesgo sin cambiar la decisión, los títulos
salen en dos pasos (primero los diseños sin marca ajena) y cada fila lleva una
etiqueta que permite excluir los de marca (RF-F5, RF-F7). Esto no es
asesoramiento legal.

### Los nombres ya están hechos

El 26/12/2026 Claude miró los 6.757 diseños y les puso nombre. La lista está en
[`nombres.csv`](nombres.csv), en esta carpeta: 72 categorías, sin faltantes, con
94 copias que heredan el nombre de su original y **431 diseños marcados
`revisar`**, en su mayoría fotos de personas reales que la imagen no identifica.
Ahí el `#N` del final es el número del diseño en su categoría (P-6): **no** forma
parte del nombre que se guarda.

La lista tiene **solo nombres**. Las palabras clave, el texto alternativo y la
marca (RF-N4 a RF-N6) se arman en la implementación.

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

- [ ] **Fase A — Nombres.** Pasar la lista ya hecha (§0) a un registro, revisarla
      y completar palabras clave, texto alternativo y marca.
- [ ] **Fase B — Nombres en pantalla y buscador.** El nombre se ve en la grilla,
      la ficha, el carrito y el pedido. El buscador global y el de cada categoría
      encuentran diseños por nombre y palabras clave.
- [ ] **Fase C — Fichas y categorías que Google puede leer.** Cada ficha y cada
      categoría se sirven con título, descripción, canonical, datos
      estructurados y contenido propios, sin depender del JavaScript. El sitemap
      incluye las fichas con nombre. Una ficha inexistente redirige.
- [ ] **Fase D — URLs con nombre.** La URL nueva, con redirección
      permanente desde la numérica.
- [ ] **Fase E — Feed de Meta.** Títulos y descripciones por diseño, sin tocar un
      solo SKU.
- [ ] **Medición.** Línea de base antes de publicar y controles a las 2, 4, 8 y
      12 semanas (§11).

> **Sin piloto.** La versión del 15/12 nombraba primero 280 diseños y esperaba un
> OK antes de pagar el resto. Con el catálogo entero ya nombrado y la revisión a
> cargo de Claude (P-3), no hace falta.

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
| El taller | El pedido sigue diciendo categoría y número (P-6), y además el nombre |
| Mariano | Sube los diseños nuevos en una sesión y salen con nombre. Puede corregir cualquier nombre cuando quiera |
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
- **US-5** — Como Mariano, quiero corregir un nombre diciéndoselo a Claude ("rock
  nacional 17 es Fulano"), para no tocar archivos.
- **US-6** — Como Mariano, quiero subir diseños nuevos en una sesión y que salgan
  publicados con su nombre, para no volver a tener diseños que son solo un número.
- **US-7** — Como el taller, quiero que el pedido siga diciendo "Anime #20", para
  encontrar el archivo.

---

## 7. Requisitos funcionales

### 7.1 Nomenclatura (qué es un buen nombre)

| ID | Requisito | Prioridad |
|---|---|---|
| RF-N1 | Cada diseño puede tener un **nombre**, que describe lo que se ve, en este orden: (1) si hay texto legible, el texto **es** el nombre, tal como está escrito y en su idioma ("Choose happy"); (2) si hay un personaje reconocible, su nombre ("Majin Buu"); (3) personaje y texto, si están los dos ("Mudkip drink more water"); (4) si no hay ninguno, una descripción corta ("Mariposa de alas celestes") | 🔴 must |
| RF-N2 | Forma del nombre: como máximo 50 caracteres, sin tope de palabras (una frase transcripta puede tener diez, y "Yin Yang" o "Alien" alcanzan solos). Mayúsculas como en la lista de §0. **Sin** "calco", "sticker", "calcomanía" ni "diseño", porque los tienen todos. **Sin** el `#N`, que es la referencia (P-6). La franquicia, el club o el artista van en el nombre cuando ayudan a encontrarlo ("Goku Super Saiyajin Dragon Ball Z"), también si coinciden con la categoría | 🔴 must |
| RF-N3 | Ante la duda, **se describe; no se adivina.** Un personaje que no se reconoce con seguridad se nombra por lo que se ve. Un texto ilegible o recortado no se transcribe inventando. **Una persona real no se nombra solo por la cara**: hace falta que la imagen lo diga (texto, camiseta con número y equipo) o que lo diga Mariano | 🔴 must |
| RF-N4 | Cada diseño con nombre tiene entre 1 y 8 **palabras clave** en minúscula: las del nombre, la franquicia o el equipo, y los sinónimos con los que lo busca la gente (gato · gatito · michi). Sin palabras que tienen todos (calco, sticker) ni usos (termo, notebook, celular): un calco va en cualquier lado | 🔴 must |
| RF-N5 | Cada diseño con nombre tiene un **texto alternativo** de como máximo 125 caracteres que dice qué se ve, armado con su nombre y su categoría ("Calco de Goku Super Saiyajin Dragon Ball Z, categoría Anime") | 🔴 must |
| RF-N6 | Cada diseño con nombre declara si muestra un **personaje, logo o marca de un tercero**. Se usa solo para la etiqueta del feed (RF-F5) y el orden de publicación en Meta (RF-F7) | 🔴 must |
| RF-N7 | Dos diseños de la misma categoría pueden tener el mismo nombre. La dirección de cada uno sigue siendo única | 🟡 should |
| RF-N8 | Las palabras prohibidas del copy de la marca ("archivo perfecto" y las de la guía de copy) no pueden aparecer en ningún nombre, palabra clave, texto alternativo ni descripción | 🔴 must |

### 7.2 Generación y revisión

| ID | Requisito | Prioridad |
|---|---|---|
| RF-G1 | Los nombres salen de la lista de §0. Palabras clave, texto alternativo y marca se **derivan** del nombre y la categoría con reglas y una tabla de sinónimos; lo que la regla resuelve mal se corrige a mano en el registro | 🔴 must |
| RF-G2 | **Nada se publica sin revisar.** Cada diseño tiene un estado: sin nombre, propuesto, aprobado o rechazado. Solo lo aprobado llega al sitio y al feed. Aprueba Claude al terminar la revisión de RF-G3 y RF-G4 | 🔴 must |
| RF-G3 | Claude vuelve a mirar, imagen contra nombre, **los 431 marcados** y **una muestra al azar del 10 % del resto**, con al menos 5 diseños por categoría (o todos, si tiene menos) | 🔴 must |
| RF-G4 | Una categoría cuya muestra tenga más de 5 % de nombres equivocados se revisa **entera** | 🔴 must |
| RF-G5 | Un marcado que no se puede identificar queda con su nombre descriptivo ("Cantante con Anteojos de Sol"), que es correcto y se publica. Mariano puede decir quién es cuando quiera; no bloquea nada | 🔴 must |
| RF-G6 | Volver a importar la lista **nunca** pisa un nombre aprobado o corregido, salvo que se pida explícitamente para esos diseños | 🔴 must |
| RF-G8 | **Diseños nuevos (P-4):** Claude mira cada imagen nueva y la nombra en la misma sesión en que Mariano la sube, y se publican juntos imagen y nombre. Si uno queda sin nombre, sale como hoy ("Anime #119") y no frena al resto | 🔴 must |
| RF-G9 | Corregir un nombre ya publicado es posible sin volver a generar nada, y deja de llegar el nombre viejo en el próximo deploy | 🟡 should |

### 7.3 Nombres en pantalla

| ID | Requisito | Prioridad |
|---|---|---|
| RF-P1 | El nombre reemplaza a "Categoría #N" en la tarjeta de la grilla, en el Home, en las landings por uso, en las sugerencias y en el armador de packs | 🔴 must |
| RF-P2 | En la ficha, el nombre es el título principal, y debajo se lee la referencia "Anime · #20" | 🔴 must |
| RF-P3 | La línea del carrito, el checkout, el mail del pedido y el CRM dicen nombre y referencia: "Goku Super Saiyajin Dragon Ball Z · Anime #15 · 6 cm" (P-6) | 🔴 must |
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

### 7.6 URLs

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
| RF-F1 | El título de cada diseño con nombre aprobado sale de su nombre, con personajes y marcas incluidos (P-2) | 🔴 must |
| RF-F2 | La descripción deja de ser idéntica en todas las filas: incluye el nombre y la categoría | 🔴 must |
| RF-F3 | El link de cada fila es la dirección actual de la ficha | 🔴 must |
| RF-F4 | El id (SKU) de **todas** las filas es exactamente el de hoy. Un diseño sin nombre conserva su título de hoy | 🔴 must |
| RF-F5 | Cada fila marca si el diseño muestra una marca ajena, para poder armar en Commerce Manager conjuntos de productos que los excluyan | 🟡 should |
| RF-F6 | Las categorías que hoy están fuera del feed (Weed) siguen fuera | 🔴 must |
| RF-F7 | Los títulos nuevos salen en dos pasos: primero los diseños sin marca ajena y, si una semana después no hay rechazos nuevos por el título, el resto | 🟡 should |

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
| RNF-8 | **Seguridad** | Ninguna credencial nueva: el nombrado no usa ninguna API |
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
| Diseño que no se reconoce, o texto ilegible | Descripción de lo que se ve. Nunca un nombre inventado (RF-N3) |
| La carpeta no es homogénea (`frases/1` es un monigote con dos "peace", no una frase) | Se nombra por lo que se ve, no por la carpeta |
| Texto en inglés | Se transcribe tal cual ("choose happy"): se busca como está escrito |
| Dos diseños con el mismo nombre en una categoría | Se permite. Se distinguen por el número: "Anime · #15" y "Anime · #17", y cada uno tiene su URL |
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
| Meta rechaza productos por el título | Se ven en el diagnóstico del catálogo. Esos diseños vuelven al título de hoy ("Anime · Calco #20"), sin tocar el SKU |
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
| `view_item`, `add_to_cart`, `purchase` | `item_name` pasa a ser "Goku Niño Silueta Dragon Ball · Anime #20" en vez de "Anime #20" | Informes por diseño legibles en GA4 y en Meta, sin cambiar el `item_id` ni el SKU |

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

Las decisiones de §0 están cerradas. Queda una operativa, que no frena el inicio:

- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — ¿hay acceso a Search Console y a GA4
      desde las sesiones de Claude para tomar la línea de base, o la toma
      Mariano? (El navegador de las sesiones no tiene la sesión de Google de
      Mariano: ver la memoria del plan de conversión.)

---

## 13. Enmienda E-1 — imágenes prolijas y nombres en los archivos (26/12/2026)

Pedido de Mariano después de publicar, con dos capturas de Disney.

| # | Requisito |
|---|---|
| **RF-E1** | Los diseños que son un código QR se borran del catálogo. Los demás **no cambian de número** |
| **RF-E2** | El nombre del diseño está también en el archivo de su imagen, con el número al final. Una dirección de imagen vieja sigue mostrando la imagen: hay carritos guardados, mails enviados y un catálogo de Meta que la usan |
| **RF-E3** | Todos los diseños salen con su nombre en el catálogo de Meta, incluidos los de marcas y personajes. **Reemplaza la semana de espera de RF-F7** |
| **RF-E4** | Ningún diseño se ve cortado dentro de su cuadrado, en ninguna pantalla que muestre diseños |
| **RF-E5** | Un diseño chico en el medio de un fondo gris se agranda hasta ocupar la tarjeta, sin que se corte nada del dibujo |

**Fuera de alcance:** la carpeta de originales de iCloud, los diseños que vienen
girados 90° y los códigos de barras de Spotify o Pixar, que son parte del dibujo.

---

## 14. Enmienda E-2 — diseños derechos y carpeta de originales (26/12/2026)

Pedido de Mariano: *"enderezalos, haz los cambios en las carpetas y actualiza"*.

| # | Requisito |
|---|---|
| **RF-E6** | Los diseños que vinieron acostados, de cabeza o torcidos se ven derechos. **No cambian de número** ni de SKU |
| **RF-E7** | No se endereza lo que está inclinado a propósito (un avión, una mariposa, el canalla que grita) |
| **RF-E8** | Los recortes transparentes chicos llenan la tarjeta, igual que los de fondo gris (RF-E5) |
| **RF-E9** | Los originales de iCloud llevan el nombre del diseño y su número. No se borra ninguno y el cambio se puede deshacer |

---

## 15. Enmienda E-3 — diseños sin fondo en la tienda (28/12/2026)

Pedido de Mariano: sacarles el fondo a los diseños para DTF UV y OPP blanco, y
después *"actualizalos en la tienda online"*.

| # | Requisito |
|---|---|
| **RF-E10** | La tienda muestra los diseños sin el cuadro gris: solo el contorno blanco, o la silueta si no traen contorno. No cambian de número, nombre, SKU ni precio |
| **RF-E11** | Fuera de la tienda (catálogo de Meta, vista previa de WhatsApp y Facebook) ningún diseño sale sobre fondo negro |
| **RF-E12** | Las portadas de categoría siguen siendo las mismas y se les distingue el contorno |

**Fuera de alcance:** los 4 diseños que hay que recortar a mano y las fotos, pósters
y cartas, que conservan su rectángulo porque es el dibujo.
