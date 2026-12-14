# Requirements — Escalera de packs: mínimo 10 calcos y precio por cantidad

| | |
|---|---|
| **Spec** | `047-escalera-de-packs` |
| **Estado** | `READY FOR REVIEW` — ⛔ **no autoriza la implementación** · 💲 **cambia el precio de TODAS las calcos: necesita las decisiones de §0 y la tabla de §9.1 aprobadas** |
| **Fecha** | 14/12/2026 |
| **Autor** | Claude, a partir del pedido de Mariano del 14/12/2026 ("nueva estrategia comercial y de precios por volumen") |

> **Este documento define QUÉ debe suceder, no CÓMO.** El cómo está en
> [`design.md`](design.md).

---

## 0. Decisiones que faltan

El pedido trae la escalera completa. Cruzada con las reglas vigentes
(`docs/business-rules.md`) y con los números, aparecen choques que decide
Mariano. Cada uno tiene una recomendación: **el resto de esta spec está escrito
con la recomendación** y dice qué cambia si se elige otra cosa.

| # | Decisión | Opciones | Recomendación |
|---|---|---|---|
| **P-1** | **Los saltos de la escalera** | **A)** literal: entre 18 y 24 calcos se paga más que por 25 (24 = $40.560, 25 = $29.900), y lo mismo en 36–49, 66–99 y 202–249. **B)** tope: si el pack siguiente cuesta lo mismo o menos que lo que suma el carrito, se cobra ese pack y se completa con calcos que elige el cliente o, si no elige, sorpresa | **B.** Con A, sumar la calco 25 **baja** el total $10.660, y 46 calcos ($55.016) viajan gratis a todo el país mientras que 50 ($42.900) no. B es la regla que Mariano ya aprobó en la spec 032 ("pedís 240, te llevás 250"): agregar una calco nunca baja el total (verificado de 10 a 1.000: 0 bajadas) |
| **P-2** | **Tamaños** | **A)** una escalera para 4 y 6 cm; el 9 cm sale de la web y se cotiza por WhatsApp. **B)** la misma escalera para los tres. **C)** 9 cm con escalera propia (tabla aparte) | **A.** Es lo que ya hacen la escala de la 032 y EPICYBER. Con B el 9 cm (hoy $2.650) pasa a costar menos que hoy el de 6 cm |
| **P-3** | **10 % por transferencia: ¿desde un monto o desde una cantidad?** | **A)** desde $29.900 en productos (lo que dice la tira). **B)** desde 25 calcos | **A.** Con P-1 = B es lo mismo en un carrito de solo calcos (el primer total ≥ $29.900 es el del x25); cambia solo si hay Polaroid o tatuajes |
| **P-4** | **Envío gratis pagando por transferencia** | **A)** como hoy: el umbral se mide con el descuento aplicado, así que el x100 por transferencia ($50.300) **no** viaja gratis al país, y el x50 con transferencia + EPICA10 ($34.320) pierde el de Rosario. **B)** el umbral se mide sobre el precio de vidriera | **B.** Si no, "el x100 desbloquea el envío gratis a todo el país" es falso para quien paga por transferencia, y se entera en el checkout. Cuesta el envío ($8.500 al interior) en esos pedidos |
| **P-5** | **El precio de referencia de $1.800 y el "% OFF"** | **A)** como pide el pedido: "−52 % vs. $1.800 c/u". **B)** contra el precio real del Pack Inicial ($1.690 c/u, que sí se puede comprar): x25 −29 %, x50 −49 %, x100 −67 %, x250 −73 % → "Ahorrá hasta 73 %" | **B.** A $1.800 no se vende nada (ni hoy: 4 cm $1.600, 6 cm $2.100). Un % contra un precio que nunca se cobra es un tachado inventado: el repo lo frena en EPICYBER (`epicyber.test.js`) y la normativa de lealtad comercial y defensa del consumidor no lo permite |
| **P-6** | **Plazo de producción** | **A)** "listos en 2 a 3 días hábiles" para todo, como dice el pedido. **B)** como hoy: 2 a 3 días hábiles, y **3 a 5 desde 100 calcos** (Mariano, 5/10/2026) | **B**, salvo que el taller ya produzca 100+ en 2 a 3. La tarjeta de Negocios diría "Producción en 3 a 5 días hábiles" |
| **P-7** | **Pedidos de 500 y 1.000** | **A)** literal: desde 250 todo a $450 → 1.000 calcos = $450.000 (hoy $370.999, spec 032). **B)** dos escalones más con los precios ya aprobados en la 032: 500 a $424 c/u ($212.000) y 1.000 a $371 c/u ($371.000) | **B.** Con A, el pedido grande sube 21 % |
| **P-8** | **Vinilo tornasolado (holográfico)** | Hoy: solo de a 100, $72.999 el pack ($52.999 + $20.000). Propuesta: desde 100, escalera + **$200 por calco** (los mismos $20.000 cada 100) → x100 $75.900, x250 $162.500 | Confirmar el recargo |
| **P-9** | **Qué cuenta para el mínimo** | **A)** solo calcos (catálogo + personalizadas); un carrito solo de Polaroid o tatuajes se compra igual. **B)** todo producto | **A.** Polaroid y tatuajes ya se venden por pack (x10, por hoja) |
| **P-10** | **Cupón EPICA10 del popup** | sigue (10 %, acumulable con transferencia, solo calcos) / se apaga | **Sigue**: hoy se le promete a cada lead |
| **P-11** | **Lo que se retira** | Promo x100 a $52.999 (y su banner), Promo Negocio $52.999, pack mayorista 50 %, pack personalizados 10 %, escala de la 032, "tope a Negocio" del configurador | **Se retiran todos**: la escalera los reemplaza. Lo que ya está en carritos guardados se sigue pudiendo comprar, cobrado por escalera |
| **P-12** | **Rama `feat/034-b2b-conversion`** (PR sin mergear, 25 commits) | **A)** la 047 va sobre `main`; la 034 se re-planifica después (su cotizador y su /mayorista por escala quedan superados). **B)** mergear la 034 primero | **A** |
| **P-13** | **Specs del Plan de conversión que chocan** | 040 ("Llevá 12, pagá 10"), 041 (packs por tema x24 a $39.900) y 043 (calco sorpresa a $20.000) quedan superadas → `DISCARDED`. 038 y 039 se re-escriben después de la 047 | Confirmar |
| **P-14** | **Feed de Meta y datos para Google** | Cada diseño publicado a $1.690 (precio por calco del Pack Inicial), con "packs desde 10 calcos" en la descripción; para Google, cantidad mínima 10 en la oferta | Confirmar. Hoy el feed publica $2.100 por diseño |
| **P-15** | **Badge "MÁS ELEGIDO" del x50** | **A)** "MÁS ELEGIDO", como pide el pedido. **B)** "RECOMENDADO" hasta tener 6 semanas de ventas de la escalera | **B.** El pack no existe todavía: "más elegido" sería un dato inventado (mismo problema que ya tiene "Los más elegidos", que son diseños al azar) |

> **Nota de identidad visual.** El pedido nombra Helvetica. Helvetica se probó y
> se **descartó el 3/9/2026**; hoy los títulos van en Montserrat y el texto en
> Inter, desde dos variables CSS. Esta spec **no cambia la tipografía**: "mantené
> estrictamente la identidad visual existente" se cumple con las que están.

---

## 1. Problema

1. **El ticket es chico y las ventas caen.** Mediana de septiembre ~$17.500
   (CRM, spec 043). Pedidos web pagos: 25 en septiembre, 4 en octubre, 3 del 1
   al 20 de noviembre (spec 040). Hoy se puede comprar **1 calco de $1.600** y
   pagar $4.500 de envío; producir, embalar y despachar ese pedido cuesta casi
   lo mismo que uno de 10.
2. **No hay escalones intermedios.** Entre 1 calco y 100 no pasa nada: ni el
   precio ni el envío premian llevar 20 o 50. El empuje de cantidad (3x2) se
   apagó el 1/10/2026 y no se reemplazó.
3. **La oferta está partida en seis reglas que se pisan**: suelta por tamaño,
   pack mayorista 50 %, pack personalizados 10 %, promo x100 a $52.999, Negocio
   a $52.999 y la escala de la 032. El Home dice "Desde 1 calco · $1.600" y
   "Por mayor · $530 c/u" (la promo x100 dividida por 100), y no explica nada
   del medio.
4. **Lo que se ve en el celular** (epicalcos.com, 14/12/2026, 375 px):
   - **Dos barras arriba**: el banner "100 CALCOS A $52.999" y la tira de envío,
     garantía y 10 %.
   - **Footer**: un cuadrado con una "E" en vez del logo.
   - **"Los más elegidos"**: cuatro diseños al azar, sin botón para sumarlos.
   - **FAQ**: más de 20 preguntas en una lista; la del mínimo dice "No hay pedido
     mínimo".

## 2. Objetivo

Que la forma de comprar calcos sea **un pack desde 10**, combinando diseños del
catálogo y propios, con un precio por calco que baja en escalones claros y que
el carrito muestre en todo momento cuánto falta para el siguiente escalón y
para el envío gratis.

**Cómo se sabrá que funcionó** (6 semanas después contra 6 semanas antes,
pedidos web pagos del CRM, "EPI-"):

- **Ticket promedio ≥ $35.000** (meta del pedido: $35.000–$40.000).
- **% de pedidos de 25 calcos o más**: sube.
- **Cantidad de pedidos**: no cae más de un tercio. Subir el ticket perdiendo la
  mitad de los pedidos no es un éxito: el mínimo de 10 es la apuesta más
  riesgosa de esta spec y hay que poder ver si costó ventas.

## 3. Scope

- La escalera de precio por cantidad para calcos (catálogo + personalizadas).
- El pedido mínimo de 10 calcos, en la web y en el servidor.
- El umbral de $29.900 para el 10 % por transferencia.
- La regla de envío gratis frente a la transferencia (P-4).
- El retiro de las reglas que la escalera reemplaza (P-11) y la compatibilidad
  con los carritos guardados.
- Header: una sola franja con el mensaje nuevo.
- Home: H1, subtítulo, los dos caminos, la sección de los 5 packs, "Los más
  elegidos" con botón, FAQ con 6 preguntas a la vista y el logo del footer.
- Carrito (lateral, /carrito y checkout): progreso de escalón y de envío,
  bloqueo por mínimo y desglose.
- El armador de packs (/armar-pack, /mayorista) y /negocio vendiendo por la
  escalera.
- Todo texto con precios o reglas viejas: componentes, FAQ, Términos, SEO,
  JSON-LD, mails, WhatsApp prearmados y feed de Meta.

## 4. Fuera de scope

- Precios de **Polaroid, tatuajes e imprimibles**: no cambian.
- **Costos y umbrales de envío**: no cambian ($4.500 / $6.500 / $8.500;
  gratis desde $35.000 en Rosario y $55.000 al resto). Cambia solo sobre qué
  monto se mide (P-4).
- **Tipografía y paleta**: se usan las vigentes.
- La rama de la **spec 034** y el **botón de arrepentimiento** (spec 035).
- Rediseño de categoría y ficha más allá del precio que muestran (spec 038).
- Las promos **3x2 y 2x1** siguen apagadas. Prenderlas encima de la escalera
  necesitaría su propia spec: un "3x2" sobre $858 c/u es otra promo.
- Un ranking real de ventas para "Los más elegidos" (ver hallazgos).
- Carrito abandonado, CSP.

## 5. Usuarios afectados

| Usuario | Cómo lo afecta |
|---|---|
| Cliente que compra (celular, desde Instagram) | Ya no puede comprar 1 a 9 calcos. Ve el precio por calco bajar a medida que suma, y cuánto falta para el escalón siguiente y para el envío gratis |
| Cliente que vuelve (carrito guardado) | Su carrito se recotiza con la escalera. Si tenía menos de 10 calcos, no puede pagar hasta completar. Un pack retirado (x100, Negocio, escala) se sigue pudiendo comprar, al precio de la escalera |
| Negocio que quiere su logo | Elige 50, 100 o 250 de su diseño al precio de la escalera; desde 100, MUESTRA GRATIS como hoy |
| Mariano (operación) | Pedidos más grandes; tiene que elegir las calcos sorpresa cuando el carrito se completó solo (P-1 = B), y sabe cuáles son porque el pedido lo dice |
| CRM, Mercado Pago, mails | Reciben las líneas con el precio por calco del escalón y, si corresponde, la línea de calcos sorpresa |
| Meta (feed y píxel), Google | Precio por diseño nuevo (P-14) |

## 6. User stories

- **Como** cliente que entra desde Instagram, **quiero** ver de un vistazo
  cuánto sale un pack de 10, 25, 50, 100 o 250, **para** decidir cuántas llevo.
- **Como** cliente que está armando su pack, **quiero** que el carrito me diga
  "sumá 7 y cada una te sale $1.196", **para** saber si me conviene agregar.
- **Como** cliente con 20 calcos, **quiero** no pagar más que por 25, **para**
  no sentir que me castigan por llevar menos.
- **Como** cliente con 6 calcos, **quiero** que me digan claramente que el
  mínimo es 10 y cuántas me faltan, **para** no enterarme recién al pagar.
- **Como** cliente que paga por transferencia, **quiero** saber desde cuánto
  tengo el 10 % y cuánto me queda pagando así, **para** elegir el medio de pago.
- **Como** dueño de un negocio, **quiero** pedir 100 calcos de mi logo y ver el
  precio por calco, **para** compararlo con otro proveedor.
- **Como** Mariano, **quiero** que el servidor rechace un pedido de menos de 10
  calcos aunque alguien manipule el carrito, **para** no producir pedidos fuera
  de la regla.

---

## 7. Requisitos funcionales

### 7.1 Precio por cantidad

| ID | Requisito | Prioridad |
|---|---|---|
| RF-P1 | El precio de cada calco depende de **cuántas calcos hay en total** en el carrito —catálogo y personalizadas, de cualquier diseño y categoría—, según la tabla de §9.1 | 🔴 must |
| RF-P2 | En las cantidades exactas de cada pack (10, 25, 50, 100, 250 y, con P-7 = B, 500 y 1.000) el total es **exactamente** el precio del pack, sin diferencias de redondeo | 🔴 must |
| RF-P3 | *(P-1 = B)* **Agregar una calco nunca baja el total.** Cuando el pack siguiente cuesta lo mismo o menos que lo que suma el carrito, se cobra ese pack y el carrito avisa "Por el mismo precio te llevás N calcos más": el cliente las elige o, si no, EPICALCOS manda N sorpresa | 🔴 must |
| RF-P4 | El precio que muestra cada calco —grilla, ficha y carrito— es el que **cobraría el carrito en ese momento**; con el carrito vacío, el del Pack Inicial ($1.690). Donde se muestra un precio por calco se dice que baja con la cantidad | 🔴 must |
| RF-P5 | No existe la compra de calcos sueltas: no se puede pagar un pedido con 1 a 9 calcos (§7.2) | 🔴 must |
| RF-P6 | *(P-2 = A)* La escalera vale igual para 4 y 6 cm. El 9 cm deja de venderse en la web; las fichas y el FAQ lo derivan a WhatsApp | 🔴 must |
| RF-P7 | *(P-8)* El tornasolado se vende desde 100 calcos, a precio de escalera más el recargo por calco aprobado | 🔴 must |
| RF-P8 | *(P-11)* Dejan de venderse la promo x100 a $52.999, la Promo Negocio a $52.999, el pack mayorista 50 %, el pack de personalizados 10 % y la escala de la 032. Ninguna pantalla los ofrece | 🔴 must |
| RF-P9 | Un carrito guardado antes del cambio **se sigue pudiendo comprar**: toda línea con calcos, incluidas las de los packs retirados, cuenta sus calcos y se cobra por escalera. Lo que ya no se vende (9 cm con P-2 = A, tornasolado de menos de 100) se saca del carrito con un aviso que dice qué se sacó | 🔴 must |
| RF-P10 | Polaroid, tatuajes e imprimibles no cambian de precio y **no suman** calcos para la escalera ni para el mínimo | 🔴 must |

### 7.2 Pedido mínimo

| ID | Requisito | Prioridad |
|---|---|---|
| RF-M1 | Con 1 a 9 calcos, el botón para finalizar la compra queda **deshabilitado** en el carrito lateral, en /carrito y en el checkout, con el texto **"Te faltan X calcos para completar el mínimo de 10 unidades"** | 🔴 must |
| RF-M2 | El **servidor** rechaza un pedido con 1 a 9 calcos, con un mensaje que la web muestra tal cual. No confía en el botón | 🔴 must |
| RF-M3 | El aviso del mínimo ofrece cómo completarlo (ir al catálogo / sugeridos), no solo el bloqueo | 🟡 should |
| RF-M4 | *(P-9 = A)* Un carrito sin calcos (solo Polaroid o tatuajes) no tiene mínimo | 🔴 must |
| RF-M5 | El mínimo se anuncia **antes** del carrito: en el hero, en la sección de packs y en la ficha ("Packs desde 10 calcos, combinables") | 🔴 must |

### 7.3 Transferencia

| ID | Requisito | Prioridad |
|---|---|---|
| RF-T1 | *(P-3 = A)* El 10 % por transferencia aplica cuando los productos suman **$29.900 o más** a precio de vidriera, sobre todo producto como hoy. Debajo, se puede pagar por transferencia sin descuento y el checkout dice cuánto falta para tenerlo | 🔴 must |
| RF-T2 | El precio "con transferencia" que se muestra es **el que se cobra**. Por el redondeo por calco, en los packs da $26.900 (x25), $38.600 (x50), $50.300 (x100) y $101.250 (x250): $10 menos que el 10 % exacto en los tres primeros | 🔴 must |
| RF-T3 | Todo texto que nombre el 10 % lleva su condición ("desde $29.900"). Ninguno dice "desde 1 calco" ni "en cualquier compra" | 🔴 must |

### 7.4 Envío

| ID | Requisito | Prioridad |
|---|---|---|
| RF-E1 | Costos y umbrales sin cambios: gratis en Rosario desde $35.000 y al resto del país desde $55.000; retiro siempre gratis | 🔴 must |
| RF-E2 | *(P-4 = B)* El umbral se mide sobre el **precio de vidriera** de los productos físicos (antes de transferencia y cupón) | 🔴 must |
| RF-E3 | Se revierte **a propósito** la regla del 1/10/2026 que dejaba al pack de 100 debajo del umbral nacional: el x100 ($55.900) viaja gratis a todo el país. Sigue sin haber otra forma de envío gratis que el umbral | 🔴 must |

### 7.5 Header

| ID | Requisito | Prioridad |
|---|---|---|
| RF-H1 | **Una sola franja** arriba del menú: desaparece el banner de la promo x100 | 🔴 must |
| RF-H2 | Mensaje: **"🚚 Envío gratis desde $35.000 en Rosario y $55.000 al resto del país · 💸 10% OFF por transferencia desde $29.900"**. Montos y % salen del config | 🔴 must |
| RF-H3 | Ninguna fecha vencida en la franja. El aviso de Navidad (spec 042) ya desaparece solo por zona y del todo el 18/12 | 🔴 must |
| RF-H4 | A 375 px la franja mide una línea, no tapa el menú y se puede frenar con un toque (WCAG 2.2.2, como hoy) | 🔴 must |
| RF-H5 | "30 días de garantía y devolución" sale de la franja: sigue en Beneficios, la ficha, el footer y el FAQ. Cambia la decisión de la spec 020 | 🟡 should |

### 7.6 Hero del Home

| ID | Requisito | Prioridad |
|---|---|---|
| RF-HO1 | H1: **"Calcos de vinilo premium para tu termo, tu marca o tu evento."** | 🔴 must |
| RF-HO2 | Subtítulo: **"Armá tu pack desde 10 unidades combinando +72 categorías o subiendo tu diseño. Resistentes al agua y al sol, listos en 2 a 3 días hábiles."** La cantidad de categorías sale del catálogo (hoy 72) y el plazo, de P-6 | 🔴 must |
| RF-HO3 | Dos caminos en lugar de POR MENOR / POR MAYOR: **"Armá tu Pack Mixto (desde 10 calcos)"** — "Combiná diseños del catálogo o subí los tuyos · Desde $X c/u según cantidad" (X = el precio por calco del pack más grande de las tarjetas, hoy $450; los escalones de 500 y 1.000 de P-7 no se anuncian ahí) y **"Packs para Negocios y Marcas (x50, x100 y x250)"** — "Tu logo troquelado en vinilo blanco o tornasolado · Producción en …" (plazo de P-6) | 🔴 must |
| RF-HO4 | El H1 sigue siendo texto, sin esperar imágenes ni chunks (es el LCP) | 🔴 must |

### 7.7 Sección "Elegí tu Pack y Ahorrá hasta X %"

| ID | Requisito | Prioridad |
|---|---|---|
| RF-S1 | Cinco tarjetas —x10, x25, x50, x100, x250— con: nombre, cantidad, precio total, precio por calco, ahorro (P-5), precio con transferencia si aplica y el envío gratis que destraba | 🔴 must |
| RF-S2 | El **x50** va destacado: borde de acento, badge (P-15), ahorro explícito, $38.600 con transferencia y "Envío gratis en Rosario" | 🔴 must |
| RF-S3 | Cada tarjeta tiene un CTA ("Armar mi Pack x50") que abre el armador con esa cantidad como meta. Las de x100 y x250 suman un segundo acceso, "Con tu logo", a /negocio con esa cantidad | 🔴 must |
| RF-S4 | A 375 px se leen sin scroll horizontal de la página (columna o carrusel propio); en desktop entran en una fila o en 3 + 2 | 🔴 must |
| RF-S5 | Ningún número escrito a mano: todo sale de la escalera, incluido el "hasta X %" del título (calculado sobre las 5 tarjetas: 73 % con P-5 = B) | 🔴 must |
| RF-S6 | La sección va arriba de "Los más elegidos": es la oferta, y hoy la oferta está al final del Home | 🟡 should |

### 7.8 Carrito

| ID | Requisito | Prioridad |
|---|---|---|
| RF-C1 | **Progreso de escalón**: cuántas calcos faltan para el próximo precio más barato ("Sumá 7 calcos y cada una te sale $1.196") | 🔴 must |
| RF-C2 | **Progreso de envío gratis** en pesos: hacia Rosario ($35.000) y hacia todo el país ($55.000). Con la zona ya elegida, solo la que corresponde | 🔴 must |
| RF-C3 | **Desglose**: calcos y escalón alcanzado, precio por calco, subtotal, ahorro total (P-5) y total con transferencia si el subtotal llega a $29.900 (si no, cuánto falta) | 🔴 must |
| RF-C4 | Con relleno (RF-P3): "Tu pack se completó a 25: elegí 7 calcos más o te mandamos 7 sorpresa", con un acceso para elegirlas. Elegirlas no cambia el total | 🔴 must |
| RF-C5 | Lo que muestra el carrito, lo que muestra el checkout y lo que cobra el servidor son **el mismo número** | 🔴 must |
| RF-C6 | En el carrito lateral del celular, el progreso no empuja el botón de pagar fuera de la pantalla | 🔴 must |

### 7.9 Prolijidad del Home

| ID | Requisito | Prioridad |
|---|---|---|
| RF-L1 | Footer con el **logo real** de EPICALCOS (el mismo del header) en lugar de la "E" | 🔴 must |
| RF-L2 | "Los más elegidos" con **8 diseños** (2 columnas a 375 px, 4 en desktop), cada uno con **"+ Sumar al pack"** que lo agrega sin salir del Home | 🔴 must |
| RF-L3 | FAQ: se ven **6 preguntas** por defecto; "Ver todas las preguntas" o cambiar de pestaña muestra el resto | 🔴 must |
| RF-L4 | Respuestas actualizadas: pedido mínimo ("10 calcos, combinando diseños del catálogo y propios"), cómo baja el precio, transferencia (desde $29.900), personalizados, mayorista, tamaños (P-2) y plazos (P-6) | 🔴 must |
| RF-L5 | Las 6 principales: mínimo, precio por cantidad, envíos, medios de pago y 10 %, plazos, cambios y devoluciones | 🟡 should |

### 7.10 Textos y canales

| ID | Requisito | Prioridad |
|---|---|---|
| RF-X1 | No queda en el sitio ningún "$1.600", "$2.100", "$2.650", "$52.999", "$530 c/u", "desde 1 calco", "sin mínimo", "no hay pedido mínimo" ni "en cualquier compra" (transferencia): componentes, FAQ, metadatos, JSON-LD, mails, WhatsApp prearmados ni feed de Meta | 🔴 must |
| RF-X2 | Términos y condiciones: el pedido mínimo pasa a 10 calcos | 🔴 must |
| RF-X3 | El mail de confirmación y el CRM muestran el escalón y, si hubo relleno, cuántas calcos sorpresa lleva el pedido | 🔴 must |

---

## 8. Requisitos no funcionales

| ID | Requisito | Criterio |
|---|---|---|
| RNF-1 | **Mobile-first** | todo a 375 px sin scroll horizontal; el progreso del carrito no tapa el botón |
| RNF-2 | **Performance** | el H1 sigue siendo el LCP; la sección de packs no agrega imágenes arriba del fold; sin scripts nuevos en el `<head>` |
| RNF-3 | **Accesibilidad** | barras de progreso con su texto (no solo color), botón deshabilitado con el motivo legible por lector de pantalla, targets de 44 px, foco visible |
| RNF-4 | **Compatibilidad** | ningún carrito guardado queda trabado (RF-P9) |
| RNF-5 | **Seguridad** | el servidor recalcula escalón, mínimo, relleno, transferencia y envío; no lee ninguno del cliente |
| RNF-6 | **Sin dependencias nuevas** | — |
| RNF-7 | **Exactitud** | precios enteros; parte del frontend y del servidor iguales para cada cantidad de 1 a 1.000, en los dos medios de pago, con y sin cupón |
| RNF-8 | **Un solo lugar** | la escalera, el mínimo y el umbral de transferencia se escriben una vez por lado del espejo; todo texto los lee de ahí |

---

## 9. Reglas de negocio

| Regla | Ref. | ¿Se modifica? |
|---|---|---|
| Precio por calco según tamaño (4 cm $1.600 · 6 cm $2.100 · 9 cm $2.650) | `business-rules.md` §1 | **sí** → escalera por cantidad (§9.1); 9 cm según P-2 |
| Personalizados al precio del catálogo, sin mínimo | §1 | **sí** → misma escalera, suman con el catálogo, mínimo 10 |
| Tornasolado solo de a 100, $52.999 + $20.000 | §1 | **sí** → P-8 |
| Tope automático a la Promo Negocio en el configurador | §1 | **sí** → se retira: la escalera ya cobra lo mismo o menos |
| Transferencia 10 % a todo producto, desde 1 unidad | §2 | **sí** → desde $29.900 (P-3) |
| Cupones EPICA10 / EPI50 | §2 | no (P-10). Corren sobre el precio de escalera |
| Promo x100 a $52.999 | §3.2 | **sí** → se retira (P-11) |
| Escalones x10/x20/x50 de /armar-pack | §4 | **sí** → x10/x25/x50/x100/x250, y /armar-pack se vuelve a publicar |
| Pack mayorista 50 % · pack personalizados 10 % · Promo Negocio | §4 | **sí** → se retiran (P-11) |
| Escala por volumen de la spec 032 | §4 / spec 032 | **sí** → la reemplaza la escalera; 500 y 1.000 según P-7 |
| Envío gratis medido sobre el subtotal ya descontado | §2 / §5 | **sí** → sobre vidriera (P-4) |
| La promo de 100 y Negocio deben quedar debajo del umbral nacional | §3.2 / `envio.test.js` | **sí** → el x100 queda arriba a propósito (RF-E3) |
| Ninguna promo regala el envío: solo el umbral | §5 | no |
| Sin pedido mínimo (`minimumCalcos: 1`) | §6 | **sí** → 10 calcos (P-9) |
| Producción 2 a 3 días; 3 a 5 desde 100 | §5 | según P-6 |
| MUESTRA GRATIS (vista previa digital) desde 100 calcos | §5 | no |
| Tira de anuncios con garantía (spec 020) | §7 | **sí** → RF-H5 |
| Los experimentos nunca testean un precio | §7 | no |
| Devoluciones 30 días | §7 | no |

### 9.1 Tabla de precios para aprobar

Precio por calco **de toda la compra** según cuántas calcos lleva el carrito.
Mismo precio en 4 y 6 cm (P-2 = A).

| Pack | Desde | Por calco | Total del pack | Con transferencia (lo que se cobra) | Ahorro por calco vs. Pack Inicial (P-5 = B) | *vs. $1.800 (P-5 = A)* | Envío gratis |
|---|---|---|---|---|---|---|---|
| Inicial | 10 | $1.690 | $16.900 | no aplica (< $29.900) | — | *6 %* | — |
| Termo / Regalo | 25 | $1.196 | $29.900 | $26.900 | 29 % | *34 %* | — |
| Épico | 50 | $858 | $42.900 | $38.600 | 49 % | *52 %* | Rosario |
| Mayorista / Marca | 100 | $559 | $55.900 | $50.300 | 67 % | *69 %* | todo el país |
| Negocio Pro | 250 | $450 | $112.500 | $101.250 | 73 % | *75 %* | todo el país |
| *(P-7 = B)* | *500* | *$424* | *$212.000* | *$191.000* | *75 %* | *76 %* | *todo el país* |
| *(P-7 = B)* | *1.000* | *$371* | *$371.000* | *$334.000* | *78 %* | *79 %* | *todo el país* |

Tornasolado (P-8): + $200 por calco → x100 $75.900, x250 $162.500.

### 9.2 Cómo se cobra cada cantidad (P-1 = B)

| Calcos en el carrito | Se cobra | Total | Calcos sorpresa si no elige |
|---|---|---|---|
| 1 a 9 | no se puede pagar | — | — |
| 10 a 17 | calcos × $1.690 | $16.900 a $28.730 | 0 |
| **18 a 24** | **Pack x25** | **$29.900** | 7 a 1 |
| 25 a 35 | calcos × $1.196 | $29.900 a $41.860 | 0 |
| **36 a 49** | **Pack x50** | **$42.900** | 14 a 1 |
| 50 a 65 | calcos × $858 | $42.900 a $55.770 | 0 |
| **66 a 99** | **Pack x100** | **$55.900** | 34 a 1 |
| 100 a 201 | calcos × $559 | $55.900 a $112.359 | 0 |
| **202 a 249** | **Pack x250** | **$112.500** | 48 a 1 |
| 250 a 471 | calcos × $450 | $112.500 a $211.950 | 0 |
| *472 a 499* | *Pack x500* | *$212.000* | *28 a 1* |
| *500 a 874* | *calcos × $424* | *$212.000 a $370.576* | *0* |
| *875 a 999* | *Pack x1.000* | *$371.000* | *125 a 1* |
| *1.000* | *Pack x1.000* | *$371.000* | *0* |

Con 1.000+ calcos, cotización por WhatsApp/formulario (hoy igual).

**Ejemplos**: 12 calcos $20.280 · 20 calcos → x25 $29.900 (5 sorpresa) · 30
calcos $35.880 (envío gratis en Rosario) · 60 calcos $51.480 · 65 calcos
$55.770 (envío gratis al país) · 120 calcos $67.080.

---

## 10. Edge cases

| Caso | Comportamiento esperado |
|---|---|
| 9 calcos, quiere pagar | Botón deshabilitado: "Te falta 1 calco para completar el mínimo de 10 unidades" (en singular cuando falta una) |
| 10 calcos y pasa a 9 desde el checkout | El checkout vuelve a bloquear sin borrar lo tipeado |
| 18 calcos | Cobra $29.900 (x25), avisa 7 sorpresa. Si saca 1 → 17 calcos, $28.730, sin relleno |
| 18 calcos y elige 7 más | 25 calcos, $29.900, sin relleno: elegirlas no cambia el total |
| Relleno con 4 y 6 cm mezclados | Las sorpresa van en el tamaño que más calcos tiene el carrito; empate → 6 cm. El pedido lo dice |
| 10 calcos + EPICA10 | $16.900 − 10 % en las calcos; sin transferencia (< $29.900) |
| 25 calcos + EPICA10 + transferencia | 20 % sobre las calcos; el envío gratis se mide sobre $29.900 (P-4 = B) |
| 10 calcos + 1 hoja de tatuajes ($16.000) | Productos $32.900 → aplica el 10 % por transferencia (P-3 = A) |
| Solo 2 packs de Polaroid | Se paga sin mínimo (P-9 = A) |
| 3 calcos + 1 Polaroid | Bloqueado hasta 10 calcos o sacar las 3 |
| Carrito guardado con `pack:mayorista100` | Cuenta 100 calcos, cobra $55.900, se paga normal |
| Carrito guardado con una calco de 9 cm (P-2 = A) | Se saca con aviso "Sacamos 1 calco de 9 cm: ese tamaño ahora se pide por WhatsApp" |
| Tornasolado con menos de 100 | No se puede agregar; el configurador lo explica |
| Checkout abierto al momento del deploy | `price_mismatch` → "recargá la página", como hoy; el carrito se recotiza solo |
| Navegador de Instagram sin storage | Carrito en memoria: la escalera y el mínimo funcionan igual |
| 1.000+ calcos | Igual que hoy: más de 1.000 por línea se rechaza; el armador ofrece cotizar |
| Alguien manda al servidor 9 calcos o un relleno inventado | Rechazo (`below_minimum` / relleno inválido) |

---

## 11. Analytics

Todo por `frontend/src/lib/analytics.js` y envuelto en `try/catch`.

| Evento | Cuándo | Parámetros | ¿Nuevo? |
|---|---|---|---|
| `select_promotion` (GA4) | toca el CTA de una tarjeta de pack | `promotion_id` (`pack_x50`), `promotion_name`, `creative_slot` (`home_packs` / `hero`) | nuevo uso |
| `minimo_bloqueado` | se muestra el bloqueo con el botón deshabilitado (una vez por sesión y origen) | `calcos`, `faltan`, `origen` (`drawer` / `carrito` / `checkout`) | sí |
| `promo_unlock` | el carrito alcanza un escalón | `promo`: `escalon_25`, `escalon_50`… (convención de `envio_gratis` / `transferencia_10`) | reuso |
| `relleno_pack` | el carrito se completa solo | `calcos`, `pack`, `relleno` | sí |
| `relleno_elegido` | el cliente toca "elegir las N" | `pack`, `relleno` | sí |
| `add_to_cart` | "+ Sumar al pack" en "Los más elegidos" | los de siempre; `item_list_name` sigue siendo "Los más vendidos" | reuso |
| `faq_ver_todas` | toca "Ver todas las preguntas" | — | sí |
| `purchase` | sin cambios de forma; `value` = lo cobrado | — | no |
